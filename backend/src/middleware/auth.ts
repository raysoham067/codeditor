import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../services/prisma';

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        username: string;
      };
    }
  }
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Access denied. No token provided.',
        code: 'NO_TOKEN'
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    
    if (!process.env.JWT_SECRET) {
      res.status(500).json({
        error: 'JWT secret not configured',
        code: 'JWT_CONFIG_ERROR'
      });
      return;
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    
    if (!decoded || !decoded.userId) {
      res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    // Get user from database to ensure they still exist
    const prismaService = PrismaService.getInstance();
    const user = await prismaService.findUserById(decoded.userId);
    
    if (!user) {
      res.status(401).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
      return;
    }

    // Add user info to request
    req.user = {
      id: user.id,
      email: user.email,
      username: user.username
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    } else if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: 'Token expired',
        code: 'TOKEN_EXPIRED'
      });
    } else {
      console.error('Auth middleware error:', error);
      res.status(500).json({
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      });
    }
  }
};

// Optional auth middleware for routes that can work with or without authentication
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token provided, continue without user
      next();
      return;
    }

    const token = authHeader.substring(7);
    
    if (!process.env.JWT_SECRET) {
      next();
      return;
    }

    // Try to verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    
    if (decoded && decoded.userId) {
      const prismaService = PrismaService.getInstance();
      const user = await prismaService.findUserById(decoded.userId);
      
      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          username: user.username
        };
      }
    }

    next();
  } catch (error) {
    // If token verification fails, continue without user
    next();
  }
};

// Role-based access control middleware
export const requireRole = (requiredRole: 'OWNER' | 'EDITOR' | 'VIEWER') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { projectId } = req.params;
      
      if (!req.user) {
        res.status(401).json({
          error: 'Authentication required',
          code: 'AUTH_REQUIRED'
        });
        return;
      }

      if (!projectId) {
        res.status(400).json({
          error: 'Project ID required',
          code: 'PROJECT_ID_REQUIRED'
        });
        return;
      }

      const prismaService = PrismaService.getInstance();
      
      // Check if user is project owner
      const project = await prismaService.prisma.project.findUnique({
        where: { id: projectId },
        select: { ownerId: true }
      });

      if (project?.ownerId === req.user.id) {
        // Owner has all permissions
        next();
        return;
      }

      // Check member role
      const member = await prismaService.prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId: req.user.id
          }
        }
      });

      if (!member) {
        res.status(403).json({
          error: 'Access denied. Not a project member.',
          code: 'NOT_MEMBER'
        });
        return;
      }

      // Check role permissions
      const roleHierarchy = {
        'OWNER': 3,
        'EDITOR': 2,
        'VIEWER': 1
      };

      const userRoleLevel = roleHierarchy[member.role];
      const requiredRoleLevel = roleHierarchy[requiredRole];

      if (userRoleLevel < requiredRoleLevel) {
        res.status(403).json({
          error: `Access denied. ${requiredRole} role required.`,
          code: 'INSUFFICIENT_PERMISSIONS'
        });
        return;
      }

      next();
    } catch (error) {
      console.error('Role middleware error:', error);
      res.status(500).json({
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};
