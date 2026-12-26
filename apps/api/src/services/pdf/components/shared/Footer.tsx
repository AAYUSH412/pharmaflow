import React from 'react';
import { View, Text } from '@react-pdf/renderer';

export interface FooterProps {
  message?: string;
}

export const Footer: React.FC<FooterProps> = ({
  message = 'This is a computer generated invoice and does not require any signature.',
}) => (
  <View
    style={{
      flexDirection: 'row',
      justifyContent: 'center',
      paddingTop: 10,
      borderTopWidth: 0.5,
      borderTopColor: '#E0E0E0',
      fontSize: 7,
    }}
  >
    <Text>{message}</Text>
  </View>
);

export default Footer;
