# Step 21 — Create EC2 Launch Template

## Goal
Define how EC2 instances should be launched by the Auto Scaling Group — OS, security group, IAM role, and startup script.

---

## Prerequisites Before Launching Instances
1. **RDS Schema Ready:** Complete `docs/05-rds-setup.md` (including Step 20b) so `identitydb` and the `identities` table exist before EC2 boots.
2. **Backend Package in S3:** Zip the backend (`src`, `package.json`, `.env.example`) into `backend.zip` and upload it to `s3://identity-app-uploads-td/uploads/backend.zip`.

---

## AWS Console Steps

1. Go to **EC2** → **Launch Templates** → **Create launch template**
2. Fill in:
   - **Name:** `identity-app-launch-template`
   - **Description:** `Launch template for identity app EC2 instances`
   - **Auto Scaling guidance:** Check the checkbox ✅

3. **Application and OS Images:**
   - Click **Quick Start** → **Amazon Linux** → Select `Amazon Linux 2023 AMI`

4. **Instance type:** `t3.micro` (or `t2.micro`, free tier eligible)

5. **Key pair:** `Don't include in launch template` (we use SSM, not SSH)

6. **Network settings:**
   - **Subnet:** Don't include (ASG picks the subnet)
   - **Security groups:** Select `ec2-app-sg`

7. **Storage:** 1 volume, 8GB gp3, Encrypted ✅

8. **Advanced details:**
   - **IAM instance profile:** `ec2-identity-app-role`
   - **Metadata version:** V2 only (token required / IMDSv2 — default on Amazon Linux 2023)
   - **User data:** Paste the automated startup script below

> If you update User Data later, use **Actions → Modify template (Create new version)** and then **Actions → Set default version** so the ASG picks up the latest script.

---

## User Data Script (paste in Advanced Details → User data)

This fully automates backend deployment on every new EC2 instance launched by the Auto Scaling Group:

```bash
#!/bin/bash
set -xe

# Log all user-data output for easy debugging (/var/log/user-data.log)
exec > >(tee /var/log/user-data.log | logger -t user-data -s 2>/dev/console) 2>&1

# 1. Install Node.js, npm, and unzip
dnf install -y nodejs npm unzip

# 2. Pull backend package from private S3 bucket and extract
mkdir -p /opt/identity-app
cd /opt/identity-app
aws s3 cp s3://identity-app-uploads-td/uploads/backend.zip .
unzip -o backend.zip
rm -f backend.zip

# 3. Install dependencies
npm install

# 4. Create production .env file
cat > /opt/identity-app/.env << 'EOF'
PORT=3000
NODE_ENV=production
AWS_REGION=ap-southeast-2
S3_BUCKET_NAME=identity-app-uploads-td
DB_SECRET_NAME=identity-app-db-secret
DB_HOST=identity-app-db.c5mm220mm6zk.ap-southeast-2.rds.amazonaws.com
DB_PORT=5432
DB_NAME=identitydb
EOF

# 5. Create systemd service unit
cat > /etc/systemd/system/identity-app.service << 'EOF'
[Unit]
Description=Identity App Node.js Backend
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/identity-app
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
EnvironmentFile=/opt/identity-app/.env
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

# 6. Enable on boot and start immediately
systemctl daemon-reload
systemctl enable --now identity-app
```

> Make sure `uploads/backend.zip` is uploaded to S3 (`identity-app-uploads-td`) before launching instances from this template.

### Alternative: Pull Backend from GitHub (Instead of S3 `backend.zip`)
If you prefer pulling directly from your public GitHub repository (works via outbound HTTPS 443 through the NAT Gateway with no Git credentials needed), replace steps `# 1` and `# 2` in the User Data script above with:

```bash
# 1. Install Node.js, npm, and git
dnf install -y nodejs npm git

# 2. Clone GitHub repo and copy backend/ into /opt/identity-app
git clone --depth 1 https://github.com/<your-username>/<your-repo>.git /tmp/aws-core
mkdir -p /opt/identity-app
cp -r /tmp/aws-core/backend/* /opt/identity-app/
rm -rf /tmp/aws-core
cd /opt/identity-app
```

9. Click **Create launch template**

## ✅ Done When
- Launch template created and visible
- AMI = Amazon Linux 2023
- Instance type = t2.micro or t3.micro
- Security group = ec2-app-sg
- IAM profile = ec2-identity-app-role
- User data script included
