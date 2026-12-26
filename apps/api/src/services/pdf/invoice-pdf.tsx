import React from 'react';
import { renderToBuffer, Font } from '@react-pdf/renderer';
import InvoiceDocument from './invoice-template';
import { InvoicePDFData } from './types';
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

// Disable hyphenation to prevent PDF crash on long words
Font.registerHyphenationCallback((word) => [word]);

/**
 * Generates a professional GST Invoice PDF using @react-pdf/renderer.
 * Follows Indian GST compliance requirements with proper CGST/SGST/IGST handling.
 *
 * @param data - The invoice data required for the PDF
 * @returns Promise<Buffer> - The generated PDF as a binary buffer
 */
export async function generateInvoicePDF(data: InvoicePDFData): Promise<Buffer> {
  try {
    const buffer = await renderToBuffer(<InvoiceDocument data={data} />);
    return Buffer.from(buffer);
  } catch (error) {
    logger.error({ err: error }, 'Error generating Invoice PDF with @react-pdf');
    throw new Error(`PDF Generation Failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export default generateInvoicePDF;
