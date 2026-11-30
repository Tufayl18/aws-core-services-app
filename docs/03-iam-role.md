# Step 13-14 — Create EC2 IAM Role

## Goal
Give EC2 instances permission to call S3, Secrets Manager, SSM, and CloudWatch — without any hardcoded credentials.

---

## Step 13 — Create the IAM Role

### AWS Console Steps

1. Go to **IAM** → **Roles** → **Create role**
2. **Trusted entity type:** AWS service
3. **Use case:** EC2 → Click **Next**
4. **Add permissions — search and attach these policies:**

   **Managed policies (search and tick):**
   - `AmazonSSMManagedInstanceCore` ← enables SSM Session Manager access

   We'll add custom inline policies in the next step.

5. **Role name:** `ec2-identity-app-role`
6. **Description:** `Role for EC2 instances in the identity upload app`
7. Click **Create role**

---

## Step 13b — Add Inline Policy for S3

1. Open `ec2-identity-app-role` → **Add permissions** → **Create inline policy**
2. Switch to **JSON** tab and paste:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3BucketAccess",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::identity-app-uploads-td/uploads/*"
    }
  ]
}
```

> Replace `YOUR-BUCKET-NAME` with the actual bucket name after creating S3 in Step 15.

3. Policy name: `s3-identity-upload-access`
4. Click **Create policy**

---

## Step 13c — Add Inline Policy for Secrets Manager

1. **Add permissions** → **Create inline policy** → JSON:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SecretsManagerAccess",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": "arn:aws:secretsmanager:ap-southeast-2:YOUR-ACCOUNT-ID:secret:identity-app-db-secret-*"
    }
  ]
}
```

> Replace `YOUR-ACCOUNT-ID`. The `*` at the end handles the random suffix AWS adds to secret ARNs.

3. Policy name: `secrets-manager-db-access`

---

## Step 13d — Add Inline Policy for CloudWatch Logs

1. **Add permissions** → **Create inline policy** → JSON:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CloudWatchLogs",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "cloudwatch:PutMetricData"
      ],
      "Resource": "*"
    }
  ]
}
```

3. Policy name: `cloudwatch-logs-access`

---

## Step 14 — Create Instance Profile

> AWS automatically creates an Instance Profile with the same name as the role when you create the role via the console. No manual step needed.

You will attach this role in the Launch Template step.

## ✅ Done When
- Role `ec2-identity-app-role` exists
- Has 4 attached policies: `AmazonSSMManagedInstanceCore` + 3 inline policies
- Note Role ARN → update `memory.md`
