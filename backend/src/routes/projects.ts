import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { PrismaService } from '../services/prisma';
import { requireRole } from '../middleware/auth';
import { ValidationError, NotFoundError, ConflictError, AuthorizationError } from '../middleware/errorHandler';

const router = Router();
const prismaService = PrismaService.getInstance();

// Validation middleware
const validateProject = [
  body('name')
    .isLength({ min: 1, max: 100 })
    .trim()
    .withMessage('Project name must be between 1 and 100 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .trim()
    .withMessage('Project description must be less than 500 characters'),
  body('isPublic')
    .optional()
    .isBoolean()
    .withMessage('isPublic must be a boolean value')
];

const validateInvite = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('role')
    .isIn(['OWNER', 'EDITOR', 'VIEWER'])
    .withMessage('Role must be OWNER, EDITOR, or VIEWER')
];

// @route   GET /api/projects
// @desc    Get all projects for the authenticated user
// @access  Private
router.get('/', async (req, res) => {
  try {
    if (!req.user) {
      throw new AuthorizationError('Authentication required');
    }

    const projects = await prismaService.getUserProjects(req.user.id);
    
    res.json({
      projects,
      count: projects.length
    });
  } catch (error) {
    throw error;
  }
});

// @route   POST /api/projects
// @desc    Create a new project
// @access  Private
router.post('/', validateProject, async (req, res) => {
  try {
    if (!req.user) {
      throw new AuthorizationError('Authentication required');
    }

    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { name, description, isPublic = false } = req.body;

    // Create project
    const project = await prismaService.prisma.project.create({
      data: {
        name,
        description,
        isPublic,
        ownerId: req.user.id
      },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
            email: true,
            avatar: true
          }
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                email: true,
                avatar: true
              }
            }
          }
        }
      }
    });

    res.status(201).json({
      message: 'Project created successfully',
      project
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof AuthorizationError) {
      throw error;
    }
    throw new Error('Failed to create project');
  }
});

// @route   GET /api/projects/:id
// @desc    Get project by ID
// @access  Private (project member)
router.get('/:id', [
  param('id').isUUID().withMessage('Invalid project ID')
], async (req, res) => {
  try {
    if (!req.user) {
      throw new AuthorizationError('Authentication required');
    }

    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;

    const project = await prismaService.findProjectWithMembers(id);
    
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check if user has access to project
    const isOwner = project.ownerId === req.user.id;
    const isMember = project.members.some(member => member.user.id === req.user.id);

    if (!isOwner && !isMember) {
      throw new AuthorizationError('Access denied to project');
    }

    res.json({
      project
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof NotFoundError || 
        error instanceof AuthorizationError) {
      throw error;
    }
    throw new Error('Failed to get project');
  }
});

// @route   PUT /api/projects/:id
// @desc    Update project
// @access  Private (project owner or editor)
router.put('/:id', [
  param('id').isUUID().withMessage('Invalid project ID'),
  ...validateProject
], requireRole('EDITOR'), async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;
    const { name, description, isPublic } = req.body;

    // Update project
    const updatedProject = await prismaService.prisma.project.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(isPublic !== undefined && { isPublic })
      },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
            email: true,
            avatar: true
          }
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                email: true,
                avatar: true
              }
            }
          }
        }
      }
    });

    res.json({
      message: 'Project updated successfully',
      project: updatedProject
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    throw new Error('Failed to update project');
  }
});

// @route   DELETE /api/projects/:id
// @desc    Delete project
// @access  Private (project owner only)
router.delete('/:id', [
  param('id').isUUID().withMessage('Invalid project ID')
], requireRole('OWNER'), async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;

    // Delete project (cascade will handle related records)
    await prismaService.prisma.project.delete({
      where: { id }
    });

    res.json({
      message: 'Project deleted successfully'
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    throw new Error('Failed to delete project');
  }
});

// @route   POST /api/projects/:id/join
// @desc    Join project with invite code
// @access  Public (with invite code)
router.post('/:id/join', [
  param('id').isUUID().withMessage('Invalid project ID'),
  body('inviteCode').notEmpty().withMessage('Invite code is required')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;
    const { inviteCode } = req.body;

    // Find project by invite code
    const project = await prismaService.findProjectByInviteCode(inviteCode);
    
    if (!project) {
      throw new NotFoundError('Invalid invite code');
    }

    if (project.id !== id) {
      throw new ValidationError('Invite code does not match project');
    }

    if (!req.user) {
      // Return project info for non-authenticated users
      res.json({
        message: 'Invite code valid',
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          owner: project.owner
        }
      });
      return;
    }

    // Check if user is already a member
    const existingMember = await prismaService.prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: id,
          userId: req.user.id
        }
      }
    });

    if (existingMember) {
      throw new ConflictError('Already a member of this project');
    }

    // Add user as member with default VIEWER role
    await prismaService.prisma.projectMember.create({
      data: {
        projectId: id,
        userId: req.user.id,
        role: 'VIEWER'
      }
    });

    res.json({
      message: 'Successfully joined project',
      project: {
        id: project.id,
        name: project.name,
        description: project.description
      }
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof NotFoundError || 
        error instanceof ConflictError) {
      throw error;
    }
    throw new Error('Failed to join project');
  }
});

