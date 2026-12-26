import React from 'react';
import { View } from '@react-pdf/renderer';

export interface DividerProps {
  color?: string;
  width?: number;
  style?: any;
}

/**
 * Divider - Horizontal divider line
 * A simple horizontal border line for section separation
 */
export const Divider: React.FC<DividerProps> = ({
  color = '#000000',
  width = '100%',
  style,
}) => {
  return (
    <View
      style={{
        borderBottomWidth: 0.5,
        borderBottomColor: color,
        width,
        ...style,
      }}
    />
  );
};

export default Divider;
