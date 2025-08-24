# Security Guide

This document outlines the security measures, best practices, and implementation details for the Collaborative Code Editor application.

## 🔐 Authentication & Authorization

### JWT Token Security

#### Token Configuration
```typescript
// Backend JWT configuration
const JWT_CONFIG = {
  secret: process.env.JWT_SECRET,
  expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  algorithm: 'HS256',
  issuer: 'collaborative-code-editor',
  audience: 'collaborative-code-editor-users'
}
```

#### Token Validation
```typescript
// Middleware for JWT validation
export const validateJWT = (token: string): boolean => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'collaborative-code-editor',
      audience: 'collaborative-code-editor-users'
    });
    return !!decoded;
  } catch (error) {
    return false;
  }
}
```

#### Password Security
```typescript
// Password hashing with bcrypt
const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

// Password validation
const validatePassword = (password: string): boolean => {
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
  return passwordRegex.test(password);
};
```

### Role-Based Access Control (RBAC)

#### Role Hierarchy
```typescript
export enum UserRole {
  VIEWER = 'VIEWER',    // Read-only access
  EDITOR = 'EDITOR',    // Can edit files and tasks
  OWNER = 'OWNER'       // Full project control
}

const rolePermissions = {
  [UserRole.VIEWER]: ['read:project', 'read:files', 'read:tasks'],
  [UserRole.EDITOR]: ['read:project', 'read:files', 'read:tasks', 'write:files', 'write:tasks'],
  [UserRole.OWNER]: ['read:project', 'read:files', 'read:tasks', 'write:files', 'write:tasks', 'manage:members', 'delete:project']
};
```

#### Permission Checking
```typescript
export const checkPermission = (userRole: UserRole, requiredPermission: string): boolean => {
  const userPermissions = rolePermissions[userRole] || [];
  return userPermissions.includes(requiredPermission);
};
```

## 🛡️ API Security

### Input Validation & Sanitization

#### Request Validation
```typescript
import { body, validationResult } from 'express-validator';

const validateProject = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .escape()
    .withMessage('Project name must be between 1 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .escape()
    .withMessage('Description must be less than 500 characters')
];
```

#### SQL Injection Prevention
```typescript
// Use Prisma ORM with parameterized queries
const getProject = async (projectId: string) => {
  return await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: true, files: true }
  });
};

// Never use raw SQL with user input
// ❌ BAD: `SELECT * FROM projects WHERE id = '${projectId}'`
// ✅ GOOD: Use Prisma ORM or parameterized queries
```

#### XSS Prevention
```typescript
// Sanitize user input before rendering
import DOMPurify from 'dompurify';

const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a'],
    ALLOWED_ATTR: ['href', 'target']
  });
};
```

### Rate Limiting

#### API Rate Limiting
```typescript
import rateLimit from 'express-rate-limit';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown'
});

// Apply to all routes
app.use('/api/', apiLimiter);

// Stricter limits for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 5 attempts per 15 minutes
  message: 'Too many authentication attempts, please try again later.'
});

app.use('/api/auth/', authLimiter);
```

#### WebSocket Rate Limiting
```typescript
// WebSocket connection rate limiting
const wsRateLimit = new Map();

io.use((socket, next) => {
  const clientId = socket.handshake.address;
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxConnections = 10;

  if (!wsRateLimit.has(clientId)) {
    wsRateLimit.set(clientId, { count: 1, resetTime: now + windowMs });
  } else {
    const limit = wsRateLimit.get(clientId);
    if (now > limit.resetTime) {
      limit.count = 1;
      limit.resetTime = now + windowMs;
    } else if (limit.count >= maxConnections) {
      return next(new Error('Rate limit exceeded'));
    } else {
      limit.count++;
    }
  }
  next();
});
```

## 🔒 Data Protection

### Encryption

#### Data at Rest
```typescript
// Database encryption (PostgreSQL)
// Enable pgcrypto extension
await prisma.$executeRaw`CREATE EXTENSION IF NOT EXISTS pgcrypto`;

// Encrypt sensitive data before storing
import crypto from 'crypto';

const encryptData = (data: string, key: string): string => {
  const algorithm = 'aes-256-gcm';
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipher(algorithm, key);
  
  let encrypted = cipher.update(data, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
};
```

