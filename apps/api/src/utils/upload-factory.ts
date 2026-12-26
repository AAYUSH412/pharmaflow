import multer from 'multer';

export function createUploadMiddleware(allowedMimes: string[], maxSizeMB: number = 10) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxSizeMB * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(`Invalid file type. Allowed: ${allowedMimes.join(', ')}`));
      }
    },
  });
}
