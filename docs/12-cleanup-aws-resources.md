# Step 41 — Sequential AWS Cleanup & Teardown Guide (Save Credits)

## Goal
Safely stop and delete every AWS resource created for the **AWS Secure Identity File Upload** project in the **correct dependency order**, prioritizing **hourly-billed services first** so you stop burning AWS credits immediately and avoid dependency errors during teardown.

> [!IMPORTANT]
> **Check your AWS Region first!**  
> All project resources were created in **`ap-southeast-2` (Asia Pacific — Sydney)**.  
> Verify the top-right region selector in the AWS Console is set to **`ap-southeast-2`** before deleting anything.

---

## 💡 Why "Delete" Instead of Just "Stop"?

| Resource | Can you just "Stop" it? | What happens to billing if you only stop vs. delete? |
|---|---|---|
| **Auto Scaling Group / EC2** | Sort of (scale to `0`) | Setting ASG Desired/Min to `0` terminates EC2s ($0 compute), **but** attached EBS/networking stays around until deleted. |
| **NAT Gateway** | ❌ No stop option | Bills **~$0.045/hr (~$32+/month)** 24/7 even with zero traffic until **deleted**. |
| **Elastic IP (EIP)** | ❌ No stop option | Free while attached to a running NAT GW, **but bills ~$0.005/hr (~$3.60/month)** the moment it becomes unattached—until **released**. |
| **Application Load Balancer** | ❌ No stop option | Bills **~$0.0225/hr (~$16+/month)** + LCU until **deleted**. |
| **RDS PostgreSQL** | ⚠️ Temporary only | Stopping pauses compute for **7 days max** (AWS auto-restarts it after 7 days!), and you still pay for 20 GB storage + backups until **deleted**. |
| **Secrets Manager** | ❌ No stop option | Bills **$0.40/month per secret** until **deleted**. |
| **S3 / CloudWatch Logs** | ❌ No stop option | Bills per GB stored until **emptied/deleted**. |
| **VPC / Subnets / IGW / SG / IAM** | Free | Free to keep, but deleting them leaves your account spotless. |

---

## 🧹 Sequential Cleanup Order (Follow Step-by-Step)

Follow this exact sequence so higher-level services release their Elastic Network Interfaces (ENIs) before you remove subnets, security groups, and the VPC.

---

### Step 1 — Delete the Auto Scaling Group (Stops EC2 Billing First)
> If you terminate EC2 instances manually first, the ASG will automatically launch replacements. Always delete the ASG first.

1. Go to **EC2** → **Auto Scaling Groups**.
2. Select **`identity-app-asg`**.
3. Click **Delete** → type `delete` → confirm **Delete**.
4. Go to **EC2** → **Instances** and verify both **`identity-app-ec2`** instances (and any leftover temporary instances like `temp-db-init`) transition to **`Shutting down`** → **`Terminated`**.

---

### Step 2 — Delete the Application Load Balancer & Target Group (Stops ALB Billing)
1. Go to **EC2** → **Load Balancers**.
2. Select **`identity-app-alb`** (`identity-app-alb-1297776139.ap-southeast-2.elb.amazonaws.com`).
3. Click **Actions** → **Delete load balancer** → type `confirm` → **Delete**.
4. Wait ~1 minute, then go to **EC2** → **Target Groups**.
5. Select **`identity-app-tg`** → **Actions** → **Delete** → **Yes, delete**.

---

### Step 3 — Delete the EC2 Launch Template
1. Go to **EC2** → **Launch Templates**.
2. Select **`identity-app-launch-template`**.
3. Click **Actions** → **Delete template** → type `Delete` → **Delete**.

---

### Step 4 — Delete the NAT Gateway & Release the Elastic IP (Biggest Cost Saver!)
> [!CAUTION]
> **Do not skip releasing the Elastic IP!** Once the NAT Gateway is deleted, its Elastic IP becomes unassociated and AWS charges for unattached Elastic IPs.

