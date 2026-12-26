import React from 'react';
import path from 'path';
import { fileURLToPath } from 'url';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';

import { QuotationPDFData } from './types';
import { formatDate, inr, amountToWordsOnly } from './utils/formats';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_LOGO_PATH = path.resolve(__dirname, '../logo/logo.png');

const BLACK = '#000000';
const DARK_GREY = '#333333';
const BORDER = '#000000';
const WHITE = '#FFFFFF';

const STATE_NAME: Record<string, string> = {
  '37': 'Andhra Pradesh', '12': 'Arunachal Pradesh', '18': 'Assam', '10': 'Bihar',
  '22': 'Chhattisgarh', '30': 'Goa', '24': 'Gujarat', '06': 'Haryana',
  '02': 'Himachal Pradesh', '20': 'Jharkhand', '29': 'Karnataka', '32': 'Kerala',
  '23': 'Madhya Pradesh', '27': 'Maharashtra', '14': 'Manipur', '17': 'Meghalaya',
  '15': 'Mizoram', '13': 'Nagaland', '21': 'Odisha', '03': 'Punjab',
  '08': 'Rajasthan', '11': 'Sikkim', '33': 'Tamil Nadu', '36': 'Telangana',
  '16': 'Tripura', '09': 'Uttar Pradesh', '05': 'Uttarakhand', '19': 'West Bengal',
  '07': 'Delhi', '01': 'Jammu and Kashmir', '38': 'Ladakh', '34': 'Puducherry',
  '04': 'Chandigarh', '35': 'Andaman and Nicobar', '26': 'Dadra and Nagar Haveli',
  '25': 'Daman and Diu', '31': 'Lakshadweep',
};

const STATE_CODE: Record<string, string> = {
  'Andhra Pradesh': '37', 'Arunachal Pradesh': '12', 'Assam': '18', 'Bihar': '10',
  'Chhattisgarh': '22', 'Goa': '30', 'Gujarat': '24', 'Haryana': '06',
  'Himachal Pradesh': '02', 'Jharkhand': '20', 'Karnataka': '29', 'Kerala': '32',
  'Madhya Pradesh': '23', 'Maharashtra': '27', 'Manipur': '14', 'Meghalaya': '17',
  'Mizoram': '15', 'Nagaland': '13', 'Odisha': '21', 'Punjab': '03',
  'Rajasthan': '08', 'Sikkim': '11', 'Tamil Nadu': '33', 'Telangana': '36',
  'Tripura': '16', 'Uttar Pradesh': '09', 'Uttarakhand': '05', 'West Bengal': '19',
  'Delhi': '07', 'Jammu and Kashmir': '01', 'Ladakh': '38', 'Puducherry': '34',
  'Chandigarh': '04', 'Andaman and Nicobar': '35', 'Dadra and Nagar Haveli': '26',
  'Daman and Diu': '25', 'Lakshadweep': '31',
};

