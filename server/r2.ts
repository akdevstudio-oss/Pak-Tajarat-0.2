import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

function resolveR2Endpoint(): string | undefined {
  const explicit = process.env.R2_ENDPOINT?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  return accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined;
}

export function isR2Configured(): boolean {
  return Boolean(
    resolveR2Endpoint() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim()
  );
}

export function getR2Status() {
  return {
    provider: isR2Configured() ? 'cloudflare-r2' : 'local-uploads-fallback',
    configured: isR2Configured(),
    bucket: isR2Configured() ? process.env.R2_BUCKET_NAME : null,
  };
}

function getR2Client(): S3Client {
  const endpoint = resolveR2Endpoint();
  if (!endpoint) {
    throw new Error('R2 endpoint or account ID is not configured.');
  }
  return new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

export function validateUploadMeta(mimeType: string, sizeBytes: number) {
  if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    throw new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, GIF, SVG and ICO.');
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error('File too large. Maximum allowed size is 5MB.');
  }
}

function sanitizeSegment(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 60) || 'file';
}

export async function uploadBufferToR2(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder?: string;
}): Promise<{ key: string; url: string; storageProvider: 'cloudflare-r2' | 'local' }> {
  validateUploadMeta(params.mimeType, params.buffer.length);

  const folder = sanitizeSegment(params.folder || 'products');
  const ext = path.extname(params.originalName).toLowerCase() || '.webp';
  const baseName = sanitizeSegment(path.basename(params.originalName, ext));
  const uniqueName = `${baseName}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const objectKey = `${folder}/${uniqueName}`;

  if (isR2Configured()) {
    const client = getR2Client();
    const bucket = process.env.R2_BUCKET_NAME!.trim();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: params.buffer,
        ContentType: params.mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    const publicBase = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/$/, '');
    const url = publicBase ? `${publicBase}/${objectKey}` : `/api/media/object/${encodeURIComponent(objectKey)}`;
    return { key: objectKey, url, storageProvider: 'cloudflare-r2' };
  }

  // Safe local uploads fallback inside public/uploads (confined path check)
  const baseDir = path.resolve(process.cwd(), 'public', 'uploads');
  const targetDir = path.resolve(baseDir, folder);
  if (!targetDir.startsWith(baseDir + path.sep) && targetDir !== baseDir) {
    throw new Error('Invalid upload folder path.');
  }
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = path.resolve(targetDir, uniqueName);
  if (!targetFile.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid upload target file path.');
  }
  fs.writeFileSync(targetFile, params.buffer);

  return {
    key: objectKey,
    url: `/uploads/${folder}/${uniqueName}`,
    storageProvider: 'local',
  };
}

export async function createR2PresignedUpload(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  folder?: string;
}) {
  validateUploadMeta(params.mimeType, params.sizeBytes);
  if (!isR2Configured()) {
    return null;
  }

  const folder = sanitizeSegment(params.folder || 'products');
  const ext = path.extname(params.fileName).toLowerCase() || '.webp';
  const baseName = sanitizeSegment(path.basename(params.fileName, ext));
  const objectKey = `${folder}/${baseName}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

  const client = getR2Client();
  const bucket = process.env.R2_BUCKET_NAME!.trim();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ContentType: params.mimeType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  const publicBase = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/$/, '');
  const publicUrl = publicBase ? `${publicBase}/${objectKey}` : `/api/media/object/${encodeURIComponent(objectKey)}`;

  return { uploadUrl, key: objectKey, publicUrl };
}

export async function deleteObjectFromR2(objectKey: string): Promise<void> {
  if (!objectKey) return;

  if (isR2Configured()) {
    const client = getR2Client();
    const bucket = process.env.R2_BUCKET_NAME!.trim();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      })
    );
    return;
  }

  // Delete from local fallback if present
  const baseDir = path.resolve(process.cwd(), 'public', 'uploads');
  const resolved = path.resolve(baseDir, objectKey);
  if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}

export async function getObjectFromR2(
  objectKey: string
): Promise<{ body: Buffer; contentType: string } | null> {
  if (!objectKey || objectKey.includes('..')) return null;

  if (isR2Configured()) {
    const client = getR2Client();
    const bucket = process.env.R2_BUCKET_NAME!.trim();
    try {
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: objectKey,
        })
      );
      if (!response.Body) return null;
      const bytes = await response.Body.transformToByteArray();
      return {
        body: Buffer.from(bytes),
        contentType: response.ContentType || 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }

  const baseDir = path.resolve(process.cwd(), 'public', 'uploads');
  const resolved = path.resolve(baseDir, objectKey);
  if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved)) {
    const ext = path.extname(resolved).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
    };
    return {
      body: fs.readFileSync(resolved),
      contentType: mimeMap[ext] || 'application/octet-stream',
    };
  }
  return null;
}
