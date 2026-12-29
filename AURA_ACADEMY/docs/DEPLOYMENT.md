# 🚀 AURA Academy - Deployment Guide

Complete guide for deploying AURA Academy to production environments.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Local Development](#local-development)
4. [Docker Deployment](#docker-deployment)
5. [Cloud Hosting](#cloud-hosting)
6. [Database Setup](#database-setup)
7. [Security Checklist](#security-checklist)
8. [Monitoring](#monitoring)
9. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Services
- Node.js >= 18.0.0
- MongoDB >= 5.0
- AWS S3 Account (or Cloudinary)
- Google Gemini API Key
- Razorpay Account (for payments)
- Jitsi Meet Infrastructure (optional, uses meet.jit.si by default)

### Development Tools
- Git
- Docker & Docker Compose (optional)
- PM2 (for process management)
- Nginx (for reverse proxy)

---

## Environment Setup

### 1. Clone Repository
```bash
git clone https://github.com/aura-academy/platform.git
cd AURA_ACADEMY
```

### 2. Backend Setup
```bash
cd backend
npm install

# Create .env file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

### 3. Frontend Setup
```bash
cd ../frontend
npm install

# Create .env file
cp .env.example .env

# Edit .env
nano .env
```

---

## Local Development

### Start Backend
```bash
cd backend
npm run dev
# Server runs on http://localhost:5000
```

### Start Frontend
```bash
cd frontend
npm run dev
# App runs on http://localhost:5173
```

### API Documentation
- Health Check: `http://localhost:5000/health`
- API Routes: `http://localhost:5000/api`

---

## Docker Deployment

### Build Images
```bash
# Backend
docker build -t aura-academy-backend:latest ./backend

# Frontend
docker build -t aura-academy-frontend:latest ./frontend
```

### Run Containers
```bash
# Backend
docker run -d \
  --name aura-backend \
  -p 5000:5000 \
  --env-file backend/.env \
  aura-academy-backend:latest

# Frontend
docker run -d \
  --name aura-frontend \
  -p 5173:5173 \
  --env-file frontend/.env \
  aura-academy-frontend:latest
```

### Docker Compose (Recommended)
```bash
docker-compose up -d
```

---

## Cloud Hosting

### Render.com Deployment

#### Backend
1. Connect GitHub repository
2. Create new Web Service
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Add Environment Variables
6. Deploy

#### Frontend
1. Create new Static Site
2. Connect GitHub repository
3. Build Command: `npm run build`
4. Publish Directory: `dist`
5. Deploy

### Railway.app Deployment

#### Backend
```bash
# Login to Railway
railway login

# Initialize project
railway init

# Set environment variables
railway variable set MONGODB_URI=...
railway variable set JWT_SECRET=...

# Deploy
railway up
```

#### Frontend
1. Connect GitHub
2. Set build command: `npm run build`
3. Set start command: `npm run dev` (or serve dist)
4. Deploy

### AWS Deployment

#### Backend (EC2)
```bash
# Launch EC2 Instance
# Connect via SSH
ssh -i key.pem ec2-user@your-instance.aws.com

# Install dependencies
sudo yum update
sudo yum install nodejs npm
sudo yum install mongodb-org

# Clone and setup
git clone <repo>
cd AURA_ACADEMY/backend
npm install

# Install PM2
sudo npm install -g pm2

# Start application
pm2 start server.js --name "aura-backend"
pm2 startup
pm2 save

# Setup Nginx reverse proxy
sudo yum install nginx
# Configure /etc/nginx/sites-available/default
sudo systemctl start nginx
```

#### Frontend (CloudFront + S3)
```bash
# Build
cd frontend
npm run build

# Upload to S3
aws s3 sync dist/ s3://aura-academy-frontend/

# Create CloudFront distribution
# Origin: S3 bucket
# Alternate Domain Names: yourdomain.com
```

---

## Database Setup

### MongoDB Atlas (Recommended)

1. Create Account on mongodb.com/atlas
2. Create Free Cluster
3. Get Connection String
4. Update MONGODB_URI in .env
5. Create Database: `aura_academy`
6. Run migrations:

```bash
# No migrations needed, MongoDB creates collections on first use
# But ensure indexes are created by starting server once
```

### Local MongoDB

```bash
# Install MongoDB
# macOS
brew tap mongodb/brew
brew install mongodb-community

# Start service
brew services start mongodb-community

# Create database
mongosh
use aura_academy
```

---

## Security Checklist

### Environment Variables
- [ ] JWT_SECRET (min 32 chars)
- [ ] JWT_REFRESH_SECRET (min 32 chars)
- [ ] MONGODB_URI (Atlas with credentials)
- [ ] AWS credentials (access key & secret)
- [ ] Gemini API Key
- [ ] Razorpay keys
- [ ] SYSTEM_KEY for admin registration

### SSL/HTTPS
```bash
# Using Let's Encrypt (Free)
sudo apt-get install certbot python3-certbot-nginx
sudo certbot certonly --nginx -d yourdomain.com
```

### Firewall
```bash
# Ubuntu
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### Database
- [ ] Enable MongoDB authentication
- [ ] Use network whitelist in Atlas
- [ ] Backup strategy enabled
- [ ] Encryption at rest enabled

### Application
- [ ] CORS configured properly
- [ ] Rate limiting enabled
- [ ] Input validation active
- [ ] SQL injection prevention
- [ ] XSS protection headers set

---

## Monitoring

### Application Monitoring
```bash
# Install monitoring tools
npm install --save-dev @sentry/node

# Configure error tracking
# Update server.js
```

### Database Monitoring
```bash
# MongoDB Atlas Dashboard
# Monitor:
# - Connection count
# - Query performance
# - Storage usage
```

### Server Monitoring
```bash
# Install PM2 Monitoring
pm2 web  # Opens dashboard on localhost:9615
```

### Logs
```bash
# View logs
pm2 logs aura-backend

# Rotate logs
pm2 logrotate
```

---

## Troubleshooting

### Backend Issues

#### Port Already in Use
```bash
# Find process using port 5000
lsof -i :5000
kill -9 <PID>
```

#### Database Connection Failed
```bash
# Check MongoDB is running
ps aux | grep mongod

# Test connection
mongosh "mongodb+srv://user:pass@cluster.mongodb.net/aura_academy"
```

#### Gemini API Errors
- Verify API key is valid
- Check rate limits
- Ensure GEMINI_API_KEY is set

### Frontend Issues

#### Build Errors
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

#### CORS Errors
- Check FRONTEND_URL in backend .env
- Verify API_URL in frontend .env
- Ensure proxy configuration in Vite

#### Socket.IO Connection Failed
- Check WebSocket support on server
- Verify Socket URL matches backend
- Check firewall allows port 5000

---

## Performance Optimization

### Backend
```javascript
// Enable compression
const compression = require('compression');
app.use(compression());

// Cache static content
app.use(express.static('public', { maxAge: '1h' }));
```

### Frontend
```bash
# Build optimization
npm run build

# Analyze bundle
npm install -g webpack-bundle-analyzer
```

### Database
- Enable indexing on frequently queried fields
- Use aggregation pipelines for complex queries
- Monitor slow queries

---

## Backup Strategy

### Database Backup
```bash
# MongoDB backup
mongodump --uri="mongodb+srv://..." --out=./backup

# Scheduled backup (cron)
0 2 * * * mongodump --uri="..." --out=/backups/$(date +\%Y\%m\%d)
```

### File Backup
```bash
# S3 backup
aws s3 sync /uploads s3://aura-academy-backup/uploads
```

---

## Support

For deployment issues:
- GitHub Issues: https://github.com/aura-academy/platform/issues
- Documentation: https://docs.auraacademy.com
- Email: support@auraacademy.com

---

**Last Updated:** 2024
**Version:** 1.0.0
