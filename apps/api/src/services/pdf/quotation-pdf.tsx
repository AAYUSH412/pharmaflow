import React from 'react';
import { renderToBuffer, Font } from '@react-pdf/renderer';
import QuotationDocument from './quotation-template';
import { QuotationPDFData } from './types';
import logger from '../../utils/logger';

Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica', fontWeight: 'normal', fontStyle: 'normal' },
    { src: 'Helvetica-Bold', fontWeight: 'bold', fontStyle: 'normal' },
    { src: 'Helvetica-Oblique', fontWeight: 'normal', fontStyle: 'italic' },
    { src: 'Helvetica-Bold', fontWeight: 'bold', fontStyle: 'italic' },
  ],
});

Font.registerHyphenationCallback((word) => [word]);

export async function generateQuotationPDF(data: QuotationPDFData): Promise<Buffer> {
  try {
    const buffer = await renderToBuffer(<QuotationDocument data={data} />);
    return Buffer.from(buffer);
  } catch (error) {
    logger.error({ err: error }, 'Error generating Quotation PDF with @react-pdf');
    throw new Error(`PDF Generation Failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export default generateQuotationPDF;
