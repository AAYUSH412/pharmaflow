/**
 * Local-disk storage driver.
 *
 * Files live in LOCAL_STORAGE_DIR/<container>/<blobName> and are served by the API at
 *   GET /files/:container/:blobName
 * Private containers require an HMAC-signed, expiring URL (the local equivalent of an
 * S3 presigned URL). The assets container (company logo) is public.
 *
 * Note: hosts with an ephemeral filesystem (e.g. Render free tier) lose these files on
 * every restart — use the S3 driver there, or mount a persistent disk.
 */
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { CONTAINERS, sanitizeBlobName, type ContentDisposition, type StorageDriver } from './common';

export const getLocalRoot = (): string =>
  path.resolve(process.env.LOCAL_STORAGE_DIR || './storage');

const publicBaseUrl = (): string =>
  (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/+$/, '');

const signingSecret = (): string => {
  const secret = process.env.STORAGE_SIGNING_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('STORAGE_SIGNING_SECRET (or JWT_SECRET) is required for local storage');
  return secret;
};

const isKnownContainer = (container: string): boolean =>
  Object.values(CONTAINERS).includes(container);

/** Resolve a path inside the storage root, refusing anything that escapes it. */
export const resolveLocalPath = (containerName: string, blobName: string): string => {
  if (!isKnownContainer(containerName)) throw new Error(`Unknown container: ${containerName}`);
  const root = getLocalRoot();
  const full = path.resolve(root, containerName, sanitizeBlobName(blobName));
  if (!full.startsWith(root + path.sep)) throw new Error('Invalid file path');
  return full;
};

export const signLocalUrl = (
  containerName: string,
  blobName: string,
  expiresAt: number,
  disposition: ContentDisposition
): string =>
  crypto
    .createHmac('sha256', signingSecret())
    .update(`${containerName}/${blobName}:${expiresAt}:${disposition}`)
    .digest('base64url');

export const verifyLocalSignature = (
  containerName: string,
  blobName: string,
  expiresAt: number,
  disposition: ContentDisposition,
  signature: string
): boolean => {
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = Buffer.from(signLocalUrl(containerName, blobName, expiresAt, disposition));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

const getFileUrl = (containerName: string, blobName: string): string =>
  `${publicBaseUrl()}/files/${containerName}/${blobName}`;

export const localDriver: StorageDriver = {
  async uploadFile(buffer, containerName, blobName) {
    const safeBlobName = sanitizeBlobName(blobName);
    const filePath = resolveLocalPath(containerName, safeBlobName);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
    return {
      downloadUrl: getFileUrl(containerName, safeBlobName),
      blobName: safeBlobName,
      fileSize: buffer.length,
    };
  },

  async downloadFile(containerName, blobName) {
    return fs.readFile(resolveLocalPath(containerName, blobName));
  },

  async deleteFile(containerName, blobName) {
    await fs.unlink(resolveLocalPath(containerName, blobName));
  },

  getFileUrl,

  async generateSecureUrl(containerName, blobName, expiryHours = 4, contentDisposition = 'attachment') {
    const expiresAt = Date.now() + expiryHours * 60 * 60 * 1000;
    const sig = signLocalUrl(containerName, blobName, expiresAt, contentDisposition);
    const url = new URL(getFileUrl(containerName, encodeURIComponent(blobName)));
    url.searchParams.set('exp', String(expiresAt));
    url.searchParams.set('disp', contentDisposition);
    url.searchParams.set('sig', sig);
    return url.toString();
  },
};
