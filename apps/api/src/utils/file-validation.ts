export const MAGIC_BYTES: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46], // %PDF
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47], // \x89PNG
  'image/gif': [0x47, 0x49, 0x46, 0x38], // GIF8 (covers GIF87a + GIF89a)
  'image/tiff': [0x49, 0x49, 0x2a, 0x00], // II*. (little-endian)
  'application/msword': [0xd0, 0xcf, 0x11, 0xe0], // OLE2
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    0x50, 0x4b, 0x03, 0x04, // PK.. (ZIP-based)
  ],
};

/**
 * Verifies that the file buffer starts with the expected magic bytes for the
 * claimed MIME type.
 *
 * By default returns `false` for unknown MIME types (strict mode).
 * Pass `allowUnknown = true` for types that legitimately have no binary
 * signature (e.g. application/cdr).
 */
export function verifyMagicBytes(buffer: Buffer, mimeType: string, allowUnknown: boolean = false): boolean {
  const signature = MAGIC_BYTES[mimeType];
  if (!signature) return allowUnknown;
  if (buffer.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (buffer[i] !== signature[i]) return false;
  }
  return true;
}
