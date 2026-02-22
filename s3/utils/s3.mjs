import multer from 'multer';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

// —— Config (tout-en-un, depuis process.env) ——
const region = process.env.AWS_REGION || 'eu-west-1';
const bucket = process.env.S3_BUCKET;
const publicPrefix = process.env.S3_PUBLIC_PREFIX || 'public';
const privatePrefix = process.env.S3_PRIVATE_PREFIX || 'private';
const s3Client = new S3Client({
  region,
  credentials: process.env.AWS_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      }
    : undefined,
});

function getPublicKeyPrefix(type) {
  return `${publicPrefix}/${type}`;
}

function getPrivateKeyPrefix(type) {
  return `${privatePrefix}/${type}`;
}

// —— Service S3 ——
const ALLOWED_CHARS = /[^a-zA-Z0-9._-]/g;

function sanitizeKeySegment(name) {
  if (!name || typeof name !== 'string') return '';
  return name.replace(ALLOWED_CHARS, '_').replace(/\.{2,}/g, '_').slice(0, 200);
}

function getExtensionFromMime(mime) {
  const map = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/vnd.ms-excel': 'xls',
    'application/msword': 'doc',
  };
  return map[mime] || null;
}

function getExtensionFromName(name) {
  if (!name || typeof name !== 'string') return null;
  const last = name.split('.').pop();
  return last && last.length <= 5 ? last.toLowerCase() : null;
}

function buildKey(prefix, originalName, contentType) {
  const ext = getExtensionFromMime(contentType) || getExtensionFromName(originalName) || '';
  const safeName = sanitizeKeySegment(originalName) || 'file';
  const base = `${safeName}-${randomUUID()}${ext ? '.' + ext : ''}`;
  return `${prefix}/${base}`;
}

async function uploadBuffer(key, buffer, contentType) {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: contentType || 'application/octet-stream',
  });
  await s3Client.send(command);
  return key;
}

function buildPublicUrl(key) {
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

const DEFAULT_PRESIGN_EXPIRES_IN = 15 * 60; // 15 minutes

async function getPresignedUrl(key, expiresIn = DEFAULT_PRESIGN_EXPIRES_IN) {
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

// —— Middlewares Multer (upload) ——
const BYTES_5MB = 5 * 1024 * 1024;
const BYTES_100MB = 100 * 1024 * 1024;
const BYTES_20MB = 20 * 1024 * 1024;

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const DOCUMENT_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/msword',
]);

function fileFilter(allowedMimes) {
  return (req, file, cb) => {
    if (!file || !file.mimetype) {
      return cb(new Error('No file or mimetype'), false);
    }
    if (allowedMimes.has(file.mimetype)) {
      return cb(null, true);
    }
    cb(new Error(`Invalid file type. Allowed: ${[...allowedMimes].join(', ')}`), false);
  };
}

const storage = multer.memoryStorage();

const uploadImage = multer({
  storage,
  limits: { fileSize: BYTES_5MB },
  fileFilter: fileFilter(IMAGE_MIMES),
}).single('image');

const uploadVideo = multer({
  storage,
  limits: { fileSize: BYTES_100MB },
  fileFilter: fileFilter(VIDEO_MIMES),
}).single('video');

const uploadDocument = multer({
  storage,
  limits: { fileSize: BYTES_20MB },
  fileFilter: fileFilter(DOCUMENT_MIMES),
}).single('document');

const MAX_IMAGES = 20;
const MAX_VIDEOS = 10;
const MAX_DOCUMENTS = 10;

const uploadImages = multer({
  storage,
  limits: { fileSize: BYTES_5MB },
  fileFilter: fileFilter(IMAGE_MIMES),
}).array('images', MAX_IMAGES);

const uploadVideos = multer({
  storage,
  limits: { fileSize: BYTES_100MB },
  fileFilter: fileFilter(VIDEO_MIMES),
}).array('videos', MAX_VIDEOS);

const uploadDocuments = multer({
  storage,
  limits: { fileSize: BYTES_20MB },
  fileFilter: fileFilter(DOCUMENT_MIMES),
}).array('documents', MAX_DOCUMENTS);

export {
  uploadBuffer,
  buildKey,
  buildPublicUrl,
  getPresignedUrl,
  getPublicKeyPrefix,
  getPrivateKeyPrefix,
  uploadImage,
  uploadVideo,
  uploadDocument,
  uploadImages,
  uploadVideos,
  uploadDocuments,
};
