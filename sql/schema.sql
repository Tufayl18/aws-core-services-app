-- ============================================================
-- AWS Secure Identity Upload — Database Schema
-- Run this on RDS PostgreSQL after connecting via EC2 SSM
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Identity records table
CREATE TABLE IF NOT EXISTS identities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(100) NOT NULL,
    address     TEXT NOT NULL,
    age         INT NOT NULL CHECK (age > 0 AND age < 150),
    image_key   TEXT NOT NULL,       -- S3 object key e.g. uploads/<uuid>.jpg
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Index for listing by newest first
CREATE INDEX idx_identities_created_at ON identities (created_at DESC);
