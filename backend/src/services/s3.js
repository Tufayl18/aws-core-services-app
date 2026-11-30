const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const region = process.env.AWS_REGION || 'ap-southeast-2';

function getBucketName() {
  const bucketName = process.env.S3_BUCKET_NAME;
  if (!bucketName) {
    throw new Error('Environment variable S3_BUCKET_NAME is required but was not provided.');
  }
  return bucketName;
}

// S3 client using instance IAM role credentials
const s3Client = new S3Client({ region });

/**
 * Generates a pre-signed S3 PUT URL for direct browser-to-S3 upload.
 * Expiration: 15 minutes (900 seconds)
 */
async function generateUploadUrl(originalFileName, contentType) {
  const bucketName = getBucketName();
  const extension = path.extname(originalFileName || '').toLowerCase() || '.jpg';
  // Always store inside 'uploads/' prefix to comply with IAM policy restrictions
  const imageKey = `uploads/${uuidv4()}${extension}`;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: imageKey,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });

  return { uploadUrl, imageKey };
}

/**
 * Verifies that an object exists in S3 before recording it in RDS.
 * Note: S3 HeadObject API authorizes against s3:GetObject in IAM.
 */
async function checkObjectExists(imageKey) {
  const bucketName = getBucketName();
  try {
    const command = new HeadObjectCommand({
      Bucket: bucketName,
      Key: imageKey,
    });
    await s3Client.send(command);
    return true;
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw error;
  }
}

/**
 * Generates a pre-signed S3 GET URL so private images can be viewed safely.
 * Expiration: 1 hour (3600 seconds)
 */
async function generateDownloadUrl(imageKey) {
  const bucketName = getBucketName();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: imageKey,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

/**
 * Deletes an object from S3.
 */
async function deleteObject(imageKey) {
  const bucketName = getBucketName();
  const command = new DeleteObjectCommand({
    Bucket: bucketName,
    Key: imageKey,
  });

  return s3Client.send(command);
}

module.exports = {
  generateUploadUrl,
  checkObjectExists,
  generateDownloadUrl,
  deleteObject,
};