const styles = StyleSheet.create({
  page: {
    padding: 15,
    fontSize: 8,
    fontFamily: 'Helvetica',
    color: DARK_GREY,
  },
  header: {
    flexDirection: 'row',
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 4,
  },
  headerLeft: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 50,
    height: 50,
    objectFit: 'contain',
  },
  headerCenter: {
    flex: 1,
    paddingLeft: 8,
  },
  companyName: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: BLACK,
    marginBottom: 1,
  },
  companyDetail: {
    fontSize: 7,
    lineHeight: 1.3,
    marginBottom: 1,
  },
  companyGstin: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    marginTop: 1,
  },
  dlLine: {
    fontSize: 6,
    fontFamily: 'Helvetica-Bold',
    color: BLACK,
    marginTop: 1,
  },
  certLine: {
    fontSize: 6,
    fontFamily: 'Helvetica-Bold',
    color: '#1a40a0',
    marginTop: 2,
  },
  headerRight: {
    width: 150,
    borderLeftWidth: 1,
    borderLeftColor: BORDER,
    paddingLeft: 6,
    paddingBottom: 4,
    justifyContent: 'center',
  },
  docTitle: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: BLACK,
    marginBottom: 3,
    textAlign: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 2,
    fontSize: 7,
  },
  metaLabel: {
    width: 65,
    fontFamily: 'Helvetica-Bold',
  },
  metaValue: {
    flex: 1,
  },
  partyBox: {
    borderWidth: 1,
    borderColor: BORDER,
    padding: 5,
    marginBottom: 6,
  },
  partyTitle: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 2,
    marginBottom: 3,
  },
  partyRow: {
    flexDirection: 'row',
    marginBottom: 1,
    fontSize: 7,
  },
  partyLabel: {
    width: 60,
    fontFamily: 'Helvetica-Bold',
  },
  partyValue: {
    flex: 1,
  },
  table: {
    width: '100%',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: BORDER,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: WHITE,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  th: {
    padding: 4,
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: BLACK,
    borderRightWidth: 0.5,
    borderRightColor: BORDER,
    textAlign: 'center',
  },
  td: {
    padding: 4,
    fontSize: 7,
    borderRightWidth: 0.5,
    borderRightColor: BORDER,
  },
  tdLast: {
    borderRightWidth: 0,
    borderRightColor: 'transparent',
  },
  thLast: {
    borderRightWidth: 0,
    borderRightColor: 'transparent',
  },
  // Column widths — CGST mode: 18+155+40+30+28+44+48+35+38+35+38+46 = 555pt
  //                  IGST mode: 18+155+40+30+28+44+48+72+72+48       = 555pt
  colSr:     { width: 18, textAlign: 'center' },
  colProd:   { width: 155, textAlign: 'left' },
  colHsn:    { width: 40, textAlign: 'center' },
  colQty:    { width: 30, textAlign: 'center' },
  colUnit:   { width: 28, textAlign: 'center' },
  colRate:   { width: 44, textAlign: 'center' },
  colTax:    { width: 48, textAlign: 'center' },
  colCgstP:  { width: 35, textAlign: 'center' },
  colCgstA:  { width: 38, textAlign: 'center' },
  colSgstP:  { width: 35, textAlign: 'center' },
  colSgstA:  { width: 38, textAlign: 'center' },
  colIgstP:  { width: 72, textAlign: 'center' },
  colIgstA:  { width: 72, textAlign: 'center' },
  colTot:    { width: 46, textAlign: 'center' },
  productMeta: {
    fontSize: 5,
    color: '#666666',
    marginTop: 1,
  },
  midSection: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  midLeft: {
    flex: 1,
    paddingRight: 6,
  },
  midRight: {
    width: 160,
  },
  sectionLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  amountWords: {
    fontSize: 6,
    marginBottom: 4,
    lineHeight: 1.3,
  },
  bankBox: {
    borderWidth: 1,
    borderColor: BORDER,
    padding: 4,
  },
  bankRow: {
    flexDirection: 'row',
    marginBottom: 1,
    fontSize: 6,
  },
  bankLabel: {
    width: 48,
    fontFamily: 'Helvetica-Bold',
  },
  bankValue: {
    flex: 1,
  },
  totalsBox: {
    borderWidth: 1,
    borderColor: BORDER,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 2,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    fontSize: 7,
  },
  totalsRowLast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 3,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: BLACK,
  },
  bottomSection: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  termsBox: {
    flex: 1,
    marginRight: 6,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 4,
  },
  termsTitle: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 2,
    marginBottom: 3,
  },
  termsText: {
    fontSize: 7,
    lineHeight: 1.3,
  },
  sigBox: {
    width: 140,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 4,
    alignItems: 'center',
  },
  sigFor: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  sigLine: {
    borderTopWidth: 0.5,
    borderTopColor: BLACK,
    width: 80,
    marginTop: 16,
    marginBottom: 2,
  },
  sigName: {
    fontSize: 6,
    fontFamily: 'Helvetica-Bold',
  },
  sigTitle: {
    fontSize: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  footerRight: {
    fontSize: 6,
    textAlign: 'right',
  },
  disclaimer: {
    fontSize: 6,
    fontFamily: 'Helvetica-Bold',
    color: BLACK,
    textAlign: 'center',
    marginBottom: 3,
    padding: 2,
    borderWidth: 0.5,
    borderColor: BORDER,
  },
  storageFooter: {
    fontSize: 6,
    color: DARK_GREY,
    textAlign: 'center',
    marginBottom: 2,
  },
});

