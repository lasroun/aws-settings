import express from 'express';
import {
  uploadImage,
  uploadVideo,
  uploadDocument,
  uploadImages,
  uploadVideos,
  uploadDocuments,
  uploadBuffer,
  buildKey,
  buildPublicUrl,
  getPresignedUrl,
  getPublicKeyPrefix,
} from '../utils/s3.mjs';

const router = express.Router();

function requireFile(fieldName) {
  return (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({
        error: 'Missing file',
        message: `No file uploaded. Use form field "${fieldName}".`,
      });
    }
    next();
  };
}

function requireFiles(fieldName, minCount = 1) {
  return (req, res, next) => {
    const files = req.files ?? [];
    if (files.length < minCount) {
      return res.status(400).json({
        error: 'Missing files',
        message: `Upload at least ${minCount} file(s). Use form field "${fieldName}".`,
      });
    }
    next();
  };
}

async function handleUpload(req, res, prefix) {
  try {
    const key = buildKey(prefix, req.file.originalname, req.file.mimetype);
    await uploadBuffer(key, req.file.buffer, req.file.mimetype);
    const url = buildPublicUrl(key);
    res.status(201).json({ key, url });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Upload failed',
      message: 'Failed to upload file to S3.',
    });
  }
}

async function handleUploadMultiple(req, res, prefix) {
  try {
    const files = req.files ?? [];
    const results = [];
    for (const file of files) {
      const key = buildKey(prefix, file.originalname, file.mimetype);
      await uploadBuffer(key, file.buffer, file.mimetype);
      results.push({ key, url: buildPublicUrl(key) });
    }
    res.status(201).json({ files: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Upload failed',
      message: 'Failed to upload files to S3.',
    });
  }
}

// —— Single file (singular) – keys under S3_PUBLIC_PREFIX ——
router.post('/image', uploadImage, requireFile('image'), (req, res) => {
  handleUpload(req, res, getPublicKeyPrefix('images'));
});

router.post('/video', uploadVideo, requireFile('video'), (req, res) => {
  handleUpload(req, res, getPublicKeyPrefix('videos'));
});

router.post('/document', uploadDocument, requireFile('document'), (req, res) => {
  handleUpload(req, res, getPublicKeyPrefix('documents'));
});

// —— Multiple files (plural) – keys under S3_PUBLIC_PREFIX ——
router.post('/images', uploadImages, requireFiles('images', 1), (req, res) => {
  handleUploadMultiple(req, res, getPublicKeyPrefix('images'));
});

router.post('/videos', uploadVideos, requireFiles('videos', 1), (req, res) => {
  handleUploadMultiple(req, res, getPublicKeyPrefix('videos'));
});

router.post('/documents', uploadDocuments, requireFiles('documents', 1), (req, res) => {
  handleUploadMultiple(req, res, getPublicKeyPrefix('documents'));
});

// —— Presigned URL ——
const PRESIGN_DEFAULT_EXPIRES = 15 * 60; // 15 minutes

router.post('/presigned-url', async (req, res) => {
  try {
    const { key, expiresIn } = req.body ?? {};
    if (!key || typeof key !== 'string' || !key.trim()) {
      return res.status(400).json({
        error: 'Missing key',
        message: 'Body must include "key" (string), the S3 object key.',
      });
    }
    const expires = typeof expiresIn === 'number' && expiresIn > 0
      ? Math.min(expiresIn, 7 * 24 * 60 * 60) // cap at 7 days
      : PRESIGN_DEFAULT_EXPIRES;
    const url = await getPresignedUrl(key.trim(), expires);
    res.json({ url, expiresIn: expires });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Presigned URL failed',
      message: 'Failed to generate presigned URL.',
    });
  }
});

export default router;
