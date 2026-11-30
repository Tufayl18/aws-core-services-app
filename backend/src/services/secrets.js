const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const region = process.env.AWS_REGION || 'ap-southeast-2';

// Initialize Secrets Manager client.
// AWS SDK v3 automatically fetches temporary IAM credentials from the EC2 instance profile.
const client = new SecretsManagerClient({ region });

let cachedCredentials = null;

/**
 * Retrieves database credentials from AWS Secrets Manager (or local environment fallback).
 * Caches in memory to avoid repetitive AWS API calls.
 */
async function getDbCredentials() {
  // Return cached credentials if already fetched
  if (cachedCredentials) {
    return cachedCredentials;
  }

  // Local development fallback: if DB_USER & DB_PASSWORD are set in .env
  if (process.env.DB_USER && process.env.DB_PASSWORD) {
    console.log('Using database credentials from environment variables (local mode).');
    cachedCredentials = {
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
    return cachedCredentials;
  }

  const secretName = process.env.DB_SECRET_NAME;
  if (!secretName) {
    throw new Error('Environment variable DB_SECRET_NAME is required but was not provided.');
  }

  try {
    console.log(`Fetching DB credentials from AWS Secrets Manager (${secretName})...`);
    const command = new GetSecretValueCommand({ SecretId: secretName });
    const response = await client.send(command);

    if (!response.SecretString) {
      throw new Error('SecretString is empty in Secrets Manager response');
    }

    const secret = JSON.parse(response.SecretString);

    cachedCredentials = {
      username: secret.username,
      password: secret.password,
    };

    console.log('Successfully fetched and cached DB credentials from Secrets Manager.');
    return cachedCredentials;
  } catch (error) {
    console.error('Failed to retrieve DB credentials from Secrets Manager:', error.message);
    throw error;
  }
}

module.exports = { getDbCredentials };
