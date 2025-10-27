# Deployment Guide

This guide covers deploying the Talent Competition Management System to production.

## Deployment Options

### Option 1: Traditional VPS (Recommended for Charities)

This is the most cost-effective option for small charities.

#### Providers
- **DigitalOcean**: $6/month for basic droplet
- **Linode**: $5/month
- **Vultr**: $6/month
- **Hetzner**: €4.5/month (Europe)

#### Setup Steps

1. **Create a VPS**
   ```bash
   # Choose Ubuntu 22.04 LTS
   # Minimum specs: 1 CPU, 1GB RAM, 25GB SSD
   ```

2. **Initial Server Setup**
   ```bash
   # SSH into your server
   ssh root@your-server-ip

   # Update system
   apt update && apt upgrade -y

   # Create application user
   adduser appuser
   usermod -aG sudo appuser
   ```

3. **Install Dependencies**
   ```bash
   # Install Node.js
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt install -y nodejs

   # Install PostgreSQL
   sudo apt install -y postgresql postgresql-contrib

   # Install nginx (web server)
   sudo apt install -y nginx

   # Install certbot (for SSL)
   sudo apt install -y certbot python3-certbot-nginx
   ```

4. **Configure PostgreSQL**
   ```bash
   # Switch to postgres user
   sudo -i -u postgres

   # Create database and user
   psql
   CREATE DATABASE talent_competition;
   CREATE USER appuser WITH PASSWORD 'secure_password_here';
   GRANT ALL PRIVILEGES ON DATABASE talent_competition TO appuser;
   \q

   exit
   ```

5. **Deploy Application**
   ```bash
   # Switch to app user
   su - appuser

   # Clone your repository (or upload files)
   git clone <your-repo-url> /home/appuser/app
   cd /home/appuser/app

   # Install dependencies
   npm install --production

   # Create .env file
   nano .env
   ```

   Configure `.env`:
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=talent_competition
   DB_USER=appuser
   DB_PASSWORD=secure_password_here

   PORT=3000
   NODE_ENV=production

   JWT_SECRET=<generate_random_64_char_string>
   JWT_EXPIRES_IN=24h

   RESULTS_REVEAL_DELAY_MINUTES=30
   APPEAL_COST=25
   ```

   ```bash
   # Initialize database
   npm run init-db
   npm run seed
   ```

6. **Set Up Process Manager (PM2)**
   ```bash
   # Install PM2 globally
   sudo npm install -g pm2

   # Start application
   pm2 start server/index.js --name talent-competition

   # Configure PM2 to start on boot
   pm2 startup
   pm2 save
   ```

7. **Configure Nginx**
   ```bash
   sudo nano /etc/nginx/sites-available/talent-competition
   ```

   Add:
   ```nginx
   server {
       listen 80;
       server_name your-domain.com www.your-domain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }
   }
   ```

   ```bash
   # Enable site
   sudo ln -s /etc/nginx/sites-available/talent-competition /etc/nginx/sites-enabled/

   # Test configuration
   sudo nginx -t

   # Restart nginx
   sudo systemctl restart nginx
   ```

8. **Set Up SSL Certificate**
   ```bash
   # Get certificate from Let's Encrypt
   sudo certbot --nginx -d your-domain.com -d www.your-domain.com

   # Auto-renewal is set up automatically
   # Test renewal
   sudo certbot renew --dry-run
   ```

9. **Configure Firewall**
   ```bash
   sudo ufw allow 'Nginx Full'
   sudo ufw allow OpenSSH
   sudo ufw enable
   ```

### Option 2: Docker Deployment

For containerized deployment:

1. **Create Dockerfile**
   ```dockerfile
   FROM node:18-alpine

   WORKDIR /app

   COPY package*.json ./
   RUN npm install --production

   COPY . .

   EXPOSE 3000

   CMD ["node", "server/index.js"]
   ```

2. **Create docker-compose.yml**
   ```yaml
   version: '3.8'

   services:
     db:
       image: postgres:15-alpine
       environment:
         POSTGRES_DB: talent_competition
         POSTGRES_USER: appuser
         POSTGRES_PASSWORD: secure_password
       volumes:
         - postgres_data:/var/lib/postgresql/data
       restart: unless-stopped

     app:
       build: .
       ports:
         - "3000:3000"
       environment:
         DB_HOST: db
         DB_PORT: 5432
         DB_NAME: talent_competition
         DB_USER: appuser
         DB_PASSWORD: secure_password
         JWT_SECRET: your_jwt_secret
         NODE_ENV: production
       depends_on:
         - db
       restart: unless-stopped

   volumes:
     postgres_data:
   ```

3. **Deploy**
   ```bash
   docker-compose up -d
   ```

### Option 3: Platform as a Service (PaaS)

#### Heroku (Free tier available)

1. **Install Heroku CLI**
   ```bash
   npm install -g heroku
   heroku login
   ```

2. **Create Heroku App**
   ```bash
   heroku create talent-competition
   ```

3. **Add PostgreSQL**
   ```bash
   heroku addons:create heroku-postgresql:mini
   ```

4. **Set Environment Variables**
   ```bash
   heroku config:set JWT_SECRET=your_secret
   heroku config:set NODE_ENV=production
   ```

5. **Deploy**
   ```bash
   git push heroku main
   ```

6. **Initialize Database**
   ```bash
   heroku run npm run init-db
   heroku run npm run seed
   ```

#### Render (Free tier available)

1. Connect GitHub repository
2. Select "Web Service"
3. Configure:
   - Build Command: `npm install`
   - Start Command: `npm start`
4. Add PostgreSQL database
5. Set environment variables
6. Deploy

## Post-Deployment Tasks

### 1. Change Default Admin Password

```sql
-- Connect to database
psql -U appuser -d talent_competition

