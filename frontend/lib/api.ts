export interface Identity {
  id: string;
  name: string;
  address: string;
  age: number;
  image_key: string;
  created_at: string;
  imageUrl?: string | null;
}

export interface CreateIdentityPayload {
  name: string;
  address: string;
  age: number;
  imageKey: string;
}

export interface UploadUrlResponse {
  success: boolean;
  uploadUrl: string;
  imageKey: string;
}

function getBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  return url.replace(/\/+$/, ''); // Remove trailing slashes
}

/**
 * 1. Ask Express backend for a pre-signed S3 PUT URL
 */
export async function getUploadUrl(
  fileName: string,
  contentType: string
): Promise<UploadUrlResponse> {
  const res = await fetch(`${getBaseUrl()}/api/upload-url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, contentType }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to get upload URL: HTTP ${res.status}`);
  }

  return res.json();
}

/**
 * 2. Upload file directly from browser to Amazon S3 via pre-signed URL
 */
export async function uploadFileToS3(uploadUrl: string, file: File): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type,
    },
    body: file,
  });

  if (!res.ok) {
    throw new Error(`Direct S3 upload failed with status ${res.status}`);
  }
}

/**
 * 3. Save validated record + S3 imageKey into PostgreSQL via Express backend
 */
export async function createIdentity(payload: CreateIdentityPayload): Promise<Identity> {
  const res = await fetch(`${getBaseUrl()}/api/identity`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData.error || (errorData.errors ? errorData.errors.join(', ') : 'Failed to save identity');
    throw new Error(message);
  }

  const json = await res.json();
  return json.data;
}

/**
 * 4. List identities from PostgreSQL with freshly generated S3 GET URLs
 */
export async function getIdentities(): Promise<Identity[]> {
  const res = await fetch(`${getBaseUrl()}/api/identities`, {
    cache: 'no-store', // Always get fresh URLs
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch identities: HTTP ${res.status}`);
  }

  const json = await res.json();
  return json.data || [];
}

/**
 * 5. Delete an identity record from RDS and its photo from S3
 */
export async function deleteIdentity(id: string): Promise<void> {
  const res = await fetch(`${getBaseUrl()}/api/identity/${id}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to delete identity: HTTP ${res.status}`);
  }
}