1. Go to **VPC** → **NAT Gateways**.
2. Select **`nat-gateway-a`**.
3. Click **Actions** → **Delete NAT gateway** → type `delete` → **Delete**.
4. Wait 1–2 minutes until the NAT Gateway state changes from `Deleting` to **`Deleted`**.
5. Go to **VPC** → **Elastic IPs**.
6. Select the Elastic IP that was attached to `nat-gateway-a`.
7. Click **Actions** → **Release Elastic IP addresses** → **Release**.

---

### Step 5 — Delete RDS PostgreSQL & DB Subnet Group
> Deletion protection was enabled in `docs/05-rds-setup.md`, so you must turn it off before deleting.

1. Go to **RDS** → **Databases**.
2. Select **`identity-app-db`** (`identity-app-db.c5mm220mm6zk.ap-southeast-2.rds.amazonaws.com`) → click **Modify**.
3. Scroll to the bottom → **Deletion protection** → uncheck **Enable deletion protection**.
4. Click **Continue** → select **Apply immediately** → click **Modify DB instance**.
5. Once status returns to `Available`, select **`identity-app-db`** → **Actions** → **Delete**.
6. In the confirmation dialog:
   - **Uncheck** *"Create final snapshot?"* (unless you want to pay S3 storage for a backup; note your SQL schema is already saved locally in `sql/schema.sql`).
   - **Uncheck** *"Retain automated backups"*.
   - Check the acknowledgement box and type `delete me` → click **Delete**.
7. **Wait 5–10 minutes** for `identity-app-db` to finish deleting completely before moving to Step 9 (RDS must release its private subnet ENIs before VPC/subnets/security groups can be deleted).
8. Go to **RDS** → **Subnet groups** → select **`identity-app-db-subnet-group`** → **Delete**.
9. Go to **RDS** → **Snapshots** and verify no manual/retained snapshots remain.

---

### Step 6 — Delete the Secrets Manager Secret
1. Go to **Secrets Manager** → **Secrets**.
2. Select **`identity-app-db-secret`** (`arn:aws:secretsmanager:ap-southeast-2:<YOUR-ACCOUNT-ID>:secret:identity-app-db-secret-*`).
3. Click **Actions** → **Delete secret**.
4. Set the minimum waiting period (**7 days**) → click **Schedule deletion**.
   *(Billing stops once scheduled for deletion; no further manual action needed.)*

---

### Step 7 — Empty and Delete the S3 Bucket
> S3 buckets cannot be deleted until they are completely empty (including uploaded images and `uploads/backend.zip`).

1. Go to **S3** → **Buckets**.
2. Select **`identity-app-uploads-td`** (do not open it, just select the radio button) → click **Empty**.
3. Type `permanently delete` → click **Empty** → click **Exit**.
4. Back in **Buckets**, select **`identity-app-uploads-td`** → click **Delete**.
5. Enter `identity-app-uploads-td` → click **Delete bucket**.

---

### Step 8 — Delete Monitoring & Audit Logs (If Created)
> In `memory.md`, CloudWatch Log Groups and CloudTrail were marked optional/pending. Check if any exist anyway:

1. **CloudTrail** → **Trails**: if **`identity-app-trail`** exists, select it and click **Delete** (and empty/delete its associated CloudTrail S3 bucket).
2. **CloudWatch** → **Log groups**: delete **`/identity-app/backend`**, **`/cloudtrail/identity-app`**, or any `/aws/rds/instance/identity-app-db/...` log groups if present.

---

### Step 9 — Delete VPC Networking (Endpoints, Security Groups, Subnets, Route Tables, IGW, VPC)
> Make sure **EC2 instances**, **ALB**, **NAT Gateway**, and **RDS** are completely deleted first so no ENIs remain attached.

1. **Delete S3 Gateway Endpoint:**
   - Go to **VPC** → **Endpoints** → select **`s3-gateway-endpoint`** → **Actions** → **Delete VPC endpoints** → type `delete`.

