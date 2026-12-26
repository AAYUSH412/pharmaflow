import React from 'react';
import path from 'path';
import { fileURLToPath } from 'url';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';

import { PurchaseOrderPDFData } from './types';
import { formatDate, inr, amountToWordsOnly } from './utils/formats';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_LOGO_PATH = path.resolve(__dirname, '../logo/logo.png');

const BLACK = '#000000';
const DARK_GREY = '#333333';
const BORDER = '#000000';
const WHITE = '#FFFFFF';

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
  colSr:     { width: 18, textAlign: 'center' },
  colProd:   { width: 165, textAlign: 'left' },
  colHsn:    { width: 40, textAlign: 'center' },
  colQty:    { width: 42, textAlign: 'center' },
  colRate:   { width: 44, textAlign: 'center' },
  colTax:    { width: 48, textAlign: 'center' },
  colCgstP:  { width: 35, textAlign: 'center' },
  colCgstA:  { width: 44, textAlign: 'center' },
  colSgstP:  { width: 35, textAlign: 'center' },
  colSgstA:  { width: 44, textAlign: 'center' },
  colIgstP:  { width: 79, textAlign: 'center' },
  colIgstA:  { width: 79, textAlign: 'center' },
  colTot:    { width: 40, textAlign: 'center' },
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

export const PurchaseOrderDocument: React.FC<{ data: PurchaseOrderPDFData }> = ({ data }) => {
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
            <Text style={styles.docTitle}>PURCHASE ORDER</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>PO No.</Text>
              <Text style={styles.metaValue}>: {data.poNumber}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Date</Text>
              <Text style={styles.metaValue}>: {formatDate(data.poDate)}</Text>
            </View>
            {data.expectedDate && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Expected By</Text>
                <Text style={styles.metaValue}>: {formatDate(data.expectedDate)}</Text>
              </View>
            )}
            {data.placeOfSupply && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Place of Supply</Text>
                <Text style={styles.metaValue}>: {data.placeOfSupply}</Text>
              </View>
            )}
          </View>
        </View>

        {/* === PARTY BOX === */}
        <View style={styles.partyBox}>
          <Text style={styles.partyTitle}>Details of Supplier</Text>
          <Text style={{ fontSize: 7, fontFamily: 'Helvetica-Bold', marginBottom: 2 }}>
            M/S {data.supplier.name}
          </Text>
          <Text style={{ fontSize: 7, marginBottom: 2 }}>
            {[data.supplier.address, data.supplier.city, data.supplier.state, data.supplier.pincode]
              .filter(Boolean)
              .join(', ')}
          </Text>
          {data.supplier.gstin && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>GSTIN</Text>
              <Text style={styles.partyValue}>: {data.supplier.gstin}</Text>
            </View>
          )}
          {data.supplier.pan && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>PAN</Text>
              <Text style={styles.partyValue}>: {data.supplier.pan}</Text>
            </View>
          )}
          {data.supplier.state && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>State / Code</Text>
              <Text style={styles.partyValue}>: {data.supplier.state}</Text>
            </View>
          )}
          {data.supplier.phone && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>Contact</Text>
              <Text style={styles.partyValue}>: {data.supplier.phone}</Text>
            </View>
          )}
          {data.supplier.email && (
            <View style={styles.partyRow}>
              <Text style={styles.partyLabel}>Email</Text>
              <Text style={styles.partyValue}>: {data.supplier.email}</Text>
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
            <Text style={[styles.th, styles.colRate]}>Rate</Text>
            <Text style={[styles.th, styles.colTax]}>Taxable Val</Text>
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
                {Number.isInteger(item.quantity) ? item.quantity : item.quantity.toFixed(2)} {item.unit}
              </Text>
              <Text style={[styles.td, styles.colRate]}>{inr(item.unitPrice)}</Text>
              <Text style={[styles.td, styles.colTax]}>{inr(item.taxableValue)}</Text>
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
                {inr(item.taxableValue + (data.isIntraState ? item.cgstAmount + item.sgstAmount : item.igstAmount))}
              </Text>
            </View>
          ))}
        </View>

        {/* === MID SECTION === */}
        <View style={styles.midSection}>
          <View style={styles.midLeft}>
            {data.paymentTerm && (
              <>
                <Text style={styles.sectionLabel}>Payment Terms:</Text>
                <Text style={styles.amountWords}>{data.paymentTerm}</Text>
              </>
            )}
            {data.remark && (
              <>
                <Text style={styles.sectionLabel}>Remarks:</Text>
                <Text style={styles.amountWords}>{data.remark}</Text>
              </>
            )}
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
                <Text>Total Amount After Tax</Text>
                <Text>{inr(data.totalAmount)}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* === BOTTOM SECTION === */}
        <View style={styles.bottomSection} wrap={false}>
          <View style={styles.termsBox}>
            <Text style={styles.termsTitle}>Terms & Conditions</Text>
            {companySettings.poTermsConditions && companySettings.poTermsConditions.length > 0 ? (
              <Text style={styles.termsText}>
                {companySettings.poTermsConditions.map((t) => `${t.id}. ${t.text}`).join('\n')}
              </Text>
            ) : (
              <Text style={styles.termsText}>1. Delivery as per agreed schedule.\n2. COA and test reports mandatory.\n3. Subject to local jurisdiction.</Text>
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
            render={({ pageNumber, totalPages }) => `This is a computer generated PO. | Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export default PurchaseOrderDocument;
