/**
 * Shared helpers for every storage driver (S3-compatible, local disk).
 */

// Logical "containers": key prefixes in the S3 bucket, or sub-folders for local disk.
export const CONTAINERS = {
  DOCS: 'uploaded-docs',
  GENERATED: 'generated-docs',
  PACKAGING: 'packaging',
  ASSETS: 'assets', // public (company logo)
};

export type ContentDisposition = 'attachment' | 'inline';

export interface StorageDriver {
  uploadFile(
    buffer: Buffer,
    containerName: string,
    blobName: string,
    contentType?: string
  ): Promise<{ downloadUrl: string; blobName: string; fileSize: number }>;
  downloadFile(containerName: string, blobName: string): Promise<Buffer>;
  deleteFile(containerName: string, blobName: string): Promise<void>;
  getFileUrl(containerName: string, blobName: string): string;
  generateSecureUrl(
    containerName: string,
    blobName: string,
    expiryHours?: number,
    contentDisposition?: ContentDisposition
  ): Promise<string>;
}

/**
 * Sanitize and validate a blob name to prevent path traversal and control characters.
 * Path separators are normalised to `-` so a name is always a single path segment.
 */
const BLOB_NAME_MAX_LENGTH = 1024;
export const sanitizeBlobName = (blobName: string): string => {
  // Remove control characters and null bytes
  let sanitized = blobName.replace(/[\x00-\x1f\x7f]/g, '');
  // Prevent directory traversal by replacing path separators
  sanitized = sanitized.replace(/[\\/]+/g, '-');
  sanitized = sanitized.trim();
  if (!sanitized || sanitized === '.' || sanitized === '..') {
    throw new Error('Blob name cannot be empty after sanitization');
  }
  if (sanitized.length > BLOB_NAME_MAX_LENGTH) {
    throw new Error(`Blob name exceeds maximum length of ${BLOB_NAME_MAX_LENGTH} characters`);
  }
  return sanitized;
};
