/**
 * File storage facade.
 *
 * STORAGE_DRIVER=s3     → any S3-compatible store (Neon Object Storage, AWS S3, R2, MinIO)
 * STORAGE_DRIVER=local  → local disk under LOCAL_STORAGE_DIR, served at /files/*
 *
 * If STORAGE_DRIVER is unset, S3 is used when AWS_ACCESS_KEY_ID is present, otherwise local.
 */
import { s3Driver } from './s3';
import { localDriver } from './local';
import type { StorageDriver } from './common';

export { CONTAINERS, sanitizeBlobName } from './common';
export type { ContentDisposition } from './common';

export type StorageDriverName = 's3' | 'local';

export const getStorageDriverName = (): StorageDriverName => {
  const explicit = process.env.STORAGE_DRIVER?.toLowerCase();
  if (explicit === 's3' || explicit === 'local') return explicit;
  if (explicit) throw new Error(`Unknown STORAGE_DRIVER "${explicit}" (use "s3" or "local")`);
  return process.env.AWS_ACCESS_KEY_ID ? 's3' : 'local';
};

const driver = (): StorageDriver => (getStorageDriverName() === 's3' ? s3Driver : localDriver);

export const uploadFile: StorageDriver['uploadFile'] = (...args) => driver().uploadFile(...args);
export const downloadFile: StorageDriver['downloadFile'] = (...args) => driver().downloadFile(...args);
export const deleteFile: StorageDriver['deleteFile'] = (...args) => driver().deleteFile(...args);
export const getFileUrl: StorageDriver['getFileUrl'] = (...args) => driver().getFileUrl(...args);
export const generateSecureUrl: StorageDriver['generateSecureUrl'] = (...args) =>
  driver().generateSecureUrl(...args);