-- Update admin password
-- First, generate hash using bcrypt (in Node.js)
-- Then update:
UPDATE users SET password_hash = 'your_new_hash' WHERE username = 'admin';
```

Or through the application:
1. Login as admin
2. Go to Users tab
3. Edit admin user
4. Change password

### 2. Configure Backups

#### Automated PostgreSQL Backups

Create backup script (`/home/appuser/backup.sh`):

```bash
#!/bin/bash

BACKUP_DIR="/home/appuser/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DB_NAME="talent_competition"
DB_USER="appuser"

# Create backup directory if it doesn't exist
mkdir -p $BACKUP_DIR

# Create backup
pg_dump -U $DB_USER $DB_NAME > $BACKUP_DIR/backup_$TIMESTAMP.sql

# Keep only last 7 days of backups
find $BACKUP_DIR -name "backup_*.sql" -mtime +7 -delete

echo "Backup completed: backup_$TIMESTAMP.sql"
```

Make executable and add to crontab:

```bash
chmod +x /home/appuser/backup.sh

# Add to crontab (daily at 2 AM)
crontab -e
```

Add line:
```
0 2 * * * /home/appuser/backup.sh >> /home/appuser/backup.log 2>&1
```

### 3. Set Up Monitoring

#### Simple Uptime Monitoring

Use free services:
- **UptimeRobot**: https://uptimerobot.com (free)
- **Pingdom**: Free tier available
- **Better Uptime**: Free tier available

#### Log Monitoring

```bash
# View application logs
pm2 logs talent-competition

# View nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log

# View PostgreSQL logs
sudo tail -f /var/log/postgresql/postgresql-15-main.log
```

### 4. Performance Tuning

#### PostgreSQL Optimization

Edit `/etc/postgresql/15/main/postgresql.conf`:

```conf
# For 1GB RAM server
shared_buffers = 256MB
effective_cache_size = 768MB
maintenance_work_mem = 64MB
work_mem = 4MB
```

Restart PostgreSQL:
```bash
sudo systemctl restart postgresql
```

#### Nginx Caching

Add to nginx config:

```nginx
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### 5. Security Hardening

