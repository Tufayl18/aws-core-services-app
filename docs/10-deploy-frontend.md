# Step 33-36 — Next.js Frontend

## Goal
Build and deploy a Next.js identity form that:
1. Collects name, address, age, and profile image
2. Uploads image directly to S3 via pre-signed URL
3. Saves form data to RDS via the backend API

---

## Step 33 — Create Next.js Project (Local)

```bash
# In your local machine, inside AWS-Core/frontend
cd AWS-Core/frontend

npx create-next-app@latest . \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir=false \
  --import-alias="@/*"
```

---

## Step 34 — Frontend is in /frontend folder

The Next.js app is in `AWS-Core/frontend/` in this repository.  
See the frontend source files there.

---

## Step 35 — Connect to Backend

Set the backend URL in a `.env.local` file in the frontend folder:

```bash
# AWS-Core/frontend/.env.local
NEXT_PUBLIC_API_URL=http://identity-app-alb-1297776139.ap-southeast-2.elb.amazonaws.com
```

---

## Step 36 — Deploy Frontend

### Option A: Vercel (Easiest — recommended for portfolio)
1. Push repo to GitHub
2. Connect to Vercel → import the repo
3. Set Root Directory: `frontend`
4. Set environment variable: `NEXT_PUBLIC_API_URL`
5. Deploy → get a public URL

### Option B: Deploy on EC2 (same EC2 instances)
```bash
# On EC2 via SSM
cd /opt/identity-app
npx next build
npx next start -p 3001  # run on port 3001 alongside backend on 3000
```
> Then add a second listener or path-based routing on the ALB to serve the frontend.

### Option C: Deploy as static export on S3 + CloudFront
```bash
# In next.config.js
output: 'export'

# Build
npm run build
# Upload /out folder to S3, serve via CloudFront
```

## ✅ Done When
- Next.js app running and accessible
- Form submits → image goes to S3
- Record saved in RDS
- GET /api/identities shows submitted records with image URLs
