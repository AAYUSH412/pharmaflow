/**
 * Number to Words Utility
 *
 * Converts numeric amounts to Indian English words
 * Example: 1234.56 → "One Thousand Two Hundred Thirty Four Rupees and Fifty Six Paise"
 *
 * Supports the Indian numbering system:
 * - 1,000 = One Thousand
 * - 1,00,000 = One Lakh
 * - 1,00,00,000 = One Crore
 */

/**
 * Convert a number to words (Indian numbering system)
 *
 * @param num - The number to convert
 * @returns The number in words
 */
export function numberToWords(num: number): string {
  if (num === 0) {
    return 'Zero';
  }

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = [
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertLessThanThousand(n: number): string {
    if (n === 0) {
      return '';
    }

    let result = '';

    // Hundreds
    if (n >= 100) {
      result += units[Math.floor(n / 100)] + ' Hundred';
      n %= 100;
      if (n > 0) {
        result += ' ';
      }
    }

    // Tens and units
    if (n >= 20) {
      result += tens[Math.floor(n / 10)];
      n %= 10;
      if (n > 0) {
        result += ' ';
      }
    } else if (n >= 10) {
      result += teens[n - 10];
      n = 0;
    }

    // Units
    if (n > 0) {
      result += units[n];
    }

    return result;
  }

  if (num < 1000) {
    return convertLessThanThousand(Math.floor(num));
  }

  let result = '';

  // Crores (10,000,000)
  if (num >= 10000000) {
    const crores = Math.floor(num / 10000000);
    result += convertLessThanThousand(crores) + ' Crore';
    num %= 10000000;
    if (num > 0) {
      result += ' ';
    }
  }

  // Lakhs (100,000)
  if (num >= 100000) {
    const lakhs = Math.floor(num / 100000);
    result += convertLessThanThousand(lakhs) + ' Lakh';
    num %= 100000;
    if (num > 0) {
      result += ' ';
    }
  }

  // Thousands (1,000)
  if (num >= 1000) {
    const thousands = Math.floor(num / 1000);
    result += convertLessThanThousand(thousands) + ' Thousand';
    num %= 1000;
    if (num > 0) {
      result += ' ';
    }
  }

  // Remaining
  if (num > 0) {
    result += convertLessThanThousand(num);
  }

  return result;
}

/**
 * Convert an amount to Indian currency words
 *
 * @param amount - The amount to convert
 * @returns The amount in words with Rupees and Paise
 *
 * Examples:
 * - 1234.56 → "One Thousand Two Hundred Thirty Four Rupees and Fifty Six Paise"
 * - 100 → "One Hundred Rupees"
 * - 100.50 → "One Hundred Rupees and Fifty Paise"
 * - 1000000 → "One Million Rupees" or "Ten Lakh Rupees"
 */
export function amountToCurrencyWords(amount: number): string {
  if (amount === 0) {
    return 'Zero Rupees';
  }

  const integerPart = Math.floor(amount);
  const decimalPart = Math.round((amount - integerPart) * 100);

  let result = '';

  // Convert integer part to words
  if (integerPart > 0) {
    result += numberToWords(integerPart) + ' Rupees';
  }

  // Add paise part
  if (decimalPart > 0) {
    if (integerPart > 0) {
      result += ' and ';
    }
    result += numberToWords(decimalPart);
    result += decimalPart === 1 ? ' Paise' : ' Paise';
  }

  return result;
}

/**
 * Convert an amount to words with "Only" at the end
 * Used for invoices and legal documents
 *
 * @param amount - The amount to convert
 * @returns The amount in words with "Only" suffix
 *
 * Example: 1234.56 → "One Thousand Two Hundred Thirty Four Rupees and Fifty Six Paise Only"
 */
export function amountToWordsOnly(amount: number): string {
  return amountToCurrencyWords(amount) + ' Only';
}

/**
 * Format a number with Indian numbering system separators
 *
 * @param num - The number to format
 * @returns Formatted number string
 *
 * Examples:
 * - 1234 → "1,234"
 * - 12345 → "12,345"
 * - 123456 → "1,23,456"
 * - 12345678 → "1,23,45,678"
 */
export function formatIndianNumber(num: number | string): string {
  const numStr = typeof num === 'string' ? num : num.toString();
  const [integerPart = '', decimalPart] = numStr.split('.');

  // Format the integer part with Indian separators
  let result = '';
  let count = 0;

  for (let i = integerPart.length - 1; i >= 0; i--) {
    if (count === 2 && i > 0) {
      result = ',' + result;
      count = 0;
    } else if (count > 2 && i > 3) {
      result = ',' + result;
      count = 0;
    }
    result = integerPart[i] + result;
    count++;
  }

  if (decimalPart) {
    result += '.' + decimalPart;
  }

  return result;
}