export const QuotationDocument: React.FC<{ data: QuotationPDFData }> = ({ data }) => {
  const { companySettings } = data;

  return (
    <Document>
      <Page size="A4" style={styles.page} wrap>
        {/* === HEADER === */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              src={
                data.companySettings.logoUrl ||
                `file://${LOCAL_LOGO_PATH}`
              }
              style={styles.logo}
            />
          </View>
          <View style={styles.headerCenter}>
            <Text style={styles.companyName}>{companySettings.legalName || companySettings.name}</Text>
            <Text style={styles.companyDetail}>
              {companySettings.address}
              {companySettings.addressLine2 ? `, ${companySettings.addressLine2}` : ''}
            </Text>
            <Text style={styles.companyDetail}>
              {companySettings.city}, {companySettings.state} - {companySettings.pincode}
            </Text>
            <Text style={styles.companyDetail}>
              Phone: {companySettings.phone} | Email: {companySettings.email}
              {companySettings.website ? ` | Web: ${companySettings.website}` : ''}
            </Text>
            <Text style={styles.companyGstin}>GSTIN: {companySettings.gstin}</Text>
            {companySettings.fssaiNo && (
              <Text style={styles.companyDetail}>FSSAI Lic. No.: {companySettings.fssaiNo}</Text>
            )}
            {companySettings.dlNo && (
              <Text style={styles.dlLine}>DL No.: {companySettings.dlNo}</Text>
            )}
            {(companySettings.certifications || 'WHO-GMP Certified | ISO 9001:2015 | FSSAI Licensed | ZED Certified') && (
              <Text style={styles.certLine}>
                {companySettings.certifications || 'WHO-GMP Certified | ISO 9001:2015 | FSSAI Licensed | ZED Certified'}
              </Text>
            )}
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.docTitle}>QUOTATION</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Quote No.</Text>
              <Text style={styles.metaValue}>: {data.quotationNumber}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Date</Text>
              <Text style={styles.metaValue}>: {formatDate(data.quotationDate)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Valid Until</Text>
              <Text style={styles.metaValue}>: {formatDate(data.validUntil)}</Text>
            </View>
            {data.placeOfSupply && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Place of Supply</Text>
                <Text style={styles.metaValue}>
                  : {data.placeOfSupply}{STATE_NAME[data.placeOfSupply] ? ` - ${STATE_NAME[data.placeOfSupply]}` : ''}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* === PARTY BOX === */}
        <View style={styles.partyBox}>
          <Text style={styles.partyTitle}>Details of Customer</Text>
          <Text style={{ fontSize: 7, fontFamily: 'Helvetica-Bold', marginBottom: 2 }}>
            M/S {data.customer.name}
          </Text>
          <Text style={{ fontSize: 7, marginBottom: 2 }}>
            {[data.customer.address, data.customer.city, data.customer.state, data.customer.pincode]
              .filter(Boolean)
              .join(', ')}
          </Text>
          {data.customer.gstin && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>GSTIN</Text>
              <Text style={styles.partyValue}>: {data.customer.gstin}</Text>
            </View>
          )}
          {data.customer.pan && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>PAN</Text>
              <Text style={styles.partyValue}>: {data.customer.pan}</Text>
            </View>
          )}
          {data.customer.state && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>State / Code</Text>
              <Text style={styles.partyValue}>
                : {data.customer.state}{STATE_CODE[data.customer.state] ? ` / ${STATE_CODE[data.customer.state]}` : ''}
              </Text>
            </View>
          )}
          {data.customer.phone && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>Contact</Text>
              <Text style={styles.partyValue}>: {data.customer.phone}</Text>
            </View>
          )}
        </View>

        {/* === ITEMS TABLE === */}
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.th, styles.colSr]}>Sr. No.</Text>
            <Text style={[styles.th, styles.colProd]}>Product Name</Text>
            <Text style={[styles.th, styles.colHsn]}>HSN</Text>
            <Text style={[styles.th, styles.colQty]}>Qty</Text>
            <Text style={[styles.th, styles.colUnit]}>Unit</Text>
            <Text style={[styles.th, styles.colRate]}>Rate</Text>
            <Text style={[styles.th, styles.colTax]}>Value</Text>
            {data.isIntraState ? (
              <>
                <Text style={[styles.th, styles.colCgstP]}>CGST %</Text>
                <Text style={[styles.th, styles.colCgstA]}>CGST Amt</Text>
                <Text style={[styles.th, styles.colSgstP]}>SGST %</Text>
                <Text style={[styles.th, styles.colSgstA]}>SGST Amt</Text>
              </>
            ) : (
              <>
                <Text style={[styles.th, styles.colIgstP]}>IGST %</Text>
                <Text style={[styles.th, styles.colIgstA]}>IGST Amt</Text>
              </>
            )}
            <Text style={[styles.th, styles.colTot, styles.thLast]}>Total</Text>
          </View>

          {data.items.map((item, idx) => (
            <View key={item.id} style={styles.tableRow} wrap={false}>
              <Text style={[styles.td, styles.colSr]}>{idx + 1}</Text>
              <View style={[styles.td, styles.colProd]}>
                <Text>{item.productName}</Text>
                {item.spec && <Text style={styles.productMeta}>Spec: {item.spec}</Text>}
                {item.make && <Text style={styles.productMeta}>Make: {item.make}</Text>}
              </View>
              <Text style={[styles.td, styles.colHsn]}>{item.hsnCode || '-'}</Text>
              <Text style={[styles.td, styles.colQty]}>
                {Number.isInteger(item.quantity) ? item.quantity : item.quantity.toFixed(2)}
              </Text>
              <Text style={[styles.td, styles.colUnit]}>{item.unit}</Text>
              <Text style={[styles.td, styles.colRate]}>{inr(item.unitPrice)}</Text>
              <Text style={[styles.td, styles.colTax]}>{inr(item.taxableValue ?? 0)}</Text>
              {data.isIntraState ? (
                <>
                  <Text style={[styles.td, styles.colCgstP]}>{(item.gstRate / 2).toFixed(2)}</Text>
                  <Text style={[styles.td, styles.colCgstA]}>{inr(item.cgstAmount)}</Text>
                  <Text style={[styles.td, styles.colSgstP]}>{(item.gstRate / 2).toFixed(2)}</Text>
                  <Text style={[styles.td, styles.colSgstA]}>{inr(item.sgstAmount)}</Text>
                </>
              ) : (
                <>
                  <Text style={[styles.td, styles.colIgstP]}>{item.gstRate.toFixed(2)}</Text>
                  <Text style={[styles.td, styles.colIgstA]}>{inr(item.igstAmount)}</Text>
                </>
              )}
              <Text style={[styles.td, styles.colTot, styles.tdLast]}>
                {inr((item.taxableValue ?? 0) + (data.isIntraState ? item.cgstAmount + item.sgstAmount : item.igstAmount))}
              </Text>
            </View>
          ))}
        </View>

        {/* === MID SECTION === */}
        <View style={styles.midSection}>
          <View style={styles.midLeft}>
            <Text style={styles.sectionLabel}>Amount in Words:</Text>
            <Text style={styles.amountWords}>{amountToWordsOnly(data.totalValue)}</Text>
          </View>

          <View style={styles.midRight}>
            <View style={styles.totalsBox}>
              <View style={styles.totalsRow}>
                <Text>Gross Taxable Amount</Text>
                <Text>{inr(data.subtotal)}</Text>
              </View>

              {data.discount && data.discount > 0 && (
                <View style={styles.totalsRow}>
                  <Text>Less: Discount</Text>
                  <Text>({inr(data.discount)})</Text>
                </View>
              )}

              {data.discount && data.discount > 0 && (
                <View style={styles.totalsRow}>
                  <Text>Net Taxable Amount</Text>
                  <Text>{inr(data.subtotal - data.discount)}</Text>
                </View>
              )}

              {data.isIntraState ? (
                <>
                  <View style={styles.totalsRow}>
                    <Text>Add: CGST</Text>
                    <Text>{inr(data.cgstAmount)}</Text>
                  </View>
                  <View style={styles.totalsRow}>
                    <Text>Add: SGST</Text>
                    <Text>{inr(data.sgstAmount)}</Text>
                  </View>
                </>
              ) : (
                <View style={styles.totalsRow}>
                  <Text>Add: IGST</Text>
                  <Text>{inr(data.igstAmount)}</Text>
                </View>
              )}

              {data.shippingCost && data.shippingCost > 0 && (
                <View style={styles.totalsRow}>
                  <Text>Add: Shipping</Text>
                  <Text>{inr(data.shippingCost)}</Text>
                </View>
              )}

              <View style={styles.totalsRowLast}>
                <Text>Total Quotation Value</Text>
                <Text>{inr(data.totalValue)}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* === BOTTOM SECTION === */}
        <View style={styles.bottomSection} wrap={false}>
          <View style={styles.termsBox}>
            <Text style={styles.termsTitle}>Terms & Conditions</Text>
            {companySettings.quotationTermsConditions && companySettings.quotationTermsConditions.length > 0 ? (
              <Text style={styles.termsText}>
                {companySettings.quotationTermsConditions.map((t) => `${t.id}. ${t.text}`).join('\n')}
              </Text>
            ) : (
              <Text style={styles.termsText}>
                1. Prices valid until stated expiry date.{'\n'}
                2. MOQ and lead time as per discussion.{'\n'}
                3. Subject to local jurisdiction.
              </Text>
            )}
          </View>

          <View style={styles.sigBox}>
            <Text style={styles.sigFor}>For {(companySettings.legalName || companySettings.name).toUpperCase()}</Text>
            <View style={styles.sigLine} />
            <Text style={styles.sigName}>{companySettings.authorizedSignatoryName || 'Authorized Signatory'}</Text>
            <Text style={styles.sigTitle}>{companySettings.authorizedSignatoryTitle || ''}</Text>
          </View>
        </View>

        {/* === DISCLAIMERS === */}
        <Text style={styles.disclaimer} fixed>
          {companySettings.disclaimerText || 'NUTRACEUTICAL SUPPLEMENT — NOT FOR MEDICINAL USE. STORE IN A COOL, DRY PLACE AWAY FROM DIRECT SUNLIGHT.'}
        </Text>
        <Text style={styles.storageFooter} fixed>
          Storage: Keep below 25°C in a dry place. Protect from moisture and light.
        </Text>

        {/* === FOOTER === */}
        <View style={styles.footer} fixed>
          <Text>E. & O.E. — Errors and Omissions Excepted</Text>
          <Text
            style={styles.footerRight}
            render={({ pageNumber, totalPages }) => `This quotation is not a tax invoice. | Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export default QuotationDocument;
