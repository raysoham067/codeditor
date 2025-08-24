# Collaborative Code Editor

A full-stack collaborative code editor web app with real-time collaboration, project management, and design tools.

## 🚀 Features

### Core Functionality
- **Real-time Collaborative Coding**: Multiple users can edit code simultaneously
- **VS Code-like Experience**: Syntax highlighting, IntelliSense, debugging, live previews
- **Design Collaboration**: Figma-like canvas for UI design and diagrams
- **Project Management**: JIRA-inspired boards, tasks, and issue tracking
- **VS Code Extensions**: Import and use all VS Code extensions and themes

### Authentication & Access
- Email/Password authentication with NextAuth.js
- Workspace invite links and codes
- Role-based permissions (Owner, Editor, Viewer)

### GitHub Integration
- Direct push/pull to GitHub repositories
- One-click deployment to Vercel, Netlify

### Real-time Collaboration
- WebSocket-based real-time sync
- Live cursor tracking and presence indicators
- Chat panel and video/audio call integration
- Version history and rollback support

## 🏗️ Architecture

```
Frontend (Next.js) ←→ Backend (Express + Socket.io) ←→ Database (PostgreSQL)
       ↓                    ↓                           ↓
   Real-time UI         WebSocket APIs              File Storage (S3)
   Code Editor         REST APIs                   User Management
   Design Canvas       Auth Middleware             Project Management
```

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, TypeScript, TailwindCSS, shadcn/ui
- **Backend**: Node.js, Express, Socket.io, Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: NextAuth.js
- **File Storage**: AWS S3
- **Real-time**: Socket.io
- **Code Execution**: Docker containers

## 📁 Project Structure

```
├── frontend/                 # Next.js frontend application
│   ├── components/          # Reusable UI components
│   ├── pages/              # Next.js pages and API routes
│   ├── hooks/              # Custom React hooks
│   ├── store/              # State management (Zustand)
│   └── types/              # TypeScript type definitions
├── backend/                 # Express.js backend application
│   ├── src/
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Express middleware
│   │   ├── models/         # Database models
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   └── websocket/      # Socket.io handlers
│   └── prisma/             # Database schema and migrations
├── docker/                  # Docker configuration files
└── docs/                    # Documentation and API specs
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL database
- Docker (for code execution sandbox)
- AWS S3 bucket (for file storage)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd collaborative-code-editor
   ```

2. **Install dependencies**
   ```bash
   npm run install:all
   ```

3. **Environment Setup**
   ```bash
   # Copy environment files
   cp frontend/.env.example frontend/.env.local
   cp backend/.env.example backend/.env
   
   # Configure your environment variables
   ```

4. **Database Setup**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

5. **Start Development**
   ```bash
   npm run dev
   ```

   This will start both frontend (port 3000) and backend (port 5000)

## 🔧 Configuration

### Environment Variables

#### Frontend (.env.local)
```env
NEXTAUTH_SECRET=your-secret-key
NEXTAUTH_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

#### Backend (.env)
```env
DATABASE_URL="postgresql://user:password@localhost:5432/collaborative_editor"
JWT_SECRET=your-jwt-secret
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-s3-bucket
```

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Project Endpoints
- `GET /api/projects` - List user projects
- `POST /api/projects` - Create new project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Collaboration Endpoints
- `POST /api/projects/:id/join` - Join project with invite code
- `GET /api/projects/:id/members` - List project members
- `PUT /api/projects/:id/members/:userId` - Update member role

### WebSocket Events
- `join-project` - Join project collaboration session
- `leave-project` - Leave project session
- `code-change` - Broadcast code changes
- `cursor-move` - Broadcast cursor position
- `chat-message` - Send chat messages

## 🔒 Security Features

- JWT-based authentication
- Role-based access control
- Input validation and sanitization
- Rate limiting
- CORS configuration
- Secure WebSocket connections
- Encrypted file storage

## 🚀 Deployment

### Docker Deployment
```bash
# Build and run with Docker Compose
docker-compose up --build
```

### Manual Deployment
1. Build the applications: `npm run build`
2. Set production environment variables
3. Start the backend: `npm start`
4. Deploy frontend to Vercel/Netlify

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in the `docs/` folder
- Review the API specifications