#### Data in Transit
```typescript
// HTTPS/TLS configuration
const httpsOptions = {
  key: fs.readFileSync('path/to/private.key'),
  cert: fs.readFileSync('path/to/certificate.crt'),
  minVersion: 'TLSv1.2',
  ciphers: [
    'ECDHE-RSA-AES128-GCM-SHA256',
    'ECDHE-RSA-AES256-GCM-SHA384',
    'ECDHE-RSA-AES128-SHA256',
    'ECDHE-RSA-AES256-SHA384'
  ].join(':')
};

// WebSocket secure connection
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling']
});
```

### File Upload Security

#### File Validation
```typescript
import multer from 'multer';

const fileFilter = (req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Allowed file types
  const allowedTypes = ['js', 'ts', 'jsx', 'tsx', 'html', 'css', 'json', 'md', 'txt'];
  const fileExtension = file.originalname.split('.').pop()?.toLowerCase();
  
  if (!fileExtension || !allowedTypes.includes(fileExtension)) {
    return cb(new Error('File type not allowed'));
  }
  
  // Check file size (10MB limit)
  if (file.size > 10 * 1024 * 1024) {
    return cb(new Error('File too large'));
  }
  
  cb(null, true);
};

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10 // Max 10 files per request
  }
});
```

#### Malware Scanning
```typescript
// Integrate with antivirus service
import { scanFile } from './antivirus-service';

const scanUploadedFile = async (file: Buffer): Promise<boolean> => {
  try {
    const result = await scanFile(file);
    return result.isClean;
  } catch (error) {
    console.error('File scanning failed:', error);
    return false; // Fail closed for security
  }
};
```

## 🌐 Network Security

### CORS Configuration
```typescript
// CORS configuration
const corsOptions = {
  origin: (origin: string | undefined, callback: Function) => {
    const allowedOrigins = [
      'http://localhost:3000',
      'https://yourdomain.com',
      'https://app.yourdomain.com'
    ];
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count']
};

app.use(cors(corsOptions));
```

### Security Headers
```typescript
import helmet from 'helmet';

// Security headers middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "https:"],
      fontSrc: ["'self'", "https:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));
```

## 🔍 Audit & Logging

### Security Event Logging
```typescript
import winston from 'winston';

// Security logger
const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/security.log' }),
    new winston.transports.Console()
  ]
});

// Log security events
export const logSecurityEvent = (event: string, details: any) => {
  securityLogger.info({
    event,
    details,
    timestamp: new Date().toISOString(),
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id
  });
};

// Usage examples
logSecurityEvent('LOGIN_ATTEMPT', { email: userEmail, success: true });
logSecurityEvent('PERMISSION_DENIED', { resource: 'project', action: 'delete' });
logSecurityEvent('SUSPICIOUS_ACTIVITY', { pattern: 'multiple_failed_logins' });
```

### Access Logging
```typescript
// Access logging middleware
app.use(morgan('combined', {
  stream: {
    write: (message: string) => {
      accessLogger.info(message.trim());
    }
  }
}));

// Custom access logging
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    accessLogger.info({
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id
    });
  });
  
  next();
});
```

## 🚨 Incident Response

### Security Monitoring
```typescript
// Real-time security monitoring
export class SecurityMonitor {
  private static instance: SecurityMonitor;
  private suspiciousActivities: Map<string, number> = new Map();
  
  static getInstance(): SecurityMonitor {
    if (!SecurityMonitor.instance) {
      SecurityMonitor.instance = new SecurityMonitor();
    }
    return SecurityMonitor.instance;
  }
  
  recordActivity(userId: string, activity: string): void {
    const key = `${userId}:${activity}`;
    const count = this.suspiciousActivities.get(key) || 0;
    this.suspiciousActivities.set(key, count + 1);
    
    // Alert on suspicious patterns
    if (count > 10) {
      this.alertSecurityTeam(userId, activity, count);
    }
  }
  
  private alertSecurityTeam(userId: string, activity: string, count: number): void {
    // Send alert to security team
    securityLogger.warn({
      event: 'SUSPICIOUS_ACTIVITY_ALERT',
      userId,
      activity,
      count,
      timestamp: new Date().toISOString()
    });
  }
}
```

