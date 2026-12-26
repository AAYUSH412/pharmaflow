import React from 'react';
import { View, Text } from '@react-pdf/renderer';

export interface RowProps {
  label: string;
  value: string | number;
  labelWidth?: number;
  labelStyle?: any;
  valueStyle?: any;
  style?: any;
  fontSize?: number;
}

/**
 * Row - Label-value row component
 * Displays a label and value in a row format
 * Example: "GSTIN : 24ABCDE1234F1Z5"
 */
export const Row: React.FC<RowProps> = ({
  label,
  value,
  labelWidth = 50,
  labelStyle,
  valueStyle,
  style,
  fontSize = 8,
}) => {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 3, fontSize, ...style }}>
      <Text
        style={{
          width: labelWidth,
          fontFamily: 'Helvetica-Bold',
          fontSize,
          ...labelStyle,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          flex: 1,
          fontSize,
          ...valueStyle,
        }}
      >
        : {value}
      </Text>
    </View>
  );
};

export default Row;
