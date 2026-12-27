import { rateLimit } from 'express-rate-limit';

// P3-6: 5 PDF generations per minute per IP — prevents abuse of CPU-heavy Puppeteer routes
export const pdfLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, error: 'Too many PDF generation requests. Please wait a minute.' },
});
