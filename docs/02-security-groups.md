# Step 10-12 — Create Security Groups

## Overview
Security Groups are virtual firewalls. We need 3: one for ALB, one for EC2, one for RDS.
Each one only allows traffic from the specific source it needs.

---

## Security Group 1 — ALB

### AWS Console Steps
1. Go to **EC2** → **Security Groups** → **Create security group**
2. Fill in:
   - **Name:** `alb-sg`
   - **Description:** `Allow public HTTP and HTTPS to ALB`
   - **VPC:** `identity-app-vpc`
3. **Inbound rules:**
   | Type | Protocol | Port | Source |
   |---|---|---|---|
   | HTTP | TCP | 80 | `0.0.0.0/0` |
   | HTTPS | TCP | 443 | `0.0.0.0/0` |
4. **Outbound rules:** Leave default (all traffic)
5. Click **Create**

---

## Security Group 2 — EC2 Application

### AWS Console Steps
1. Create security group:
   - **Name:** `ec2-app-sg`
   - **Description:** `Allow traffic from ALB only`
   - **VPC:** `identity-app-vpc`
2. **Inbound rules:**
   | Type | Protocol | Port | Source |
   |---|---|---|---|
   | Custom TCP | TCP | 3000 | `alb-sg` ← select the ALB security group |
3. **Outbound rules:** Leave default (`All traffic` to `0.0.0.0/0`)

> [!WARNING]
> **CRITICAL - Do NOT restrict EC2 Outbound rules to ALB:**
> Security Groups are **stateful** — return traffic to the ALB on port 3000 is automatically permitted by the inbound rule.
> However, EC2 **must initiate outbound connections** to:
> - **AWS Systems Manager (SSM)** (Port 443 HTTPS) — required for Session Manager terminal access!
> - **Amazon RDS PostgreSQL** (Port 5432) — required for database queries.
> - **AWS Secrets Manager & S3** (Port 443 HTTPS) — required for credentials and storage.
> - **Internet via NAT Gateway** (Ports 80/443) — required for `dnf` and `npm` package installation.
> 
> Restricting outbound rules to ALB will completely break SSM Session Manager connectivity!

> Selecting `alb-sg` as source means ONLY the ALB can reach port 3000. No public access.

---

## Security Group 3 — RDS Database

### AWS Console Steps
1. Create security group:
   - **Name:** `rds-sg`
   - **Description:** `Allow PostgreSQL from EC2 only`
   - **VPC:** `identity-app-vpc`
2. **Inbound rules:**
   | Type | Protocol | Port | Source |
   |---|---|---|---|
   | PostgreSQL | TCP | 5432 | `ec2-app-sg` ← select the EC2 security group |
3. **Outbound rules:** Leave default

## ✅ Done When
- 3 security groups created with correct rules
- Note all 3 SG IDs → update `memory.md`