#### Fail2Ban (Prevent Brute Force)

```bash
sudo apt install -y fail2ban

# Configure
sudo nano /etc/fail2ban/jail.local
```

Add:
```ini
[nginx-limit-req]
enabled = true
filter = nginx-limit-req
action = iptables-multiport[name=ReqLimit, port="http,https", protocol=tcp]
logpath = /var/log/nginx/error.log
```

```bash
sudo systemctl restart fail2ban
```

#### Regular Updates

```bash
# Create update script
sudo nano /home/appuser/update.sh
```

```bash
#!/bin/bash
sudo apt update
sudo apt upgrade -y
sudo apt autoremove -y
```

```bash
chmod +x /home/appuser/update.sh

# Add to crontab (weekly on Sunday at 3 AM)
0 3 * * 0 /home/appuser/update.sh
```

## Updating the Application

### Manual Update

```bash
# SSH into server
ssh appuser@your-server-ip

cd /home/appuser/app

# Pull latest changes
git pull origin main

# Install any new dependencies
npm install --production

# Restart application
pm2 restart talent-competition
```

### Automated Deployment (CI/CD)

#### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
    - name: Deploy to server
      uses: appleboy/ssh-action@master
      with:
        host: ${{ secrets.SERVER_HOST }}
        username: ${{ secrets.SERVER_USER }}
        key: ${{ secrets.SSH_PRIVATE_KEY }}
        script: |
          cd /home/appuser/app
          git pull origin main
          npm install --production
          pm2 restart talent-competition
```

## Cost Estimates

### Minimal Setup (Small Charity)
- VPS: $5-6/month
- Domain: $10-15/year
- SSL: Free (Let's Encrypt)
- **Total**: ~$70-85/year

### Medium Setup
- VPS: $12/month (2GB RAM)
- Domain: $15/year
- Backup Storage: $5/month
- **Total**: ~$220/year

### Scaling Considerations

The system can handle:
- **Basic VPS** (1GB RAM): 50-100 concurrent users
- **Medium VPS** (2GB RAM): 200-500 concurrent users
- **Large VPS** (4GB RAM): 500-1000+ concurrent users

For most local charity events (typically <100 concurrent users), the basic setup is sufficient.

## Troubleshooting

### Application Won't Start

```bash
# Check logs
pm2 logs talent-competition

# Check environment variables
pm2 show talent-competition
```

### Database Connection Issues

```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Check connections
sudo -u postgres psql
\conninfo
\l
```

### High Memory Usage

```bash
# Check processes
pm2 monit

# Restart if needed
pm2 restart talent-competition
```

### Nginx Issues

```bash
# Test configuration
sudo nginx -t

# Restart nginx
sudo systemctl restart nginx

# Check logs
sudo tail -f /var/log/nginx/error.log
```

## Support & Maintenance

### Regular Maintenance Tasks

**Daily**:
- Monitor application logs
- Check for errors

**Weekly**:
- Review backup logs
- Check disk space: `df -h`
- Review system updates

**Monthly**:
- Test backup restoration
- Review security logs
- Update dependencies: `npm outdated`

**Quarterly**:
- Security audit
- Performance review
- Update Node.js version if needed

## Emergency Procedures

### Database Corruption

```bash
# Stop application
pm2 stop talent-competition

# Restore from backup
psql -U appuser -d talent_competition < /home/appuser/backups/backup_YYYYMMDD_HHMMSS.sql

# Restart application
pm2 start talent-competition
```

### Application Crash

```bash
# Check logs for errors
pm2 logs talent-competition --err

# Restart application
pm2 restart talent-competition

# If persistent, revert to previous version
cd /home/appuser/app
git reset --hard <previous-commit-hash>
pm2 restart talent-competition
```

---

**Need Help?** Consult the README.md for application-specific issues, or check server provider documentation for infrastructure issues.
