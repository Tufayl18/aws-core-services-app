# Step 27 — Create Auto Scaling Group

## Goal
Automatically launch and manage EC2 instances across both private app subnets. The ASG registers instances with the Target Group.

---

## AWS Console Steps

1. Go to **EC2** → **Auto Scaling Groups** → **Create Auto Scaling group**

### Step 1 — Choose launch template
- **Name:** `identity-app-asg`
- **Launch template:** `identity-app-launch-template` → Latest version
- Click **Next**

### Step 2 — Choose instance launch options
- **VPC:** `identity-app-vpc`
- **Availability Zones and subnets:** Select:
  - `private-app-subnet-a` (ap-southeast-2a)
  - `private-app-subnet-b` (ap-southeast-2b)
- Click **Next**

### Step 3 — Configure advanced options
- **Load balancing:** Attach to an existing load balancer
- **Choose from your load balancer target groups:** `identity-app-tg`
- **Health checks:**
  - Turn on **ELB health checks** ✅
  - Health check grace period: `300` seconds *(gives new instances enough time to run `dnf install` + `npm install` + start `systemd` before ELB checks them)*
- Click **Next**

### Step 4 — Configure group size and scaling
- **Desired capacity:** `2`
- **Minimum capacity:** `1`
- **Maximum capacity:** `4`
- **Scaling policies:** None for now (add CPU tracking later)
- Click **Next**

### Step 5 — Add notifications (optional)
- Skip for now → **Next**

### Step 6 — Add tags
- Add tag: Key=`Name`, Value=`identity-app-ec2`
  (This names instances launched by the ASG)
- Click **Next** → **Create Auto Scaling group**

---

## After Creation

- Wait 2-3 minutes for instances to launch and finish running the Launch Template User Data script
- Go to **EC2** → **Instances** — you should see 2 instances named `identity-app-ec2` with **no public IP addresses**
- Go to **Target Group (`identity-app-tg`)** → **Targets** tab — once User Data completes and `/health` responds `200 OK`, both instances automatically turn **Healthy** ✅

> [!TIP]
> **Troubleshooting Note:** If you launch ASG *before* your backend `backend.zip` is ready in S3, temporarily leave **ELB health checks** unchecked (EC2 health checks only) until your app is running — otherwise ASG will keep terminating and replacing instances that fail `/health`.

---

## ✅ Done When
- ASG created and active
- 2 EC2 instances launched in private subnets
- Instances registered in Target Group and showing **Healthy**
- Instances have NO public IP addresses ✅
