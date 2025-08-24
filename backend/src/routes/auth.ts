import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../services/prisma';
import { ValidationError, AuthenticationError, ConflictError } from '../middleware/errorHandler';

const router = Router();
const prismaService = PrismaService.getInstance();

// Validation middleware
const validateRegistration = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('username')
    .isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-30 characters and contain only letters, numbers, underscores, and hyphens'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must be at least 8 characters and contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Generate JWT token
const generateToken = (userId: string): string => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET not configured');
  }
  
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', validateRegistration, async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { email, username, password } = req.body;

    // Check if user already exists
    const existingUser = await prismaService.findUserByEmail(email);
    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    const existingUsername = await prismaService.prisma.user.findUnique({
      where: { username }
    });
    if (existingUsername) {
      throw new ConflictError('Username already taken');
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await prismaService.prisma.user.create({
      data: {
        email,
        username,
        password: hashedPassword
      },
      select: {
        id: true,
        email: true,
        username: true,
        avatar: true,
        bio: true,
        createdAt: true
      }
    });

    // Generate token
    const token = generateToken(user.id);

    res.status(201).json({
      message: 'User registered successfully',
      user,
      token
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof ConflictError || 
        error instanceof AuthenticationError) {
      throw error;
    }
    throw new Error('Registration failed');
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', validateLogin, async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await prismaService.findUserByEmail(email);
    if (!user) {
      throw new AuthenticationError('Invalid credentials');
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new AuthenticationError('Invalid credentials');
    }

    // Generate token
    const token = generateToken(user.id);

    // Return user data (without password) and token
    const userData = {
      id: user.id,
      email: user.email,
      username: user.username,
      avatar: user.avatar,
      bio: user.bio,
      createdAt: user.createdAt
    };

    res.json({
      message: 'Login successful',
      user: userData,
      token
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof AuthenticationError) {
      throw error;
    }
    throw new Error('Login failed');
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user (client-side token removal)
// @access  Public
router.post('/logout', (req, res) => {
  res.json({
    message: 'Logout successful. Please remove the token from client storage.'
  });
});

// @route   GET /api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('No token provided');
    }

    const token = authHeader.substring(7);
    
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET not configured');
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    
    if (!decoded || !decoded.userId) {
      throw new AuthenticationError('Invalid token');
    }

    // Get user data
    const user = await prismaService.findUserById(decoded.userId);
    
    if (!user) {
      throw new AuthenticationError('User not found');
    }

    // Return user data (without password)
    const userData = {
      id: user.id,
      email: user.email,
      username: user.username,
      avatar: user.avatar,
      bio: user.bio,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    res.json({
      user: userData
    });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    throw new Error('Failed to get user profile');
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', [
  body('username')
    .optional()
    .isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-30 characters and contain only letters, numbers, underscores, and hyphens'),
  body('bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio must be less than 500 characters')
], async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('No token provided');
    }

    const token = authHeader.substring(7);
    
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET not configured');
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    
    if (!decoded || !decoded.userId) {
      throw new AuthenticationError('Invalid token');
    }

    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ValidationError(errors.array()[0].msg);
    }

    const { username, bio } = req.body;

    // Check if username is already taken (if changing username)
    if (username) {
      const existingUsername = await prismaService.prisma.user.findFirst({
        where: {
          username,
          NOT: {
            id: decoded.userId
          }
        }
      });
      if (existingUsername) {
        throw new ConflictError('Username already taken');
      }
    }

    // Update user
    const updatedUser = await prismaService.prisma.user.update({
      where: { id: decoded.userId },
      data: {
        ...(username && { username }),
        ...(bio !== undefined && { bio })
      },
      select: {
        id: true,
        email: true,
        username: true,
        avatar: true,
        bio: true,
        createdAt: true,
        updatedAt: true
      }
    });

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (error) {
    if (error instanceof ValidationError || 
        error instanceof AuthenticationError || 
        error instanceof ConflictError) {
      throw error;
    }
    throw new Error('Failed to update profile');
  }
});

export default router;
