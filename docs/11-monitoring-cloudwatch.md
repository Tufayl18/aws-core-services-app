# Step 37-40 — Monitoring & Security Validation

## Step 37 — CloudWatch Log Group

1. Go to **CloudWatch** → **Log groups** → **Create log group**
2. Name: `/identity-app/backend`
3. Retention: 7 days (cost saving)

The backend app logs to this group via the CloudWatch SDK.

---

## Step 38 — Enable CloudTrail

1. Go to **CloudTrail** → **Trails** → **Create trail**
2. **Trail name:** `identity-app-trail`
3. **Storage location:** Create new S3 bucket
4. **CloudWatch Logs:** Enable → create new log group `/cloudtrail/identity-app`
5. **Management events:** Read + Write
6. Click **Create trail**

> CloudTrail records every AWS API call — who changed what and when.

---

## Step 39 — Security Validation Checklist

Run through these checks:

- [ ] EC2 instances have NO public IP
- [ ] RDS has public accessibility = No
- [ ] S3 bucket has Block Public Access = all enabled
- [ ] Try accessing RDS from your laptop → should time out ✅
- [ ] Try accessing EC2 IP directly → should not be reachable ✅
- [ ] ALB DNS → should work ✅
- [ ] Security Groups: EC2 only accepts from ALB SG, not 0.0.0.0/0
- [ ] IAM role uses least privilege (specific bucket path, specific secret)

---

## Step 40 — Project Complete!

Document everything for GitHub and LinkedIn.

### GitHub README should include:
- Architecture diagram (use the ASCII or Mermaid diagram from memory.md)
- Tech stack table
- Upload flow explanation
- Screenshots of:
  - AWS Console showing VPC, subnets
  - ALB and Target Group
  - RDS configuration
  - S3 bucket settings
  - Identity form UI
  - Submitted record with image displayed
- Link to live demo (if deployed on Vercel)

### LinkedIn Post ideas:
- "Built a production-style file upload app on AWS from scratch"
- Architecture decisions: why pre-signed URLs, why private subnets, why SSM over SSH
- Cost optimization: 1 NAT Gateway, Single-AZ RDS, free tier EC2
- Lessons learned
