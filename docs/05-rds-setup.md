# Step 17-20 — Create RDS PostgreSQL & Initialize Schema

## Goal
Create a managed PostgreSQL database inside private DB subnets in `identity-app-vpc`, store credentials in Secrets Manager, and initialize the `identitydb` database + `identities` table **before** launching the Auto Scaling Group.

---

## Step 17 — Create DB Subnet Group

1. Go to **RDS** → **Subnet groups** → **Create DB subnet group**
2. Fill in:
   - **Name:** `identity-app-db-subnet-group`
   - **Description:** `Private DB subnets for identity app`
   - **VPC:** `identity-app-vpc`
3. **Add subnets:**
   - AZ `ap-southeast-2a` → select `private-db-subnet-a`
   - AZ `ap-southeast-2b` → select `private-db-subnet-b`
4. Click **Create**

---

## Step 18 — Create RDS Instance

1. Go to **RDS** → **Databases** → **Create database**
2. Settings:
   - **Creation method:** Standard create (Full configuration)
   - **Engine:** PostgreSQL
   - **Engine version:** Latest PostgreSQL 15.x or 16.x
   - **Template:** Free tier (if available) or Dev/Test
   - **DB instance identifier:** `identity-app-db`
   - **Master username:** `appuser`
   - **Master password:** Generate a strong password, SAVE IT NOW
   - **DB instance class:** `db.t3.micro` (free tier eligible)
   - **Storage:** 20 GB gp2, disable autoscaling
   - **Multi-AZ:** No (Single-AZ, cost saving)
3. **Connectivity:**
   - **VPC:** `identity-app-vpc`
   - **DB subnet group:** `identity-app-db-subnet-group`
   - **Public access:** No ← very important
   - **VPC security group:** Remove `default` → add `rds-identity-app-sg`
   - **Availability zone:** No preference (or `ap-southeast-2a`/`2b`)
   - **Port:** `5432`
4. **Additional configuration:**
   - **Initial database name:** `identitydb` *(if omitted or unavailable, we create it manually in Step 20b)*
   - **Enable automated backups:** Yes, 7 days
   - **Encryption:** Enable
   - **Deletion protection:** Enable (disable when tearing down)
5. Click **Create database** (takes ~5 minutes)

---

## Step 19 — Store Credentials in Secrets Manager

1. Go to **Secrets Manager** → **Store a new secret**
2. **Secret type:** Other type of secret (or Credentials for Amazon RDS database)
   - Store key/value pairs: `username` (`appuser`) and `password` (master password from Step 18)
3. Click **Next**
4. **Secret name:** `identity-app-db-secret`
5. **Description:** `RDS credentials for identity app`
6. Click through defaults → **Store**
7. Note the exact **Secret ARN** → update `memory.md` and the IAM policy in Step 13c

---

## Step 20 — Note RDS Endpoint

1. Open `identity-app-db` in RDS → **Connectivity & security** tab
2. Copy the **Endpoint** URL
3. Update `memory.md`:
```
RDS Endpoint: identity-app-db.xxxxxxxxxx.ap-southeast-2.rds.amazonaws.com
```

---

## Step 20b — Initialize Database & Table Before Starting ASG

Because RDS has **Public access = No** inside private DB subnets, your local laptop cannot connect to PostgreSQL directly. To ensure the `identitydb` database and `identities` table exist **before** your automated ASG instances boot up, initialize the schema using a temporary private EC2 instance:

### 1. Launch 1 Temporary Private EC2 Instance
1. Go to **EC2 → Instances → Launch instances**.
2. Settings:
   - **Name:** `temp-db-init`
   - **AMI:** Amazon Linux 2023
   - **Instance type:** `t3.micro`
   - **Key pair:** Proceed without a key pair (we use SSM)
   - **Network settings:**
     - **VPC:** `identity-app-vpc`
     - **Subnet:** `private-app-subnet-a` (or `b`)
     - **Auto-assign public IP:** Disable
     - **Security group:** `ec2-app-sg` (ensure Outbound allows `All traffic` `0.0.0.0/0` so SSM + RDS work)
   - **Advanced details → IAM instance profile:** `ec2-identity-app-role`
3. Click **Launch instance** and wait ~1–2 minutes.

### 2. Connect via SSM & Run Schema
1. Select `temp-db-init` → **Connect → Session Manager → Connect**.
2. Install PostgreSQL client and connect to RDS:

```bash
sudo dnf install -y postgresql15
psql -h YOUR-RDS-ENDPOINT.ap-southeast-2.rds.amazonaws.com -U appuser -d postgres
```
*(Enter your master password when prompted).*

3. Inside `psql`, create the database (if not already created) and run `sql/schema.sql`:

```sql
CREATE DATABASE identitydb;
\c identitydb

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

\dt
\q
```

### 3. Clean Up Temporary Instance
- Go to **EC2 → Instances**, select `temp-db-init`, and click **Instance state → Terminate instance**.
- Your database and table now persist permanently in RDS, ready for every ASG EC2 instance that boots later!

---

## ✅ Done When
- RDS status = `Available` inside `identity-app-vpc` (`identity-app-db-subnet-group`)
- Public access = `No` and SG = `rds-identity-app-sg`
- Credentials stored in Secrets Manager & IAM policy updated with exact Secret ARN
- `identitydb` database and `identities` table verified via `\dt`
- Temporary DB-init EC2 terminated
