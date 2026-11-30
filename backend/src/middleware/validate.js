const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

/**
 * Validates request to generate pre-signed upload URL
 */
function validateUploadRequest(req, res, next) {
  const { fileName, contentType } = req.body;

  if (!contentType || !ALLOWED_MIME_TYPES.includes(contentType.toLowerCase())) {
    return res.status(400).json({
      error: `Invalid or unsupported contentType. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`,
    });
  }

  if (!fileName || typeof fileName !== 'string' || fileName.trim().length === 0) {
    return res.status(400).json({
      error: 'fileName is required and must be a valid string',
    });
  }

  next();
}

/**
 * Validates identity form submission payload
 */
function validateIdentityRequest(req, res, next) {
  const { name, address, age, imageKey } = req.body;

  const errors = [];

  if (!name || typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
    errors.push('Name is required and must be between 1 and 100 characters.');
  }

  if (!address || typeof address !== 'string' || address.trim().length === 0) {
    errors.push('Address is required.');
  }

  const parsedAge = parseInt(age, 10);
  if (isNaN(parsedAge) || parsedAge <= 0 || parsedAge >= 150) {
    errors.push('Age must be a valid number between 1 and 149.');
  }

  if (!imageKey || typeof imageKey !== 'string' || !imageKey.startsWith('uploads/')) {
    errors.push('imageKey is required and must reside within the uploads/ path.');
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  req.body.name = name.trim();
  req.body.address = address.trim();
  req.body.age = parsedAge;
  req.body.imageKey = imageKey.trim();

  next();
}

module.exports = {
  validateUploadRequest,
  validateIdentityRequest,
};