### Automated Response
```typescript
// Automated security responses
export const handleSecurityThreat = async (threat: SecurityThreat) => {
  switch (threat.type) {
    case 'BRUTE_FORCE_ATTEMPT':
      await blockIP(threat.ip, 3600000); // Block for 1 hour
      await notifyUser(threat.userId, 'Account locked due to suspicious activity');
      break;
      
    case 'UNAUTHORIZED_ACCESS':
      await revokeUserSessions(threat.userId);
      await notifyUser(threat.userId, 'Sessions revoked due to security concerns');
      break;
      
    case 'MALWARE_DETECTED':
      await quarantineFile(threat.fileId);
      await notifyUser(threat.userId, 'File quarantined due to security concerns');
      break;
  }
};
```

## 📋 Security Checklist

### Development Security
- [ ] Use HTTPS in production
- [ ] Implement proper CORS policies
- [ ] Validate and sanitize all inputs
- [ ] Use parameterized queries (no SQL injection)
- [ ] Implement rate limiting
- [ ] Use secure session management
- [ ] Log security events
- [ ] Regular security audits

### Production Security
- [ ] Enable security headers (Helmet)
- [ ] Use environment variables for secrets
- [ ] Regular dependency updates
- [ ] Database encryption at rest
- [ ] File upload scanning
- [ ] Access logging
- [ ] Backup encryption
- [ ] SSL/TLS configuration

### Monitoring & Response
- [ ] Security event logging
- [ ] Real-time threat detection
- [ ] Automated response systems
- [ ] Incident response plan
- [ ] Regular security reviews
- [ ] Penetration testing
- [ ] Security training for team

## 🔧 Security Tools Integration

### Antivirus Integration
```typescript
// ClamAV integration
import { ClamAV } from 'clamav.js';

const clamav = new ClamAV({
  host: process.env.CLAMAV_HOST || 'localhost',
  port: process.env.CLAMAV_PORT || 3310
});

export const scanFileForMalware = async (fileBuffer: Buffer): Promise<boolean> => {
  try {
    const result = await clamav.scanBuffer(fileBuffer);
    return result.isInfected === false;
  } catch (error) {
    console.error('ClamAV scan failed:', error);
    return false; // Fail closed
  }
};
```

### Vulnerability Scanning
```typescript
// npm audit integration
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export const runSecurityAudit = async (): Promise<any> => {
  try {
    const { stdout } = await execAsync('npm audit --json');
    const auditResults = JSON.parse(stdout);
    
    if (auditResults.vulnerabilities) {
      securityLogger.warn({
        event: 'VULNERABILITIES_DETECTED',
        vulnerabilities: auditResults.vulnerabilities
      });
    }
    
    return auditResults;
  } catch (error) {
    console.error('Security audit failed:', error);
    throw error;
  }
};
```

## 📚 Security Resources

### Documentation
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [Express.js Security](https://expressjs.com/en/advanced/best-practices-security.html)

### Tools
- [Helmet.js](https://helmetjs.github.io/) - Security headers
- [express-rate-limit](https://github.com/nfriedly/express-rate-limit) - Rate limiting
- [express-validator](https://express-validator.github.io/) - Input validation
- [bcrypt](https://github.com/dcodeIO/bcrypt.js) - Password hashing

### Testing
- [OWASP ZAP](https://owasp.org/www-project-zap/) - Security testing
- [Burp Suite](https://portswigger.net/burp) - Web application security testing
- [Nmap](https://nmap.org/) - Network security scanner

## 🆘 Security Incident Response

### Immediate Actions
1. **Isolate** - Stop the attack from spreading
2. **Assess** - Determine the scope and impact
3. **Contain** - Prevent further damage
4. **Eradicate** - Remove the threat
5. **Recover** - Restore normal operations
6. **Learn** - Document lessons learned

### Contact Information
- **Security Team**: security@yourcompany.com
- **Emergency**: +1-XXX-XXX-XXXX
- **Incident Response**: https://yourcompany.com/security/incident

### Reporting Security Issues
If you discover a security vulnerability, please report it to:
- **Email**: security@yourcompany.com
- **PGP Key**: [Security PGP Key](https://yourcompany.com/security/pgp)
- **Bug Bounty**: [Security Bug Bounty Program](https://yourcompany.com/security/bounty)
