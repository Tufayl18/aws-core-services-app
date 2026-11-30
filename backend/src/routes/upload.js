const express = require('express');
const router = express.Router();
const { generateUploadUrl } = require('../services/s3');
const { validateUploadRequest } = require('../middleware/validate');

/**
 * POST /api/upload-url
 * Returns a pre-signed S3 PUT URL and generated image key.
 */
router.post('/api/upload-url', validateUploadRequest, async (req, res, next) => {
  try {
    const { fileName, contentType } = req.body;
    const { uploadUrl, imageKey } = await generateUploadUrl(fileName, contentType);

    res.status(200).json({
      success: true,
      uploadUrl,
      imageKey,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
