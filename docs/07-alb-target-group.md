# Step 22-26 — Create Target Group & ALB

## Goal
Set up the Application Load Balancer as the public entry point and the Target Group to route traffic to EC2 instances.

---

## Step 22 — Create Target Group

1. Go to **EC2** → **Target Groups** → **Create target group**
2. Fill in:
   - **Target type:** Instances
   - **Name:** `identity-app-tg`
   - **Protocol:** HTTP
   - **Port:** `3000`
   - **VPC:** `identity-app-vpc`
   - **Protocol version:** HTTP1
3. **Health checks:**
   - **Protocol:** HTTP
   - **Path:** `/health`
   - **Healthy threshold:** 2
   - **Unhealthy threshold:** 3
   - **Interval:** 30 seconds
4. Click **Next** → Skip registering targets (ASG will do this) → **Create**

---

## Step 23 — Request ACM Certificate (Optional — skip if no domain)

> If you don't have a domain, skip this step and use the ALB DNS name directly (HTTP only for now).

1. Go to **Certificate Manager** → **Request a certificate**
2. **Request a public certificate**
3. Enter your domain: `yourdomain.com` and `*.yourdomain.com`
4. **Validation method:** DNS validation
5. Follow CNAME validation steps in your DNS provider
6. Certificate status will become `Issued` once validated

---

## Step 24 — Create the ALB

1. Go to **EC2** → **Load Balancers** → **Create load balancer**
2. Choose **Application Load Balancer** → Create
3. Fill in:
   - **Name:** `identity-app-alb`
   - **Scheme:** Internet-facing
   - **IP address type:** IPv4
4. **Network mapping:**
   - **VPC:** `identity-app-vpc`
   - **Mappings:** Select BOTH AZs:
     - `ap-southeast-2a` → `public-subnet-a`
     - `ap-southeast-2b` → `public-subnet-b`
5. **Security groups:** Remove default → Add `alb-sg`

---

## Step 25 — Add HTTP Listener (redirects to HTTPS)

Under **Listeners and routing:**
- **Protocol:** HTTP, **Port:** 80
- **Default action:** Redirect to HTTPS, Port 443, Status 301

> If you have no domain/certificate, change this to: forward to `identity-app-tg` on HTTP:80 for testing.

---

## Step 26 — Add HTTPS Listener (or HTTP forward for now)

**If you have an ACM certificate:**
- Add listener: HTTPS, Port 443
- Default action: Forward to `identity-app-tg`
- SSL certificate: Select your ACM cert

**If no domain (testing only):**
- Just use the HTTP:80 listener → forward to `identity-app-tg`
- You'll see a warning about no HTTPS — that's fine for learning

Click **Create load balancer**

---

## ✅ Done When
- ALB state = `Active`
- Target Group created with `/health` check on port 3000
- ALB spans both public subnets
- Listener forwards to Target Group
- Note ALB DNS name → update `memory.md`
  - Format: `identity-app-alb-xxxxxxxxx.ap-southeast-2.elb.amazonaws.com`
