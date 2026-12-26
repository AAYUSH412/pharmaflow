import React from 'react';
import { Text as PDFText } from '@react-pdf/renderer';

export interface TextProps {
  children: React.ReactNode;
  style?: any;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  fontSize?: number;
  fontFamily?: string;
}

/**
 * Text - Styled text wrapper component
 * Provides consistent text styling with Helvetica font family
 */
export const Text: React.FC<TextProps> = ({
  children,
  style,
  align = 'left',
  bold = false,
  fontSize,
  fontFamily,
}) => {
  return (
    <PDFText
      style={{
        fontFamily: fontFamily || (bold ? 'Helvetica-Bold' : 'Helvetica'),
        fontSize: fontSize || 8,
        textAlign: align,
        ...style,
      }}
    >
      {children}
    </PDFText>
  );
};

export default Text;
