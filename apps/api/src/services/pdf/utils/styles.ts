import { StyleSheet } from '@react-pdf/renderer';

// ============================================================================
// COLOR CONSTANTS
// ============================================================================

export const BLACK = '#000000';
export const WHITE = '#FFFFFF';
export const LIGHT_GREY = '#F5F5F5';
export const BORDER_COLOR = '#E0E0E0';

// ============================================================================
// SHARED STYLES
// ============================================================================

export const sharedStyles = StyleSheet.create({
  // Page
  page: {
    padding: 20,
    fontSize: 9,
    fontFamily: 'Helvetica',
    color: BLACK,
  },

  // Header row (Company + Meta box)
  headerRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },

  // Party section (two boxes side by side)
  partySection: {
    flexDirection: 'row',
    marginBottom: 10,
    gap: 8,
  },

  // Mid section (Amount/Bank left, Totals right)
  midSection: {
    flexDirection: 'row',
    marginBottom: 10,
  },

  midLeft: {
    flex: 1,
    marginRight: 10,
  },

  midRight: {
    width: 200,
  },

  // Bottom section (Terms + Signature)
  bottomSection: {
    flexDirection: 'row',
    marginBottom: 10,
  },

  // Section labels
  sectionLabel: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 4,
  },

  // Common box styles
  borderedBox: {
    borderWidth: 1,
    borderColor: BLACK,
    padding: 8,
  },

  // Box title styles
  boxTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    borderBottomWidth: 1,
    borderBottomColor: BLACK,
    paddingBottom: 2,
    marginBottom: 8,
  },

  // Label-value row
  labelValueRow: {
    flexDirection: 'row',
    marginBottom: 3,
    fontSize: 8,
  },

  labelValueLabel: {
    width: 50,
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
  },

  labelValue: {
    flex: 1,
    fontSize: 8,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: BORDER_COLOR,
    fontSize: 7,
  },
});

// ============================================================================
// HELPER FUNCTION FOR BORDER STYLES
// ============================================================================

export const getBorderStyle = (
  borderColor: string = BLACK,
  borderWidth: number = 1,
  padding: number = 8
) => ({
  borderWidth,
  borderColor,
  padding,
});
