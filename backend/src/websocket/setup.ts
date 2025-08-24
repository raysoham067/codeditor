import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../services/prisma';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  username?: string;
  projectId?: string;
}

interface CodeChange {
  fileId: string;
  changes: any[];
  timestamp: number;
}

interface CursorPosition {
  line: number;
  column: number;
  fileId?: string;
}

interface ChatMessage {
  content: string;
  timestamp: number;
}

export const setupWebSocket = (io: Server, prismaService: PrismaService): void => {
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization;
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      // Remove 'Bearer ' prefix if present
      const cleanToken = token.startsWith('Bearer ') ? token.substring(7) : token;
      
      if (!process.env.JWT_SECRET) {
        return next(new Error('JWT secret not configured'));
      }

      // Verify token
      const decoded = jwt.verify(cleanToken, process.env.JWT_SECRET) as any;
      
      if (!decoded || !decoded.userId) {
        return next(new Error('Authentication error: Invalid token'));
      }

      // Get user data
      const user = await prismaService.findUserById(decoded.userId);
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      // Attach user data to socket
      socket.userId = user.id;
      socket.username = user.username;
      
      next();
    } catch (error) {
      next(new Error('Authentication error: ' + (error as Error).message));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`🔌 User ${socket.username} (${socket.userId}) connected`);

    // Join project room
    socket.on('join-project', async (data: { projectId: string }) => {
      try {
        const { projectId } = data;
        
        if (!socket.userId) {
          socket.emit('error', { message: 'Authentication required' });
          return;
        }

        // Verify user has access to project
        const project = await prismaService.findProjectWithMembers(projectId);
        
        if (!project) {
          socket.emit('error', { message: 'Project not found' });
          return;
        }

        const isMember = project.ownerId === socket.userId || 
                        project.members.some(member => member.user.id === socket.userId);

        if (!isMember) {
          socket.emit('error', { message: 'Access denied to project' });
          return;
        }

        // Leave previous project room if any
        if (socket.projectId) {
          socket.leave(`project:${socket.projectId}`);
          socket.emit('left-project', { projectId: socket.projectId });
        }

        // Join new project room
        socket.projectId = projectId;
        socket.join(`project:${projectId}`);
        
        // Notify others in the project
        socket.to(`project:${projectId}`).emit('user-joined', {
          userId: socket.userId,
          username: socket.username,
          timestamp: Date.now()
        });

        // Send current project state
        socket.emit('project-joined', {
          projectId,
          project: {
            id: project.id,
            name: project.name,
            description: project.description,
            owner: project.owner,
            members: project.members,
            files: project.files,
            tasks: project.tasks
          }
        });

        console.log(`👥 User ${socket.username} joined project ${project.name} (${projectId})`);

      } catch (error) {
        console.error('Error joining project:', error);
        socket.emit('error', { message: 'Failed to join project' });
      }
    });

    // Leave project room
    socket.on('leave-project', () => {
      if (socket.projectId) {
        const projectId = socket.projectId;
        
        socket.to(`project:${projectId}`).emit('user-left', {
          userId: socket.userId,
          username: socket.username,
          timestamp: Date.now()
        });

        socket.leave(`project:${projectId}`);
        socket.projectId = undefined;
        
        console.log(`👋 User ${socket.username} left project ${projectId}`);
      }
    });

    // Handle code changes
    socket.on('code-change', async (data: CodeChange) => {
      try {
        if (!socket.projectId || !socket.userId) {
          socket.emit('error', { message: 'Not in a project' });
          return;
        }

        const { fileId, changes, timestamp } = data;

        // Save code change to database
        await prismaService.prisma.codeChange.create({
          data: {
            fileId,
            userId: socket.userId,
            projectId: socket.projectId,
            change: JSON.stringify(changes),
            timestamp: new Date(timestamp)
          }
        });

        // Broadcast to other users in the project
        socket.to(`project:${socket.projectId}`).emit('code-change', {
          fileId,
          changes,
          userId: socket.userId,
          username: socket.username,
          timestamp
        });

      } catch (error) {
        console.error('Error handling code change:', error);
        socket.emit('error', { message: 'Failed to save code change' });
      }
    });

    // Handle cursor position updates
    socket.on('cursor-move', async (data: CursorPosition) => {
      try {
        if (!socket.projectId || !socket.userId) {
          return;
        }

        const { line, column, fileId } = data;

        // Save cursor position to database
        await prismaService.prisma.cursorPosition.create({
          data: {
            userId: socket.userId,
            projectId: socket.projectId,
            fileId,
            line,
            column,
            timestamp: new Date()
          }
        });

        // Broadcast to other users in the project
        socket.to(`project:${socket.projectId}`).emit('cursor-move', {
          userId: socket.userId,
          username: socket.username,
          line,
          column,
          fileId,
          timestamp: Date.now()
        });

      } catch (error) {
        console.error('Error handling cursor move:', error);
      }
    });

    // Handle chat messages
    socket.on('chat-message', async (data: ChatMessage) => {
      try {
        if (!socket.projectId || !socket.userId) {
          socket.emit('error', { message: 'Not in a project' });
          return;
        }

        const { content, timestamp } = data;

        // Save chat message to database
        await prismaService.prisma.chatMessage.create({
          data: {
            content,
            userId: socket.userId,
            projectId: socket.projectId,
            timestamp: new Date(timestamp)
          }
        });

        // Broadcast to all users in the project (including sender)
        io.to(`project:${socket.projectId}`).emit('chat-message', {
          content,
          userId: socket.userId,
          username: socket.username,
          timestamp
        });

      } catch (error) {
        console.error('Error handling chat message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle design element changes
    socket.on('design-change', async (data: { type: string; elementData: any; action: 'create' | 'update' | 'delete' }) => {
      try {
        if (!socket.projectId || !socket.userId) {
          socket.emit('error', { message: 'Not in a project' });
          return;
        }

        const { type, elementData, action } = data;

        if (action === 'create') {
          // Create new design element
          await prismaService.prisma.designElement.create({
            data: {
              type,
              data: JSON.stringify(elementData),
              userId: socket.userId,
              projectId: socket.projectId
            }
          });
        } else if (action === 'update') {
          // Update existing design element
          if (elementData.id) {
            await prismaService.prisma.designElement.update({
              where: { id: elementData.id },
              data: {
                data: JSON.stringify(elementData),
                updatedAt: new Date()
              }
            });
          }
        } else if (action === 'delete') {
          // Delete design element
          if (elementData.id) {
            await prismaService.prisma.designElement.delete({
              where: { id: elementData.id }
            });
          }
        }

        // Broadcast to other users in the project
        socket.to(`project:${socket.projectId}`).emit('design-change', {
          type,
          elementData,
          action,
          userId: socket.userId,
          username: socket.username,
          timestamp: Date.now()
        });

      } catch (error) {
        console.error('Error handling design change:', error);
        socket.emit('error', { message: 'Failed to save design change' });
      }
    });

    // Handle typing indicators
    socket.on('typing-start', () => {
      if (socket.projectId) {
        socket.to(`project:${socket.projectId}`).emit('user-typing', {
          userId: socket.userId,
          username: socket.username,
          isTyping: true
        });
      }
    });

    socket.on('typing-stop', () => {
      if (socket.projectId) {
        socket.to(`project:${socket.projectId}`).emit('user-typing', {
          userId: socket.userId,
          username: socket.username,
          isTyping: false
        });
      }
    });

    // Handle presence updates
    socket.on('presence-update', (data: { status: 'online' | 'away' | 'busy' }) => {
      if (socket.projectId) {
        socket.to(`project:${socket.projectId}`).emit('presence-update', {
          userId: socket.userId,
          username: socket.username,
          status: data.status,
          timestamp: Date.now()
        });
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      if (socket.projectId) {
        socket.to(`project:${socket.projectId}`).emit('user-disconnected', {
          userId: socket.userId,
          username: socket.username,
          timestamp: Date.now()
        });
      }
      
      console.log(`🔌 User ${socket.username} (${socket.userId}) disconnected`);
    });
  });

  // Error handling
  io.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  console.log('✅ WebSocket server initialized');
};
