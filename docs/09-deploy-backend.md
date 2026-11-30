# Step 28-32 — Deploy the Backend

## Goal
Deploy the Node.js Express backend onto the EC2 instances. If you already added the automated User Data script in `docs/06-ec2-launch-template.md`, instances will configure themselves on boot — use this doc to verify logs via SSM Session Manager (no SSH, no public IP needed) or deploy manually.

---

## Step 28 — Backend is in /backend folder

The Node.js app is in `AWS-Core/backend/` in this repository. See the backend source files there.

---

## Step 29 — Connect to EC2 via SSM Session Manager

1. Go to **EC2** → **Instances**
2. Select one of your running `identity-app-ec2` instances
3. Click **Connect** → **Session Manager** tab → **Connect**
4. A browser terminal opens — you're inside the private EC2 instance

> No SSH, no key pair, no public IP needed. IAM role handles authentication.

---

## Step 30 — Deploy the Backend on EC2

Because our EC2 instances have no public IPs and no SSH keys, we use our **private S3 bucket and IAM instance profile** to transfer code securely:

### 1. On your Local Machine (Mac)
Zip the backend code:
```bash
cd AWS-Core/backend
zip -r ../backend.zip src package.json .env.example
```

### 2. In AWS Console (S3)
1. Go to **S3** → **`identity-app-uploads-td`** → **`uploads/`** folder.
2. Click **Upload** → upload `backend.zip`.

> [!NOTE]
> Uploading inside `uploads/` ensures that the EC2 IAM policy (`arn:aws:s3:::identity-app-uploads-td/uploads/*`) has full permission to download it without extra configuration!
> *(Note: `git clone` from GitHub also works because outbound HTTPS 443 is permitted via NAT Gateway, but the S3 method requires no external git credentials).*

---

### 3. In the EC2 SSM Session Manager Terminal
Run the following commands as root:

```bash
# Switch to root
sudo su -

# Go to app directory
cd /opt/identity-app

# Copy the zip from S3 and extract
aws s3 cp s3://identity-app-uploads-td/uploads/backend.zip .
unzip backend.zip
rm -f backend.zip

# --- OR Alternative: Clone directly from GitHub (if S3 backend.zip is not used) ---
# dnf install -y git
# git clone --depth 1 https://github.com/<your-username>/<your-repo>.git /tmp/aws-core
# cp -r /tmp/aws-core/backend/* /opt/identity-app/
# rm -rf /tmp/aws-core

# Install dependencies
npm install

# Create production .env file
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

# Create a systemd service file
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

# Enable and start the service
systemctl daemon-reload
systemctl enable identity-app
systemctl start identity-app

# Check status
systemctl status identity-app

# View logs
journalctl -u identity-app -f
```

---

## Step 31 — Verify / Run SQL Schema on RDS

If you already initialized the DB in `docs/05-rds-setup.md` Step 20b, you can skip creating the table and just verify rows with `SELECT * FROM identities;`. Otherwise, in the SSM terminal:

```bash
# Install PostgreSQL client (Amazon Linux 2023)
sudo dnf install -y postgresql15

# Connect to RDS default database first if identitydb doesn't exist yet
psql -h identity-app-db.c5mm220mm6zk.ap-southeast-2.rds.amazonaws.com -U appuser -d postgres

# Create database & connect into it
CREATE DATABASE identitydb;
\c identitydb

# Run schema:
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS identities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(100) NOT NULL,
    address     TEXT NOT NULL,
    age         INT NOT NULL CHECK (age > 0 AND age < 150),
    image_key   TEXT NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_identities_created_at ON identities (created_at DESC);

# Confirm
\dt
\q
```

---

## Step 32 — Test via ALB DNS

1. Open your browser → paste the ALB DNS name from `memory.md`:
   `http://identity-app-alb-1297776139.ap-southeast-2.elb.amazonaws.com/health`
2. Should return: `{"status":"ok",...}`
3. Go to **Target Group (`identity-app-tg`)** → **Targets** — both instances should show as **Healthy** ✅

## ✅ Done When
- `/health` returns `{"status":"ok"}` via ALB DNS
- Target Group shows instances as Healthy
- systemd service running and auto-restarts on crash
- RDS schema created (identities table exists)