// @route   GET /api/projects/:id/members
// @desc    Get project members
// @access  Private (project member)
router.get('/:id/members', [
  param('id').isUUID().withMessage('Invalid project ID')
], async (req, res) => {
  try {
    if (!req.user) {
      throw new AuthorizationError('Authentication required');
    }

    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;

    const project = await prismaService.findProjectWithMembers(id);
    
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check if user has access to project
    const isOwner = project.ownerId === req.user.id;
    const isMember = project.members.some(member => member.user.id === req.user.id);

    if (!isOwner && !isMember) {
      throw new AuthorizationError('Access denied to project');
    }

    res.json({
      members: [
        {
          ...project.owner,
          role: 'OWNER',
          joinedAt: project.createdAt
        },
        ...project.members
      ]
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof NotFoundError || 
        error instanceof AuthorizationError) {
      throw error;
    }
    throw new Error('Failed to get project members');
  }
});

// @route   PUT /api/projects/:id/members/:userId
// @desc    Update member role
// @access  Private (project owner only)
router.put('/:id/members/:userId', [
  param('id').isUUID().withMessage('Invalid project ID'),
  param('userId').isUUID().withMessage('Invalid user ID'),
  body('role').isIn(['OWNER', 'EDITOR', 'VIEWER']).withMessage('Invalid role')
], requireRole('OWNER'), async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id, userId } = req.params;
    const { role } = req.body;

    // Check if user is trying to change their own role
    if (userId === req.user?.id) {
      throw new ValidationError('Cannot change your own role');
    }

    // Check if user is trying to change owner role
    if (role === 'OWNER') {
      throw new ValidationError('Cannot assign OWNER role to members');
    }

    // Update member role
    const updatedMember = await prismaService.prisma.projectMember.update({
      where: {
        projectId_userId: {
          projectId: id,
          userId
        }
      },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            avatar: true
          }
        }
      }
    });

    res.json({
      message: 'Member role updated successfully',
      member: updatedMember
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    throw new Error('Failed to update member role');
  }
});

// @route   DELETE /api/projects/:id/members/:userId
// @desc    Remove member from project
// @access  Private (project owner only)
router.delete('/:id/members/:userId', [
  param('id').isUUID().withMessage('Invalid project ID'),
  param('userId').isUUID().withMessage('Invalid user ID')
], requireRole('OWNER'), async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id, userId } = req.params;

    // Check if user is trying to remove themselves
    if (userId === req.user?.id) {
      throw new ValidationError('Cannot remove yourself from the project');
    }

    // Remove member
    await prismaService.prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId: id,
          userId
        }
      }
    });

    res.json({
      message: 'Member removed successfully'
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    throw new Error('Failed to remove member');
  }
});

// @route   POST /api/projects/:id/invite
// @desc    Send project invite
// @access  Private (project owner or editor)
router.post('/:id/invite', [
  param('id').isUUID().withMessage('Invalid project ID'),
  ...validateInvite
], requireRole('EDITOR'), async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { id } = req.params;
    const { email, role } = req.body;

    // Check if user is already a member
    const existingMember = await prismaService.prisma.projectMember.findFirst({
      where: {
        projectId: id,
        user: { email }
      }
    });

    if (existingMember) {
      throw new ConflictError('User is already a member of this project');
    }

    // Check if invite already exists
    const existingInvite = await prismaService.prisma.projectInvite.findFirst({
      where: {
        projectId: id,
        email,
        expiresAt: { gt: new Date() }
      }
    });

    if (existingInvite) {
      throw new ConflictError('Invite already sent to this email');
    }

    // Create invite (expires in 7 days)
    const invite = await prismaService.prisma.projectInvite.create({
      data: {
        email,
        role,
        projectId: id,
        senderId: req.user!.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      }
    });

    // TODO: Send email invitation
    // For now, just return the invite data
    res.status(201).json({
      message: 'Invitation sent successfully',
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt
      }
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof ConflictError) {
      throw error;
    }
    throw new Error('Failed to send invitation');
  }
});

export default router;