2. **Delete Custom Security Groups (in reverse dependency order):**
   - Go to **VPC** (or **EC2**) → **Security Groups**.
   - Delete in this exact order (because `rds-identity-app-sg` references `ec2-app-sg`, and `ec2-app-sg` references `alb-sg`):
     1. **`rds-identity-app-sg`** (`sg-05e12f70fd150cda0`) → **Actions** → **Delete security groups**
     2. **`ec2-app-sg`** → **Actions** → **Delete security groups**
     3. **`alb-sg`** → **Actions** → **Delete security groups**
   - *(Leave the VPC's `default` security group untouched—AWS deletes it automatically with the VPC.)*

3. **Delete the 6 Subnets:**
   - Go to **VPC** → **Subnets**.
   - Select all 6 project subnets:
     - `public-subnet-a`
     - `public-subnet-b`
     - `private-app-subnet-a`
     - `private-app-subnet-b`
     - `private-db-subnet-a`
     - `private-db-subnet-b`
   - Click **Actions** → **Delete subnet** → type `delete` → **Delete**.

4. **Delete Custom Route Tables:**
   - Go to **VPC** → **Route Tables**.
   - Select and delete the 4 custom route tables:
     - `public-route-table`
     - `private-app-route-table-a`
     - `private-app-route-table-b`
     - `private-db-route-table`
   - *(Leave the `Main` default route table—AWS deletes it automatically with the VPC.)*

5. **Detach and Delete the Internet Gateway:**
   - Go to **VPC** → **Internet Gateways**.
   - Select **`identity-app-igw`** → **Actions** → **Detach from VPC** → **Detach internet gateway**.
   - With `identity-app-igw` still selected → **Actions** → **Delete internet gateway** → type `delete`.

6. **Delete the VPC:**
   - Go to **VPC** → **Your VPCs**.
   - Select **`identity-app-vpc`** (`vpc-0d0e7a51108bbcb0d`) → **Actions** → **Delete VPC** → type `delete` → **Delete**.

---

### Step 10 — Delete the IAM Role
> IAM roles are free, but removing unused roles keeps your AWS account clean and secure.

1. Go to **IAM** → **Roles**.
2. Search for **`ec2-identity-app-role`**.
3. Select it → click **Delete** → type `ec2-identity-app-role` → **Delete**.
   *(Deleting the role via Console automatically removes the 3 inline policies `s3-identity-upload-access`, `secrets-manager-db-access`, `cloudwatch-logs-access`, detaches `AmazonSSMManagedInstanceCore`, and deletes the instance profile.)*

---

## ✅ Final Verification Checklist (`ap-southeast-2` Sydney)

Verify every counter below is **`0`** (or deleted):

- [ ] **EC2 → Auto Scaling Groups:** `0` (`identity-app-asg` deleted)
- [ ] **EC2 → Instances:** `0` running (`Terminated` instances disappear automatically after ~1 hour)
- [ ] **EC2 → Load Balancers & Target Groups:** `0` (`identity-app-alb` and `identity-app-tg` deleted)
- [ ] **EC2 → Launch Templates:** `0` (`identity-app-launch-template` deleted)
- [ ] **VPC → NAT Gateways:** `0` (`nat-gateway-a` deleted)
- [ ] **VPC → Elastic IPs:** `0` (released!)
- [ ] **RDS → Databases & Snapshots:** `0` (`identity-app-db` and `identity-app-db-subnet-group` deleted)
- [ ] **Secrets Manager:** `identity-app-db-secret` scheduled for deletion
- [ ] **S3 → Buckets:** `identity-app-uploads-td` emptied & deleted
- [ ] **CloudWatch Logs / CloudTrail:** no project log groups or trails left
- [ ] **VPC → Your VPCs:** only the AWS default VPC remains (`identity-app-vpc` deleted)
- [ ] **IAM → Roles:** `ec2-identity-app-role` deleted
- [ ] **Billing & Cost Management → Bills:** check in **24–48 hours** to confirm daily charges have dropped to **$0.00/day**

---

## 🖥️ Optional: Local Workspace Cleanup
- If the Next.js frontend dev server is still running locally, stop it with `Ctrl + C`.
- Your local code (`backend/`, `frontend/`, `sql/`, `docs/`, `memory.md`) remains intact for your GitHub/LinkedIn portfolio—no AWS resources are required to keep the repository!
