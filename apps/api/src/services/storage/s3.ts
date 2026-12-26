/**
 * S3-compatible storage driver — Neon Object Storage, AWS S3, Cloudflare R2, MinIO, …
 *
 * Env (standard AWS names, so `neon env pull` style setups work as-is):
 *   AWS_ENDPOINT_URL_S3     e.g. https://<branch>.storage.neon.tech  (omit for AWS S3)
 *   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
 *   AWS_REGION              default us-east-1
 *   S3_BUCKET               default "pharmaflow"
 *
 * Objects are stored as `<container>/<blobName>` in one private bucket.
 * Private files are shared through presigned GET URLs (SigV4, max 7 days).
 * The public assets container (company logo) is proxied by the API at /files/assets/*
 * so the bucket itself never needs public access.
 */
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { sanitizeBlobName, type StorageDriver } from './common';

const MAX_PRESIGN_SECONDS = 7 * 24 * 60 * 60; // SigV4 hard limit

let client: S3Client | null = null;
const s3 = (): S3Client => {
  if (!client) {
    client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      endpoint: process.env.AWS_ENDPOINT_URL_S3 || undefined,
      // Neon / MinIO only accept path-style requests; AWS accepts both.
      forcePathStyle: true,
    });
  }
  return client;
};

const bucket = (): string => process.env.S3_BUCKET || 'pharmaflow';
const key = (container: string, blobName: string) => `${container}/${blobName}`;

const publicBaseUrl = (): string =>
  (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/+$/, '');

/** Stable URL stored in the DB. Its last path segment is always the blob name. */
const getFileUrl = (containerName: string, blobName: string): string =>
  `${publicBaseUrl()}/files/${containerName}/${blobName}`;

export const s3Driver: StorageDriver = {
  async uploadFile(buffer, containerName, blobName, contentType = 'application/octet-stream') {
    const safeBlobName = sanitizeBlobName(blobName);
    await s3().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key(containerName, safeBlobName),
        Body: buffer,
        ContentType: contentType,
      })
    );
    return { downloadUrl: getFileUrl(containerName, safeBlobName), blobName: safeBlobName, fileSize: buffer.length };
  },

  async downloadFile(containerName, blobName) {
    const res = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key(containerName, blobName) }));
    if (!res.Body) throw new Error('File not found or empty');
    return Buffer.from(await res.Body.transformToByteArray());
  },

  async deleteFile(containerName, blobName) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key(containerName, blobName) }));
  },

  getFileUrl,

  async generateSecureUrl(containerName, blobName, expiryHours = 4, contentDisposition = 'attachment') {
    const command = new GetObjectCommand({
      Bucket: bucket(),
      Key: key(containerName, blobName),
      ResponseContentDisposition: `${contentDisposition}; filename="${encodeURIComponent(blobName)}"`,
    });
    const expiresIn = Math.min(Math.round(expiryHours * 3600), MAX_PRESIGN_SECONDS);
    return getSignedUrl(s3(), command, { expiresIn });
  },
};
