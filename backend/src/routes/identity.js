const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const {
  checkObjectExists,
  generateDownloadUrl,
  deleteObject,
} = require('../services/s3');
const { validateIdentityRequest } = require('../middleware/validate');

/**
 * POST /api/identity
 * Verifies S3 upload and creates new identity record in RDS PostgreSQL.
 */
router.post('/api/identity', validateIdentityRequest, async (req, res, next) => {
  try {
    const { name, address, age, imageKey } = req.body;

    // 1. Verify object exists in S3 (prevents registering phantom or unuploaded images)
    const exists = await checkObjectExists(imageKey);
    if (!exists) {
      return res.status(400).json({
        error: 'The uploaded image was not found in S3. Please upload the file before submitting.',
      });
    }

    // 2. Insert record into PostgreSQL
    const sql = `
      INSERT INTO identities (name, address, age, image_key)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, address, age, image_key, created_at
    `;
    const result = await query(sql, [name, address, age, imageKey]);
    const createdRecord = result.rows[0];

    // 3. Attach temporary download URL for immediate display
    const imageUrl = await generateDownloadUrl(createdRecord.image_key);

    res.status(201).json({
      success: true,
      data: {
        ...createdRecord,
        imageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/identities
 * Lists all identities and generates pre-signed view URLs for their images.
 */
router.get('/api/identities', async (req, res, next) => {
  try {
    const sql = `
      SELECT id, name, address, age, image_key, created_at
      FROM identities
      ORDER BY created_at DESC
      LIMIT 100
    `;
    const result = await query(sql);

    // Generate signed download URLs in parallel for each item
    const items = await Promise.all(
      result.rows.map(async (row) => {
        try {
          const imageUrl = await generateDownloadUrl(row.image_key);
          return { ...row, imageUrl };
        } catch (s3Error) {
          console.warn(`Could not generate download URL for key ${row.image_key}:`, s3Error.message);
          return { ...row, imageUrl: null };
        }
      })
    );

    res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/identity/:id
 * Fetches single identity with a pre-signed image URL.
 */
router.get('/api/identity/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const sql = `
      SELECT id, name, address, age, image_key, created_at
      FROM identities
      WHERE id = $1
    `;
    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Identity not found' });
    }

    const record = result.rows[0];
    const imageUrl = await generateDownloadUrl(record.image_key);

    res.status(200).json({
      success: true,
      data: {
        ...record,
        imageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/identity/:id
 * Deletes an identity record and removes its corresponding photo from S3.
 */
router.delete('/api/identity/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    // 1. Fetch image_key first
    const selectResult = await query('SELECT image_key FROM identities WHERE id = $1', [id]);
    if (selectResult.rows.length === 0) {
      return res.status(404).json({ error: 'Identity not found' });
    }

    const { image_key } = selectResult.rows[0];

    // 2. Remove file from S3
    try {
      await deleteObject(image_key);
    } catch (s3Err) {
      console.warn(`Could not delete S3 object ${image_key}:`, s3Err.message);
    }

    // 3. Remove row from PostgreSQL
    await query('DELETE FROM identities WHERE id = $1', [id]);

    res.status(200).json({
      success: true,
      message: 'Identity and photo deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
