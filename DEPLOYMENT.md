# Deployment Guide

This guide covers deploying the Collaborative Code Editor application to various platforms and environments.

## 🚀 Quick Start with Docker

### Prerequisites
- Docker and Docker Compose installed
- At least 4GB RAM available
- Ports 3000, 5000, 5432, 6379 available

### 1. Clone and Setup
```bash
git clone <repository-url>
cd collaborative-code-editor
```

### 2. Environment Configuration
```bash
# Copy environment files
cp backend/env.example backend/.env
cp frontend/.env.example frontend/.env.local

# Edit backend/.env with your configuration
DATABASE_URL="postgresql://postgres:postgres123@localhost:5432/collaborative_editor"
JWT_SECRET="your-super-secret-jwt-key-here"
AWS_ACCESS_KEY_ID="your-aws-access-key"
AWS_SECRET_ACCESS_KEY="your-aws-secret-key"
AWS_REGION="us-east-1"
AWS_S3_BUCKET="your-s3-bucket"

# Edit frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

### 3. Start with Docker Compose
```bash
# Build and start all services
docker-compose up --build -d

# Check service status
docker-compose ps

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

### 4. Database Setup
```bash
# Run database migrations
docker-compose exec backend npm run db:migrate

# Seed initial data (optional)
docker-compose exec backend npm run db:seed
```

### 5. Access the Application
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Database: localhost:5432
- Redis: localhost:6379

## 🐳 Docker Deployment

### Production Docker Compose
```bash
# Use production configuration
docker-compose -f docker-compose.prod.yml up --build -d
```

### Individual Container Deployment
```bash
# Build backend image
cd backend
docker build -t collaborative-editor-backend .

# Build frontend image
cd ../frontend
docker build -t collaborative-editor-frontend .

# Run containers
docker run -d --name backend -p 5000:5000 collaborative-editor-backend
docker run -d --name frontend -p 3000:3000 collaborative-editor-frontend
```

## ☁️ Cloud Deployment

### AWS Deployment

#### Option 1: ECS with Fargate
```bash
# Install AWS CLI and configure
aws configure

# Create ECS cluster
aws ecs create-cluster --cluster-name collaborative-editor

# Create task definition
aws ecs register-task-definition --cli-input-json file://ecs-task-definition.json

# Create service
aws ecs create-service --cluster collaborative-editor --service-name backend --task-definition backend:1
```

#### Option 2: EC2 with Docker
```bash
# Launch EC2 instance
aws ec2 run-instances \
  --image-id ami-0c02fb55956c7d316 \
  --instance-type t3.medium \
  --key-name your-key-pair \
  --security-group-ids sg-xxxxxxxxx

# SSH into instance and run
sudo yum update -y
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker

# Clone and run application
git clone <repository-url>
cd collaborative-code-editor
docker-compose up -d
```

### Google Cloud Platform

#### Option 1: Cloud Run
```bash
# Install gcloud CLI
gcloud auth login
gcloud config set project your-project-id

# Deploy backend
cd backend
gcloud run deploy backend \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated

# Deploy frontend
cd ../frontend
gcloud run deploy frontend \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

#### Option 2: GKE (Kubernetes)
```bash
# Create GKE cluster
gcloud container clusters create collaborative-editor \
  --zone us-central1-a \
  --num-nodes 3

# Deploy with kubectl
kubectl apply -f k8s/
```

### Azure Deployment

#### Option 1: Azure Container Instances
```bash
# Install Azure CLI
az login
az group create --name collaborative-editor --location eastus

# Deploy backend
az container create \
  --resource-group collaborative-editor \
  --name backend \
  --image collaborative-editor-backend \
  --ports 5000

# Deploy frontend
az container create \
  --resource-group collaborative-editor \
  --name frontend \
  --image collaborative-editor-frontend \
  --ports 3000
```

#### Option 2: Azure Kubernetes Service
```bash
# Create AKS cluster
az aks create \
  --resource-group collaborative-editor \
  --name collaborative-editor-aks \
  --node-count 3

# Deploy with kubectl
kubectl apply -f k8s/
```

## 🚀 Platform-Specific Deployment

### Vercel (Frontend)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from frontend directory
cd frontend
vercel --prod
```

