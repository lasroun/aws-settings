# S3 Upload API

Express API to upload **images**, **videos**, and **documents** (PDF, Excel, Word) to an AWS S3 bucket. Supports **single and multiple** uploads per request, **classic** (public URL) and **presigned** (temporary URL) access. This folder is self-contained and can be copied and used independently.

All S3 logic lives in **`utils/s3.mjs`** (config + classic + presigned in one file). Routes and general middleware stay in `routes/` and `middleware/`. All sources use ES modules (`.mjs`).

## Setup

1. Copy this folder (or clone the repo and use the `s3` directory).
2. Install dependencies:
   ```bash
   cd s3 && npm install
   ```
3. Copy `.env.example` to `.env` and set your AWS credentials and bucket:
   ```bash
   cp .env.example .env
   ```
4. Run the server:
   ```bash
   npm run dev
   ```
   Or for production: `npm start`.

## Endpoints

| Method | Path | Body / form field | Description |
|--------|------|-------------------|-------------|
| POST | `/upload/image` | form `image` (1 file) | Upload one image → `{ key, url }` |
| POST | `/upload/images` | form `images` (up to 20 files) | Upload multiple images → `{ files: [{ key, url }, ...] }` |
| POST | `/upload/video` | form `video` (1 file) | Upload one video → `{ key, url }` |
| POST | `/upload/videos` | form `videos` (up to 10 files) | Upload multiple videos → `{ files: [...] }` |
| POST | `/upload/document` | form `document` (1 file) | Upload one document → `{ key, url }` |
| POST | `/upload/documents` | form `documents` (up to 10 files) | Upload multiple documents → `{ files: [...] }` |
| POST | `/upload/presigned-url` | JSON `{ key, expiresIn? }` | Get a temporary URL for an existing key → `{ url, expiresIn }` |

**Singular** = one file; **plural** = multiple files. Responses: 201 for uploads (with `key` and `url` in classic mode); 200 for presigned with `url` and `expiresIn`.

### Limits and types

| Type | Max per file | Max count (multiple) | Allowed MIME |
|------|--------------|----------------------|--------------|
| Image | 5 MB | 20 | JPEG, PNG, GIF, WebP |
| Video | 100 MB | 10 | MP4, WebM, QuickTime |
| Document | 20 MB | 10 | PDF, XLS/XLSX, DOC/DOCX, PPTX |

### Examples

**Single image:**
```bash
curl -X POST http://localhost:3000/upload/image \
  -F "image=@/path/to/photo.jpg"
```
Response (201): `{ "key": "images/photo-<uuid>.jpg", "url": "https://<bucket>.s3.<region>.amazonaws.com/..." }`

**Multiple images:**
```bash
curl -X POST http://localhost:3000/upload/images \
  -F "images=@/path/to/photo1.jpg" \
  -F "images=@/path/to/photo2.png"
```
Response (201): `{ "files": [ { "key": "images/...", "url": "..." }, ... ] }`

**Presigned URL (for an existing key):**
```bash
curl -X POST http://localhost:3000/upload/presigned-url \
  -H "Content-Type: application/json" \
  -d '{"key": "images/photo-xxx.jpg", "expiresIn": 900}'
```
Response (200): `{ "url": "https://...", "expiresIn": 900 }`

## Réutilisation du util

You can reuse **only** `utils/s3.mjs` in another project. The file is self-contained: config (client, bucket, region) is read from `process.env` at the top; no separate config file needed.

1. Copy `utils/s3.mjs` into your project.
2. Install dependencies: `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `multer`.
3. Set env: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET`, and optionally `S3_PUBLIC_PREFIX`, `S3_PRIVATE_PREFIX`.

**Exports:** `uploadBuffer`, `buildKey`, `buildPublicUrl`, `getPresignedUrl`, `getPublicKeyPrefix`, `getPrivateKeyPrefix`, `uploadImage`, `uploadVideo`, `uploadDocument`, `uploadImages`, `uploadVideos`, `uploadDocuments`.

- **Classic:** bucket with public folder(s); upload single or multiple; `buildPublicUrl(key)` for public URLs.
- **Presigned:** `getPresignedUrl(key, expiresIn)` for temporary download URLs (default 15 min).

## Environment variables

| Variable | Description |
|----------|-------------|
| `AWS_REGION` | AWS region (e.g. `eu-west-1`) |
| `AWS_ACCESS_KEY_ID` | IAM access key |
| `AWS_SECRET_ACCESS_KEY` | IAM secret key |
| `S3_BUCKET` | S3 bucket name |
| `S3_PUBLIC_PREFIX` | Folder prefix for public objects (default: `public`). Configure bucket policy to allow public read on `public/*` only. |
| `S3_PRIVATE_PREFIX` | Folder prefix for private objects (default: `private`). Use presigned URLs for keys under this prefix. |
| `PORT` | Server port (default: 3000) |

Upload endpoints store files under `S3_PUBLIC_PREFIX` (e.g. `public/images/...`). For private content, use presigned URLs with keys under `S3_PRIVATE_PREFIX` (e.g. `private/images/...`).

## Security

- MIME type whitelist per endpoint.
- File size and count limits per type.
- Sanitized object keys (no path traversal).
- Credentials via `.env` only; add `.env` to `.gitignore`.
