# Step 1 — Create the VPC

## Goal
Create the private network that all AWS resources will live in.

## AWS Console Steps

1. Go to **VPC** → **Your VPCs** → **Create VPC**
2. Fill in:
   - **Resources to create:** VPC only
   - **Name tag:** `identity-app-vpc`
   - **IPv4 CIDR block:** `10.0.0.0/16`
   - **Tenancy:** Default
3. Click **Create VPC**

## ✅ Done When
- VPC shows as `Available`
- Note down the **VPC ID** → update `memory.md`

---

# Step 2 — Create 6 Subnets

## Goal
Create public subnets (for ALB + NAT) and private subnets (for EC2 and RDS).

## AWS Console Steps

Go to **VPC** → **Subnets** → **Create subnet**  
Select your VPC `identity-app-vpc` and add all 6 subnets in one go:

| Name | AZ | CIDR |
|---|---|---|
| `public-subnet-a` | ap-southeast-2a | `10.0.1.0/24` |
| `public-subnet-b` | ap-southeast-2b | `10.0.2.0/24` |
| `private-app-subnet-a` | ap-southeast-2a | `10.0.11.0/24` |
| `private-app-subnet-b` | ap-southeast-2b | `10.0.12.0/24` |
| `private-db-subnet-a` | ap-southeast-2a | `10.0.21.0/24` |
| `private-db-subnet-b` | ap-southeast-2b | `10.0.22.0/24` |

> **Important:** Do NOT enable "Auto-assign public IPv4 address" on private subnets.  
> Enable it on the two public subnets (for the ALB to work).

## ✅ Done When
- All 6 subnets show as `Available`
- Note all subnet IDs → update `memory.md`

---

# Step 3 — Create & Attach Internet Gateway

## Goal
Give the VPC a path to the internet (used by the ALB and NAT Gateway).

## AWS Console Steps

1. Go to **VPC** → **Internet Gateways** → **Create internet gateway**
2. Name: `identity-app-igw`
3. Click **Create**
4. Select the new IGW → **Actions** → **Attach to VPC**
5. Select `identity-app-vpc` → **Attach**

## ✅ Done When
- IGW state shows `Attached`
- Note IGW ID → update `memory.md`

---

# Step 4 — Create Public Route Table

## Goal
Route public subnet traffic to the internet via the IGW.

## AWS Console Steps

1. Go to **VPC** → **Route Tables** → **Create route table**
2. Name: `public-route-table`
3. VPC: `identity-app-vpc`
4. Click **Create**
5. Select `public-route-table` → **Routes** tab → **Edit routes**
6. Add route:
   - Destination: `0.0.0.0/0`
   - Target: Internet Gateway → `identity-app-igw`
7. **Subnet Associations** tab → **Edit subnet associations**
8. Select both: `public-subnet-a` and `public-subnet-b`

## ✅ Done When
- Public route table has `0.0.0.0/0 → igw-xxx`
- Both public subnets are associated

---

# Step 5 — Create NAT Gateway

## Goal
Allow private EC2 instances to reach the internet for outbound calls (package installs, AWS API calls via HTTPS).

## AWS Console Steps

1. Go to **VPC** → **NAT Gateways** → **Create NAT Gateway**
2. Fill in:
   - **Name:** `nat-gateway-a`
   - **Subnet:** `public-subnet-a` ← must be in a PUBLIC subnet
   - **Connectivity type:** Public
   - **Elastic IP:** Click **Allocate Elastic IP**
3. Click **Create NAT Gateway**

> Wait 2-3 minutes for state to become `Available`.

## ✅ Done When
- NAT Gateway state = `Available`
- Note NAT Gateway ID and Elastic IP → update `memory.md`

---

# Step 6 & 7 — Create Private App Route Tables

## Goal
Route private EC2 outbound traffic through the NAT Gateway.

## AWS Console Steps

**Route Table A (for Private App Subnet A):**
1. Create route table, name: `private-app-route-table-a`, VPC: `identity-app-vpc`
2. Add route: `0.0.0.0/0` → NAT Gateway → `nat-gateway-a`
3. Associate: `private-app-subnet-a`

**Route Table B (for Private App Subnet B):**
1. Create route table, name: `private-app-route-table-b`, VPC: `identity-app-vpc`
2. Add route: `0.0.0.0/0` → NAT Gateway → `nat-gateway-a` ← same NAT (cost saving)
3. Associate: `private-app-subnet-b`

## ✅ Done When
- Both private app route tables have NAT Gateway route
- Each is associated with its respective subnet

---

# Step 8 — Create DB Route Table

## Goal
Isolate RDS — it only needs VPC-local traffic, no internet access.

## AWS Console Steps

1. Create route table, name: `private-db-route-table`, VPC: `identity-app-vpc`
2. Do NOT add any default route (only the local VPC route `10.0.0.0/16` exists)
3. Associate both: `private-db-subnet-a` and `private-db-subnet-b`

## ✅ Done When
- DB route table has only the VPC local route
- Both DB subnets are associated

---

# Step 9 — Create S3 Gateway VPC Endpoint

## Goal
Let EC2 instances talk to S3 privately (no NAT Gateway needed for S3 traffic — saves money).

## AWS Console Steps

1. Go to **VPC** → **Endpoints** → **Create endpoint**
2. Fill in:
   - **Name:** `s3-gateway-endpoint`
   - **Service category:** AWS services
   - **Search:** type `s3` → select `com.amazonaws.ap-southeast-2.s3` (Type: Gateway)
   - **VPC:** `identity-app-vpc`
   - **Route tables:** select `private-app-route-table-a` AND `private-app-route-table-b`
   - **Policy:** Full access (default)
3. Click **Create endpoint**

## ✅ Done When
- Endpoint state = `Available`
- Check both app route tables — a new S3 prefix list route should appear automatically

---

## 🗺️ Final VPC Resource Map

![AWS VPC Resource Map](assets/vpc-resource-map.png)