### Netlify (Frontend)
```bash
# Install Netlify CLI
npm install -g netlify-cli

# Deploy from frontend directory
cd frontend
netlify deploy --prod
```

### Railway (Full Stack)
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

### Render (Full Stack)
```bash
# Connect GitHub repository
# Render will automatically detect and deploy
# Configure environment variables in dashboard
```

## 🐧 Self-Hosted Server

### Ubuntu/Debian Server
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y curl git nginx postgresql postgresql-contrib redis-server

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Clone application
git clone <repository-url>
cd collaborative-code-editor

# Setup environment
cp backend/env.example backend/.env
cp frontend/.env.example frontend/.env.local

# Edit configuration files
nano backend/.env
nano frontend/.env.local

# Start with Docker
docker-compose up -d

# Setup Nginx reverse proxy
sudo cp nginx/nginx.conf /etc/nginx/sites-available/collaborative-editor
sudo ln -s /etc/nginx/sites-available/collaborative-editor /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### CentOS/RHEL Server
```bash
# Update system
sudo yum update -y

# Install dependencies
sudo yum install -y curl git nginx postgresql postgresql-server redis

# Install Node.js
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Docker
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker

# Follow Ubuntu steps from here...
```

## 🔒 SSL/HTTPS Configuration

### Let's Encrypt with Certbot
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain SSL certificate
sudo certbot --nginx -d yourdomain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Self-Signed Certificate (Development)
```bash
# Generate certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/private.key \
  -out nginx/ssl/certificate.crt

# Configure Nginx
# See nginx/nginx.conf for SSL configuration
```

## 📊 Monitoring and Logging

### Application Monitoring
```bash
# Health checks
curl http://localhost:5000/health
curl http://localhost:3000/api/health

# Log monitoring
docker-compose logs -f backend
docker-compose logs -f frontend

# Resource usage
docker stats
```

### System Monitoring
```bash
# Install monitoring tools
sudo apt install -y htop iotop nethogs

# Monitor system resources
htop
iotop
nethogs
```

## 🔄 CI/CD Pipeline

### GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to server
        uses: appleboy/ssh-action@v0.1.5
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.KEY }}
          script: |
            cd collaborative-code-editor
            git pull
            docker-compose down
            docker-compose up --build -d
```

### GitLab CI
```yaml
# .gitlab-ci.yml
stages:
  - deploy

deploy:
  stage: deploy
  script:
    - ssh user@server "cd collaborative-code-editor && git pull && docker-compose up --build -d"
  only:
    - main
```

## 🚨 Troubleshooting

### Common Issues

#### Database Connection Failed
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check connection
psql -h localhost -U postgres -d collaborative_editor

# Reset database
docker-compose down -v
docker-compose up -d postgres
docker-compose exec backend npm run db:migrate
```

#### Port Already in Use
```bash
# Find process using port
sudo lsof -i :3000
sudo lsof -i :5000

# Kill process
sudo kill -9 <PID>

# Or change ports in docker-compose.yml
```

#### Memory Issues
```bash
# Check memory usage
free -h
docker system df

# Clean up Docker
docker system prune -a
docker volume prune
```

#### SSL Issues
```bash
# Check certificate validity
openssl x509 -in nginx/ssl/certificate.crt -text -noout

# Test SSL connection
openssl s_client -connect yourdomain.com:443
```

## 📚 Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Nginx Configuration](https://nginx.org/en/docs/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [AWS ECS Documentation](https://docs.aws.amazon.com/ecs/)
- [Google Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Azure Container Instances](https://docs.microsoft.com/en-us/azure/container-instances/)

## 🆘 Support

For deployment issues:
1. Check the logs: `docker-compose logs -f`
2. Verify environment variables
3. Check network connectivity
4. Review security group/firewall settings
5. Create an issue in the repository

## 🔄 Updates and Maintenance

### Regular Updates
```bash
# Update application
git pull origin main
docker-compose down
docker-compose up --build -d

# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Docker images
docker-compose pull
docker-compose up -d
```

### Backup Strategy
```bash
# Database backup
docker-compose exec postgres pg_dump -U postgres collaborative_editor > backup.sql

# File backup
tar -czf files-backup.tar.gz ./uploads/

# Automated backup script
# Create cron job for daily backups
```
