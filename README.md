# AWS Secure Identity File Upload

A production-style full-stack identity registration application built on **AWS**, featuring a **Next.js** frontend, a **Node.js / Express** backend running on private **EC2** instances behind an **Application Load Balancer** and **Auto Scaling Group**, **Amazon RDS PostgreSQL** in isolated DB subnets, **AWS Secrets Manager** for credential injection, and **Amazon S3** private object storage using direct browser pre-signed URLs.

---

## Architecture Overview

```text
Internet
   │
[Internet Gateway]
   │
┌────────────────────────────────────────────────────────────────┐
│ VPC: identity-app-vpc (10.0.0.0/16) — ap-southeast-2 (Sydney) │
│                                                                │
│  Public Subnet A (10.0.1.0/24, 2a)  ──► ALB Node + NAT Gateway │
│  Public Subnet B (10.0.2.0/24, 2b)  ──► ALB Node               │
│                                                                │
│  Private App Subnet A (10.0.11.0/24, 2a) ──► EC2 #1 (ASG)      │
│  Private App Subnet B (10.0.12.0/24, 2b) ──► EC2 #2 (ASG)      │
│                                                                │
│  Private DB Subnet A (10.0.21.0/24, 2a)  ──► RDS PostgreSQL    │
│  Private DB Subnet B (10.0.22.0/24, 2b)  ──► RDS Subnet Group  │
└────────────────────────────────────────────────────────────────┘
         │                                       │
   [S3 Gateway Endpoint]                 [Secrets Manager]
         │
   [Amazon S3] (Private bucket — pre-signed PUT/GET URLs only)
```

### VPC Resource Map

![AWS VPC Resource Map](docs/assets/vpc-resource-map.png)

---

## Direct-to-S3 Upload Flow

1. User fills out the form (Name, Address, Age, Profile Image) in the Next.js frontend.
2. Browser calls `POST /api/upload-url` → routed through the **ALB** to a private **EC2** instance.
3. Express backend generates a **15-minute pre-signed S3 `PUT` URL** scoped to `uploads/<uuid>` and returns `{ uploadUrl, imageKey }`.
4. Browser uploads the image **directly to Amazon S3** (`PUT uploadUrl`) — bypassing EC2 completely for file bytes.
5. Browser calls `POST /api/identity` with form fields + `imageKey`.
6. Express backend verifies the object exists in S3 (`HeadObject`) and inserts the validated record into **Amazon RDS PostgreSQL** over SSL using parameterized queries.
7. When viewing records (`GET /api/identities` or `GET /api/identity/:id`), the backend generates fresh **pre-signed S3 `GET` URLs** so the S3 bucket stays 100% private.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | Node.js, Express, AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-secrets-manager`), `pg` |
| **Database** | Amazon RDS PostgreSQL (Single-AZ, Private DB Subnets, SSL) |
| **Storage** | Amazon S3 (Block Public Access enabled, pre-signed URLs) |
| **Compute & Scaling** | Amazon EC2 (Amazon Linux 2023, `systemd`), Launch Template, Auto Scaling Group |
| **Networking & Security** | Custom VPC (6 subnets across 2 AZs), ALB, NAT Gateway, S3 Gateway VPC Endpoint, Chained Security Groups, IAM Instance Profile, SSM Session Manager (no SSH) |

---

## Repository Structure

```text
AWS-Core/
├── backend/                 # Node.js / Express REST API
│   ├── src/
│   │   ├── config/db.js     # SSL PostgreSQL pool using Secrets Manager
│   │   ├── middleware/      # Input validation
│   │   ├── routes/          # /health, /api/upload-url, /api/identity, /api/identities
│   │   └── services/        # S3 pre-signed URLs & Secrets Manager client
│   ├── .env.example
│   └── package.json
├── frontend/                # Next.js 14 App Router UI
│   ├── app/                 # Home form & /identities gallery
│   ├── components/          # IdentityForm component
│   ├── lib/api.ts           # Backend & direct-S3 API helpers
│   └── .env.local.example
├── sql/
│   └── schema.sql           # PostgreSQL schema (identities table + index)
└── docs/                    # Step-by-step AWS setup & teardown guides
    ├── assets/
    │   └── vpc-resource-map.png
    ├── 01-vpc-setup.md
    ├── 02-security-groups.md
    ├── 03-iam-role.md
    ├── 04-s3-bucket.md
    ├── 05-rds-setup.md
    ├── 06-ec2-launch-template.md
    ├── 07-alb-target-group.md
    ├── 08-auto-scaling-group.md
    ├── 09-deploy-backend.md
    ├── 10-deploy-frontend.md
    ├── 11-monitoring-cloudwatch.md
    └── 12-cleanup-aws-resources.md
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | ALB target group health check |
| `POST` | `/api/upload-url` | Generate a pre-signed S3 `PUT` URL for direct image upload |
| `POST` | `/api/identity` | Validate payload, verify S3 object, and save record to RDS |
| `GET` | `/api/identities` | List all identity records with fresh pre-signed `GET` image URLs |
| `GET` | `/api/identity/:id` | Fetch a single identity record with a fresh image URL |
| `DELETE` | `/api/identity/:id` | Delete record from RDS and remove its object from S3 |

---

## Local Development

### 1. Backend
```bash
cd backend
cp .env.example .env
# Fill in your AWS_REGION, S3_BUCKET_NAME, DB_HOST, DB_NAME, and DB_USER/DB_PASSWORD (for local DB)
npm install
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.local.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:3000 (or your ALB DNS URL)
npm install
npm run dev
```

---

## Security Highlights

- **Zero public database or compute:** EC2 instances and RDS live in private subnets with no public IPs and no SSH ports open (`AWS SSM Session Manager` is used instead).
- **Chained Security Groups:** `0.0.0.0/0` → `alb-sg` (80/443) → `ec2-app-sg` (3000) → `rds-identity-app-sg` (5432).
- **Zero hardcoded credentials:** EC2 authenticates to S3, Secrets Manager, SSM, and CloudWatch via an IAM Instance Profile (`ec2-identity-app-role`).
- **Private S3 + Private S3 Traffic:** Block All Public Access is enabled on S3, and EC2 reaches S3 via an **S3 Gateway VPC Endpoint** without crossing the NAT Gateway.
- **SQL-Injection Safe:** All PostgreSQL queries use parameterized statements (`$1, $2, ...`) over SSL.

---

## Deployment & Cleanup Guides

Follow the numbered guides in [`docs/`](docs/) to build the infrastructure from scratch (`01` → `11`) and cleanly tear down every resource afterward to avoid ongoing AWS charges ([`12-cleanup-aws-resources.md`](docs/12-cleanup-aws-resources.md)).
