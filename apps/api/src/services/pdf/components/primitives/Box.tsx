import React from 'react';
import { View } from '@react-pdf/renderer';

export interface BoxProps {
  children: React.ReactNode;
  style?: any;
  borderWidth?: number;
  borderColor?: string;
  padding?: number;
  flex?: number | string;
  width?: number | string;
  height?: number | string;
  flexDirection?: string;
  marginBottom?: number;
  marginRight?: number;
}

/**
 * Box - Border box wrapper component
 * A reusable container with consistent border and padding
 */
export const Box: React.FC<BoxProps> = ({
  children,
  style,
  borderWidth = 1,
  borderColor = '#000000',
  padding = 8,
  flex,
  width,
  height,
  flexDirection,
  marginBottom,
  marginRight,
}) => {
  return (
    <View
      style={{
        borderWidth,
        borderColor,
        padding,
        flex,
        width,
        height,
        flexDirection,
        marginBottom,
        marginRight,
        ...style,
      }}
    >
      {children}
    </View>
  );
};

export default Box;
