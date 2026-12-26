/**
 * GET /files/:container/:blobName
 *  - assets container (company logo): public, works with every storage driver
 *  - other containers: local driver only, require an HMAC-signed expiring URL
 *    (the S3 driver hands out presigned bucket URLs instead)
 */
import { Router } from 'express';
import path from 'path';
import { CONTAINERS, downloadFile, getStorageDriverName } from '../services/storage';
import { resolveLocalPath, verifyLocalSignature } from '../services/storage/local';
import type { ContentDisposition } from '../services/storage';

const router: Router = Router();

const MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

router.get('/:container/:blobName', async (req, res) => {
  const { container, blobName } = req.params;
  const isPublic = container === CONTAINERS.ASSETS;
  const ext = path.extname(blobName).toLowerCase();

  // Remote drivers: only proxy public assets
  if (getStorageDriverName() !== 'local') {
    if (!isPublic) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }
    try {
      const buf = await downloadFile(container, blobName);
      res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(404).json({ success: false, error: 'File not found' });
    }
    return;
  }
  const disposition: ContentDisposition = req.query.disp === 'attachment' ? 'attachment' : 'inline';

  if (!isPublic) {
    const ok = verifyLocalSignature(
      container,
      blobName,
      Number(req.query.exp),
      disposition,
      String(req.query.sig ?? '')
    );
    if (!ok) {
      res.status(403).json({ success: false, error: 'Link is invalid or has expired' });
      return;
    }
  }

  let filePath: string;
  try {
    filePath = resolveLocalPath(container, blobName);
  } catch {
    res.status(404).json({ success: false, error: 'File not found' });
    return;
  }

  // Uploaded SVGs could carry scripts — never render them inline from the API origin.
  const safeDisposition = ext === '.svg' ? 'attachment' : disposition;
  res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
  res.setHeader('Content-Disposition', `${safeDisposition}; filename="${encodeURIComponent(blobName)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // The web app runs on a different origin and embeds these (img / iframe).
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', isPublic ? 'public, max-age=3600' : 'private, no-store');

  res.sendFile(filePath, { dotfiles: 'deny' }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, error: 'File not found' });
  });
});

export default router;
