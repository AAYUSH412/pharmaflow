import React from 'react';
import { renderToBuffer, Font } from '@react-pdf/renderer';
import { PurchaseOrderDocument } from './purchase-order-template';
import { PurchaseOrderPDFData } from './types';
import logger from '../../utils/logger';

// Register Helvetica font family with all variants (built-in fonts need explicit registration in Node env)
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica', fontWeight: 'normal', fontStyle: 'normal' },
    { src: 'Helvetica-Bold', fontWeight: 'bold', fontStyle: 'normal' },
    { src: 'Helvetica-Oblique', fontWeight: 'normal', fontStyle: 'italic' },
    { src: 'Helvetica-Bold', fontWeight: 'bold', fontStyle: 'italic' },
  ],
});

// Prevent PDF crashes on hyphenation (required by @react-pdf/renderer)
Font.registerHyphenationCallback((word: string) => [word]);

/**
 * Generates a professional Purchase Order PDF using @react-pdf/renderer.
 * This replaces the previous Puppeteer implementation for better production
 * stability on small instances.
 *
 * @param po - The purchase order data required for the PDF
 * @returns Promise<Buffer> - The generated PDF as a binary buffer
 */
export async function generatePurchaseOrderPDF(po: PurchaseOrderPDFData): Promise<Buffer> {
  try {
    const buffer = await renderToBuffer(<PurchaseOrderDocument data={po} />);
    return Buffer.from(buffer);
  } catch (error) {
    logger.error({ err: error }, 'Error generating Purchase Order PDF with @react-pdf');
    throw new Error(`PDF Generation Failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export default generatePurchaseOrderPDF;
