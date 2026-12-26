/**
 * PharmaFlow demo seed.
 *
 *   bun run db:seed            (from packages/database, uses .env.local)
 *
 * WIPES EVERY TABLE and loads a fictional company with realistic, fully fake data:
 * users for every role, customers, suppliers, raw materials, formulations, products,
 * equipment, batches, inquiries, quotations, purchase orders, invoices and payments.
 * All names, GSTINs, phone numbers and addresses are invented.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Demo@12345';
const COMPANY_STATE_CODE = '24'; // Gujarat

// ─── helpers ────────────────────────────────────────────────────────────────

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysAhead = (n: number) => new Date(Date.now() + n * DAY);
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Indian financial year ("26-27") for a date — April to March. */
function fy(date: Date): string {
  const y = date.getFullYear();
  const start = date.getMonth() >= 3 ? y : y - 1;
  return `${String(start - 2000).padStart(2, '0')}-${String(start + 1 - 2000).padStart(2, '0')}`;
}

const counters = new Map<string, number>();
function nextNumber(prefix: string, date: Date, len = 5): string {
  const key = `${prefix}|${fy(date)}`;
  const seq = (counters.get(key) ?? 0) + 1;
  counters.set(key, seq);
  return `${prefix}/${fy(date)}/${String(seq).padStart(len, '0')}`;
}

interface LineInput {
  name: string;
  qty: number;
  unit: string;
  price: number;
  gst: number;
  hsn?: string;
  spec?: string;
}

/** GST maths identical to the API (utils/gst-calculator.ts). */
function lines(items: LineInput[], intra: boolean) {
  const out = items.map((i) => {
    const taxable = r2(i.qty * i.price);
    const cgst = intra ? r2((taxable * i.gst) / 200) : 0;
    const sgst = intra ? r2((taxable * i.gst) / 200) : 0;
    const igst = intra ? 0 : r2((taxable * i.gst) / 100);
    return {
      productName: i.name,
      quantity: i.qty,
      unit: i.unit,
      unitPrice: i.price,
      gstRate: i.gst,
      hsnCode: i.hsn,
      spec: i.spec,
      taxableValue: taxable,
      cgstAmount: cgst,
      sgstAmount: sgst,
      igstAmount: igst,
      amount: r2(taxable + cgst + sgst + igst),
    };
  });
  const subtotal = r2(out.reduce((s, l) => s + l.taxableValue, 0));
  const cgst = r2(out.reduce((s, l) => s + l.cgstAmount, 0));
  const sgst = r2(out.reduce((s, l) => s + l.sgstAmount, 0));
  const igst = r2(out.reduce((s, l) => s + l.igstAmount, 0));
  const gst = r2(cgst + sgst + igst);
  const raw = r2(subtotal + gst);
  const total = Math.round(raw);
  return { items: out, subtotal, cgst, sgst, igst, gst, raw, total, rounding: r2(total - raw) };
}

const stateCodeOf = (gstin?: string | null) => (gstin ? gstin.slice(0, 2) : undefined);

// ─── wipe ───────────────────────────────────────────────────────────────────

async function wipe() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

// ─── seed ───────────────────────────────────────────────────────────────────

async function main() {
  console.log('Wiping existing data…');
  await wipe();

  // Company ------------------------------------------------------------------
  console.log('Company settings…');
  await prisma.companySettings.create({
    data: {
      name: 'AAROGYA LIFE SCIENCES',
      legalName: 'Aarogya Life Sciences Private Limited',
      tagline: 'Science-backed wellness',
      address: 'Plot 118, GIDC Industrial Estate',
      addressLine2: 'Phase 2, Vatva',
      city: 'Ahmedabad',
      state: 'Gujarat',
      stateCode: COMPANY_STATE_CODE,
      pincode: '382445',
      phone: '+91 79000 11122',
      email: 'hello@aarogya-demo.example',
      website: 'https://aarogya-demo.example',
      gstin: '24AAKCA1234F1Z8',
      fssaiNo: '10019022000123',
      pan: 'AAKCA1234F',
      dlNo: 'GJ/AHD/DEMO/2024/0042',
      bankName: 'Demo Bank of India',
      bankAccountName: 'AAROGYA LIFE SCIENCES PRIVATE LIMITED',
      bankAccount: '000111222333',
      bankIfsc: 'DEMO0001234',
      bankBranch: 'Vatva GIDC',
      bankAccountType: 'Current',
      upiId: 'aarogya@demobank',
      factoryAddress: 'Plot 118, GIDC Industrial Estate',
      factoryAddressLine2: 'Phase 2, Vatva',
      factoryCity: 'Ahmedabad',
      factoryState: 'Gujarat',
      factoryPincode: '382445',
      factoryPhone: '+91 79000 11123',
      factoryEmail: 'factory@aarogya-demo.example',
      authorizedSignatoryName: 'Riya Mehta',
      defaultPaymentTerms: '50% ADVANCE, BALANCE BEFORE DISPATCH',
      defaultDeliveryTerms: 'Ex-Works, Ahmedabad',
      defaultJurisdiction: 'SUBJECT TO AHMEDABAD JURISDICTION ONLY.',
      certifications: 'WHO-GMP · ISO 9001:2015 · FSSAI Licensed',
      workingHours: 'Mon-Sat: 9:30 AM - 6:30 PM',
      termsConditions: [
        { id: 1, text: 'Prices are ex-works and exclusive of freight unless stated.' },
        { id: 2, text: 'Payment as per agreed terms; interest @18% p.a. on overdue amounts.' },
        { id: 3, text: 'Goods once dispatched will not be taken back.' },
        { id: 4, text: 'Subject to Ahmedabad jurisdiction only.' },
      ],
    },
  });

  await prisma.fiscalYear.create({ data: { year: fy(new Date()) } });

  // Users --------------------------------------------------------------------
  console.log('Users…');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const userDefs = [
    { email: 'admin@pharmaflow.demo', firstName: 'Riya', lastName: 'Mehta', role: 'ADMIN' },
    { email: 'sales@pharmaflow.demo', firstName: 'Arjun', lastName: 'Shah', role: 'SALES' },
    { email: 'production@pharmaflow.demo', firstName: 'Kavya', lastName: 'Iyer', role: 'PRODUCTION' },
    { email: 'accounts@pharmaflow.demo', firstName: 'Neel', lastName: 'Desai', role: 'ACCOUNTS' },
    { email: 'viewer@pharmaflow.demo', firstName: 'Tara', lastName: 'Joshi', role: 'VIEWER' },
  ] as const;
  const users: Record<string, string> = {};
  for (const u of userDefs) {
    const created = await prisma.user.create({ data: { ...u, passwordHash } });
    users[u.role] = created.id;
  }

  // Suppliers ----------------------------------------------------------------
  console.log('Suppliers…');
  const supplierDefs = [
    { name: 'Vedic Botanicals Pvt Ltd', contactPerson: 'Mahesh Rao', city: 'Bengaluru', state: 'Karnataka', gstin: '29AABCV1111A1Z5', pincode: '560058', rating: 5 },
    { name: 'NutriChem Ingredients LLP', contactPerson: 'Pooja Nair', city: 'Mumbai', state: 'Maharashtra', gstin: '27AAFFN2222B1Z3', pincode: '400072', rating: 4 },
    { name: 'Gujarat Excipients Co.', contactPerson: 'Hitesh Parmar', city: 'Vadodara', state: 'Gujarat', gstin: '24AAGFG3333C1Z1', pincode: '390010', rating: 4 },
    { name: 'CapsuTech Shells Ltd', contactPerson: 'Sanjay Gupta', city: 'Hyderabad', state: 'Telangana', gstin: '36AACCC4444D1Z9', pincode: '500032', rating: 5 },
    { name: 'PackRight Solutions', contactPerson: 'Anita Verma', city: 'Ahmedabad', state: 'Gujarat', gstin: '24AAHFP5555E1Z7', pincode: '382330', rating: 3 },
  ];
  const suppliers = [];
  for (const [i, s] of supplierDefs.entries()) {
    suppliers.push(
      await prisma.supplier.create({
        data: {
          ...s,
          email: `orders@${s.name.split(' ')[0]!.toLowerCase()}-demo.example`,
          phone: `+91 98${String(10000000 + i * 1111111).slice(0, 8)}`,
          address: `Unit ${12 + i}, Industrial Area`,
          paymentTerms: [30, 45, 15, 30, 7][i],
          creditLimit: [500000, 300000, 200000, 400000, 100000][i],
          createdAt: daysAgo(200 - i * 5),
        },
      })
    );
  }
  const [vedic, nutrichem, gujExc, capsutech, packright] = suppliers as [
    (typeof suppliers)[0], (typeof suppliers)[0], (typeof suppliers)[0], (typeof suppliers)[0], (typeof suppliers)[0],
  ];

  // Customers ----------------------------------------------------------------
  console.log('Customers…');
  const customerDefs = [
    { name: 'HealthKart Wellness Pvt Ltd', contactPerson: 'Rohit Malhotra', city: 'Gurugram', state: 'Haryana', gstin: '06AABCH6666F1Z2', pincode: '122002', customerType: 'DISTRIBUTOR', creditLimit: 1500000 },
    { name: 'Sanjivani Pharma Distributors', contactPerson: 'Meera Kulkarni', city: 'Pune', state: 'Maharashtra', gstin: '27AAFCS7777G1Z6', pincode: '411014', customerType: 'DISTRIBUTOR', creditLimit: 800000 },
    { name: 'GreenLeaf Nutrition', contactPerson: 'Vikram Solanki', city: 'Surendranagar', state: 'Gujarat', gstin: '24AAJFG8888H1Z4', pincode: '363001', customerType: 'REGULAR', creditLimit: 400000 },
    { name: 'FitFuel Brands LLP', contactPerson: 'Sneha Reddy', city: 'Chennai', state: 'Tamil Nadu', gstin: '33AAKFF9999J1Z8', pincode: '600096', customerType: 'REGULAR', creditLimit: 600000 },
    { name: 'MediCare Retail Chain', contactPerson: 'Imran Qureshi', city: 'Ahmedabad', state: 'Gujarat', gstin: '24AALCM1212K1Z0', pincode: '380015', customerType: 'RETAILER', creditLimit: 250000 },
    { name: 'Himalaya Herbs Export House', contactPerson: 'Daniel Fernandes', city: 'Kochi', state: 'Kerala', gstin: '32AAMCH3434L1Z5', pincode: '682030', customerType: 'EXPORT', creditLimit: 1000000 },
  ] as const;
  const customers = [];
  for (const [i, c] of customerDefs.entries()) {
    customers.push(
      await prisma.customer.create({
        data: {
          ...c,
          email: `purchase@${c.name.split(' ')[0]!.toLowerCase()}-demo.example`,
          phone: `+91 97${String(20000000 + i * 1234567).slice(0, 8)}`,
          address: `${101 + i * 7}, Business Park`,
          paymentTerms: [45, 30, 15, 30, 7, 60][i],
          drugLicenseNo: `DL-DEMO-${1000 + i}`,
          rating: [5, 4, 4, 3, 4, 5][i],
          createdAt: daysAgo(190 - i * 6),
        },
      })
    );
  }

  // Raw materials ------------------------------------------------------------
  console.log('Raw materials…');
  const rmDefs = [
    { name: 'Ashwagandha Root Extract 5%', category: 'Herbal Extract', unit: 'kg', price: 1850, stock: 120, min: 50, gst: 18, hsn: '13021990', supplier: vedic },
    { name: 'Vitamin C (Ascorbic Acid)', category: 'Vitamin', unit: 'kg', price: 720, stock: 260, min: 100, gst: 18, hsn: '29362700', supplier: nutrichem },
    { name: 'Vitamin D3 100 CWS', category: 'Vitamin', unit: 'kg', price: 4200, stock: 18, min: 20, gst: 18, hsn: '29362990', supplier: nutrichem },
    { name: 'Zinc Gluconate', category: 'Mineral', unit: 'kg', price: 960, stock: 75, min: 30, gst: 18, hsn: '29181600', supplier: nutrichem },
    { name: 'Omega-3 Fish Oil 18/12', category: 'Oil', unit: 'kg', price: 1350, stock: 210, min: 80, gst: 5, hsn: '15042020', supplier: nutrichem },
    { name: 'Microcrystalline Cellulose PH102', category: 'Excipient', unit: 'kg', price: 210, stock: 540, min: 200, gst: 18, hsn: '39129090', supplier: gujExc },
    { name: 'Magnesium Stearate', category: 'Excipient', unit: 'kg', price: 340, stock: 40, min: 25, gst: 18, hsn: '29157030', supplier: gujExc },
    { name: 'Turmeric Extract 95% Curcuminoids', category: 'Herbal Extract', unit: 'kg', price: 2650, stock: 9, min: 25, gst: 18, hsn: '13021990', supplier: vedic },
    { name: 'HPMC Capsule Shell Size 0', category: 'Capsule Shell', unit: 'pcs', price: 0.45, stock: 350000, min: 100000, gst: 18, hsn: '96020010', supplier: capsutech },
    { name: 'HDPE Bottle 120cc with Cap', category: 'Packaging', unit: 'pcs', price: 6.5, stock: 22000, min: 10000, gst: 18, hsn: '39233090', supplier: packright },
  ];
  const rms = [];
  for (const [i, m] of rmDefs.entries()) {
    const created = await prisma.rawMaterial.create({
      data: {
        name: m.name,
        code: nextNumber('RM', daysAgo(180), 4),
        category: m.category,
        unit: m.unit,
        unitPrice: m.price,
        currentStock: m.stock,
        minStockLevel: m.min,
        maxStockLevel: m.min * 6,
        defaultGstRate: m.gst,
        hsnCode: m.hsn,
        supplierId: m.supplier.id,
        shelfLife: 24,
        storageConditions: 'Store below 25°C in a dry place',
        createdAt: daysAgo(180 - i),
      },
    });
    rms.push(created);
    await prisma.supplierRateCard.create({
      data: {
        supplierId: m.supplier.id,
        rawMaterialId: created.id,
        unitPrice: m.price,
        unit: m.unit,
        moq: m.unit === 'pcs' ? 50000 : 25,
        leadTimeDays: 7 + (i % 3) * 7,
        validFrom: daysAgo(150),
        validUntil: daysAhead(180),
      },
    });
    await prisma.stockMovement.create({
      data: {
        rawMaterialId: created.id,
        type: 'IN_PURCHASE',
        quantity: m.stock,
        unit: m.unit,
        reference: 'Opening stock',
        createdAt: daysAgo(170),
      },
    });
  }
  const rm = (name: string) => rms.find((x) => x.name.startsWith(name))!;

  // Formulations -------------------------------------------------------------
  console.log('Formulations…');
  const formulationDefs = [
    {
      name: 'Ashwagandha 500mg Capsules',
      category: 'Capsule',
      ingredients: [['Ashwagandha', 50, 'kg'], ['Microcrystalline', 8, 'kg'], ['Magnesium', 0.5, 'kg'], ['HPMC', 100000, 'pcs']] as const,
    },
    {
      name: 'Vitamin C + Zinc Tablets',
      category: 'Tablet',
      ingredients: [['Vitamin C', 50, 'kg'], ['Zinc', 5, 'kg'], ['Microcrystalline', 20, 'kg'], ['Magnesium', 1, 'kg']] as const,
    },
    {
      name: 'Vitamin D3 2000 IU Tablets',
      category: 'Tablet',
      ingredients: [['Vitamin D3', 2, 'kg'], ['Microcrystalline', 30, 'kg'], ['Magnesium', 0.5, 'kg']] as const,
    },
    {
      name: 'Turmeric Curcumin 500mg Capsules',
      category: 'Capsule',
      ingredients: [['Turmeric', 50, 'kg'], ['Microcrystalline', 6, 'kg'], ['HPMC', 100000, 'pcs']] as const,
    },
  ];
  const formulations = [];
  for (const [i, f] of formulationDefs.entries()) {
    formulations.push(
      await prisma.formulation.create({
        data: {
          name: f.name,
          code: nextNumber('FM', daysAgo(160), 4),
          category: f.category,
          status: i < 3 ? 'APPROVED' : 'DRAFT',
          minBatchSize: 50000,
          maxBatchSize: 300000,
          yieldPercentage: 97,
          instructions: 'Sift, blend for 15 min, lubricate, then compress / fill. In-process checks every 30 min.',
          qualityCriteria: 'Assay 95–105%, disintegration < 30 min, moisture < 5%.',
          createdAt: daysAgo(160 - i),
          ingredients: {
            create: f.ingredients.map(([n, q, u]) => ({ rawMaterialId: rm(n).id, quantity: q, unit: u })),
          },
        },
        include: { ingredients: true },
      })
    );
  }

  // Products -----------------------------------------------------------------
  console.log('Products…');
  const productDefs = [
    { name: 'Ashwagandha 500mg (60 caps)', brandName: 'CalmRoot', dosageForm: 'CAPSULE', price: 185, unit: 'Bottle', hsn: '21069099', gst: 18, f: 0, c: 0 },
    { name: 'Vitamin C 1000mg + Zinc (30 tabs)', brandName: 'ImmunoMax', dosageForm: 'TABLET', price: 120, unit: 'Strip', hsn: '21069099', gst: 18, f: 1, c: 1 },
    { name: 'Vitamin D3 2000 IU (60 tabs)', brandName: 'SunDose', dosageForm: 'TABLET', price: 140, unit: 'Bottle', hsn: '21069099', gst: 18, f: 2, c: 3 },
    { name: 'Turmeric Curcumin 500mg (60 caps)', brandName: 'GoldenFlex', dosageForm: 'CAPSULE', price: 210, unit: 'Bottle', hsn: '21069099', gst: 18, f: 3, c: 2 },
    { name: 'Omega-3 1000mg Softgels (60)', brandName: 'CardioPure', dosageForm: 'SOFTGEL', price: 260, unit: 'Bottle', hsn: '21069099', gst: 18, f: null, c: 5 },
  ] as const;
  const products = [];
  for (const [i, p] of productDefs.entries()) {
    products.push(
      await prisma.product.create({
        data: {
          name: p.name,
          code: `PROD-${String(i + 1).padStart(4, '0')}`,
          brandName: p.brandName,
          therapeuticCategory: 'Nutraceutical',
          dosageForm: p.dosageForm,
          sellingPrice: p.price,
          unit: p.unit,
          packSize: p.name.match(/\((.+)\)/)?.[1],
          hsnCode: p.hsn,
          defaultGstRate: p.gst,
          shelfLife: 24,
          storageConditions: 'Store below 30°C, away from direct sunlight',
          fssaiApprovalNo: '10019022000123',
          formulationId: p.f === null ? null : formulations[p.f]!.id,
          customerId: customers[p.c]!.id,
          createdAt: daysAgo(150 - i),
        },
      })
    );
  }

  // Equipment ----------------------------------------------------------------
  console.log('Equipment…');
  const equipmentDefs = [
    { name: 'Rotary Tablet Press 27-Station', type: 'TABLET_PRESS', capacity: 120000, unit: 'tabs/hr', location: 'Compression Hall A', status: 'OPERATIONAL', q: 'FULLY_QUALIFIED' },
    { name: 'Automatic Capsule Filler', type: 'CAPSULE_FILLING', capacity: 60000, unit: 'caps/hr', location: 'Encapsulation Room', status: 'OPERATIONAL', q: 'FULLY_QUALIFIED' },
    { name: 'Octagonal Blender 500L', type: 'BLENDER', capacity: 500, unit: 'L', location: 'Granulation Area', status: 'OPERATIONAL', q: 'PQ_DONE' },
    { name: 'Auto Coater 48"', type: 'COATING_MACHINE', capacity: 150, unit: 'kg', location: 'Coating Room', status: 'UNDER_MAINTENANCE', q: 'OQ_DONE' },
    { name: 'Blister Packing Machine', type: 'BLISTER_PACKING', capacity: 200, unit: 'blisters/min', location: 'Packing Hall', status: 'OPERATIONAL', q: 'FULLY_QUALIFIED' },
    { name: 'HPLC System', type: 'HPLC', capacity: null, unit: null, location: 'QC Lab', status: 'OPERATIONAL', q: 'FULLY_QUALIFIED' },
  ] as const;
  const equipment = [];
  for (const [i, { q, ...e }] of equipmentDefs.entries()) {
    equipment.push(
      await prisma.equipment.create({
        data: {
          ...e,
          qualificationStatus: q,
          code: `EQP-${String(i + 1).padStart(4, '0')}`,
          lastCalibratedAt: daysAgo(60 + i * 10),
          nextCalibrationDue: daysAhead(i === 5 ? 5 : 120 - i * 10), // HPLC due soon → shows in alerts
          lastMaintenanceAt: daysAgo(30 + i * 5),
          nextMaintenanceDue: daysAhead(i === 3 ? -3 : 60 + i * 5), // coater overdue
        },
      })
    );
  }

  // Batches ------------------------------------------------------------------
  console.log('Batches…');
  const batchDefs = [
    { f: 0, eq: 1, qty: 100000, status: 'COMPLETED', qc: 'PASSED', start: 120 },
    { f: 1, eq: 0, qty: 200000, status: 'COMPLETED', qc: 'PASSED', start: 95 },
    { f: 2, eq: 0, qty: 150000, status: 'COMPLETED', qc: 'PASSED', start: 70 },
    { f: 0, eq: 1, qty: 120000, status: 'QC_APPROVED', qc: 'PASSED', start: 40 },
    { f: 1, eq: 0, qty: 200000, status: 'QC_PENDING', qc: 'IN_PROGRESS', start: 12 },
    { f: 2, eq: 0, qty: 100000, status: 'IN_PROGRESS', qc: 'PENDING', start: 4 },
    { f: 0, eq: 1, qty: 80000, status: 'PLANNED', qc: 'PENDING', start: -5 },
  ] as const;
  const batches = [];
  for (const b of batchDefs) {
    const f = formulations[b.f]!;
    const start = b.start >= 0 ? daysAgo(b.start) : daysAhead(-b.start);
    const done = b.status === 'COMPLETED' || b.status === 'QC_APPROVED';
    const factor = b.qty / 100000;
    batches.push(
      await prisma.batchRecord.create({
        data: {
          batchNumber: nextNumber('B', start),
          formulationId: f.id,
          equipmentId: equipment[b.eq]!.id,
          status: b.status,
          qcStatus: b.qc,
          plannedQty: b.qty,
          actualQty: done ? Math.round(b.qty * 0.97) : null,
          startDate: start,
          endDate: done ? new Date(start.getTime() + 3 * DAY) : null,
          producedBy: 'Kavya Iyer',
          approvedBy: done ? 'Riya Mehta' : null,
          approvedAt: done ? new Date(start.getTime() + 5 * DAY) : null,
          qcNotes: b.qc === 'PASSED' ? 'All parameters within specification.' : null,
          createdAt: start.getTime() > Date.now() ? new Date() : start,
          ingredients: {
            create: f.ingredients.map((ing) => ({
              rawMaterialId: ing.rawMaterialId,
              plannedQty: r2(ing.quantity * factor),
              actualQty: done ? r2(ing.quantity * factor) : null,
              unit: ing.unit,
              lotNumber: done ? `LOT-${Math.floor(1000 + Math.random() * 9000)}` : null,
            })),
          },
        },
      })
    );
    if (b.status !== 'PLANNED') {
      for (const ing of f.ingredients) {
        await prisma.stockMovement.create({
          data: {
            rawMaterialId: ing.rawMaterialId,
            type: 'OUT_PRODUCTION',
            quantity: r2(ing.quantity * factor),
            unit: ing.unit,
            reference: batches[batches.length - 1]!.batchNumber,
            createdAt: start,
          },
        });
      }
    }
  }

  // Packaging approvals (no files — upload your own artwork in the demo)
  await prisma.packagingApproval.create({
    data: { batchId: batches[3]!.id, status: 'FINAL_APPROVED', artworkName: 'CalmRoot 60s Label', artworkVersion: 'v3', approvedBy: 'Riya Mehta', approvedAt: daysAgo(33) },
  });
  await prisma.packagingApproval.create({
    data: { batchId: batches[4]!.id, status: 'UNDER_REVIEW', artworkName: 'ImmunoMax Strip Foil', artworkVersion: 'v1', notes: 'Check FSSAI logo size.' },
  });

  // Inquiries ----------------------------------------------------------------
  console.log('Inquiries…');
  const inquiryDefs = [
    { c: 0, subject: 'Ashwagandha capsules — private label, 1 lakh bottles', status: 'CLOSED_WON', priority: 'HIGH', source: 'REFERRAL', ago: 110, p: 0, qty: 100000 },
    { c: 1, subject: 'Vitamin C + Zinc tablets for monsoon season', status: 'CLOSED_WON', priority: 'MEDIUM', source: 'EMAIL', ago: 85, p: 1, qty: 50000 },
    { c: 3, subject: 'Vitamin D3 2000 IU — new brand launch', status: 'QUOTATION_SENT', priority: 'HIGH', source: 'WEBSITE', ago: 20, p: 2, qty: 40000 },
    { c: 2, subject: 'Turmeric curcumin capsules trial order', status: 'NEGOTIATING', priority: 'MEDIUM', source: 'CALL', ago: 14, p: 3, qty: 10000 },
    { c: 5, subject: 'Omega-3 softgels for export (UAE)', status: 'CONTACTED', priority: 'URGENT', source: 'TRADE_SHOW', ago: 6, p: 4, qty: 75000 },
    { c: 4, subject: 'Monthly replenishment — immunity range', status: 'NEW', priority: 'LOW', source: 'CALL', ago: 1, p: 1, qty: 5000 },
    { c: 2, subject: 'Herbal sleep gummies — feasibility', status: 'CLOSED_LOST', priority: 'LOW', source: 'EMAIL', ago: 60, p: null, qty: 20000 },
  ] as const;
  const inquiries = [];
  for (const q of inquiryDefs) {
    const created = daysAgo(q.ago);
    const product = q.p === null ? null : products[q.p]!;
    inquiries.push(
      await prisma.inquiry.create({
        data: {
          inquiryNumber: nextNumber('INQ', created),
          customerId: customers[q.c]!.id,
          subject: q.subject,
          status: q.status,
          priority: q.priority,
          source: q.source,
          assignedTo: 'Arjun Shah',
          value: product ? product.sellingPrice * q.qty : 300000,
          expectedDate: new Date(created.getTime() + 30 * DAY),
          closedAt: q.status.startsWith('CLOSED') ? new Date(created.getTime() + 10 * DAY) : null,
          createdAt: created,
          items: {
            create: [
              {
                productId: product?.id,
                productName: product?.name ?? 'Herbal Sleep Gummies',
                quantity: q.qty,
                unit: product?.unit ?? 'Jar',
                targetPrice: product ? r2(product.sellingPrice * 0.9) : 150,
              },
            ],
          },
          followUps: {
            create: [
              { date: new Date(created.getTime() + 2 * DAY), type: 'CALL', notes: 'Shared capability deck and samples.', completed: true, createdBy: users.SALES },
              ...(q.status.startsWith('CLOSED')
                ? []
                : [{ date: daysAhead(3), type: 'MEETING', notes: 'Follow up on pricing and MOQ.', completed: false, createdBy: users.SALES }]),
            ],
          },
        },
      })
    );
  }

  // Invoices -----------------------------------------------------------------
  console.log('Invoices…');
  const invoiceDefs = [
    { c: 0, ago: 100, items: [[0, 50000]], status: 'FINALIZED', paid: 1 },
    { c: 1, ago: 78, items: [[1, 50000]], status: 'FINALIZED', paid: 1 },
    { c: 4, ago: 60, items: [[1, 3000], [2, 2000]], status: 'FINALIZED', paid: 1 },
    { c: 0, ago: 45, items: [[0, 30000]], status: 'FINALIZED', paid: 0.5 },
    { c: 2, ago: 35, items: [[3, 8000]], status: 'FINALIZED', paid: 0 },
    { c: 3, ago: 22, items: [[2, 20000]], status: 'FINALIZED', paid: 0.3 },
    { c: 5, ago: 10, items: [[4, 15000]], status: 'FINALIZED', paid: 0 },
    { c: 4, ago: 2, items: [[1, 2500], [0, 1500]], status: 'DRAFT', paid: 0 },
  ] as const;
  const invoices = [];
  for (const d of invoiceDefs) {
    const customer = customers[d.c]!;
    const date = daysAgo(d.ago);
    const custState = stateCodeOf(customer.gstin);
    const intra = custState === COMPANY_STATE_CODE;
    const calc = lines(
      d.items.map(([p, qty]) => {
        const prod = products[p]!;
        return { name: prod.name, qty, unit: prod.unit, price: prod.sellingPrice, gst: prod.defaultGstRate, hsn: prod.hsnCode ?? undefined };
      }),
      intra
    );
    const terms = customer.paymentTerms ?? 30;
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: nextNumber('INV', date),
        customerId: customer.id,
        status: d.status,
        invoiceDate: date,
        dueDate: new Date(date.getTime() + terms * DAY),
        paymentTerm: `${terms} days`,
        subtotal: calc.subtotal,
        gstAmount: calc.gst,
        cgstAmount: calc.cgst,
        sgstAmount: calc.sgst,
        igstAmount: calc.igst,
        isIntraState: intra,
        roundingAmount: calc.rounding,
        totalAmount: calc.total,
        customerName: customer.name,
        customerGstin: customer.gstin,
        gstin: customer.gstin,
        customerState: customer.state,
        customerStateCode: custState,
        placeOfSupply: `${customer.state} (${custState})`,
        billingAddress: `${customer.address}, ${customer.city}, ${customer.state} - ${customer.pincode}`,
        financialYear: fy(date),
        dispatchDate: d.status === 'DRAFT' ? null : new Date(date.getTime() + DAY),
        createdAt: date,
        items: {
          create: calc.items.map((l, i) => ({ ...l, productId: products[d.items[i]![0]]!.id })),
        },
      },
    });
    invoices.push({ invoice, paidRatio: d.paid, customer });
  }

  // Quotations ---------------------------------------------------------------
  console.log('Quotations…');
  const quotationDefs = [
    { c: 0, inq: 0, ago: 105, p: 0, qty: 50000, status: 'ACCEPTED', inv: 0 },
    { c: 1, inq: 1, ago: 80, p: 1, qty: 50000, status: 'ACCEPTED', inv: 1 },
    { c: 3, inq: 2, ago: 18, p: 2, qty: 40000, status: 'SENT', inv: null },
    { c: 2, inq: 3, ago: 12, p: 3, qty: 10000, status: 'DRAFT', inv: null },
    { c: 2, inq: null, ago: 55, p: 0, qty: 5000, status: 'EXPIRED', inv: null },
  ] as const;
  for (const q of quotationDefs) {
    const customer = customers[q.c]!;
    const prod = products[q.p]!;
    const date = daysAgo(q.ago);
    const custState = stateCodeOf(customer.gstin);
    const intra = custState === COMPANY_STATE_CODE;
    const calc = lines([{ name: prod.name, qty: q.qty, unit: prod.unit, price: prod.sellingPrice, gst: prod.defaultGstRate, hsn: prod.hsnCode ?? undefined }], intra);
    await prisma.quotation.create({
      data: {
        quotationNumber: nextNumber('QT', date),
        customerId: customer.id,
        inquiryId: q.inq === null ? null : inquiries[q.inq]!.id,
        status: q.status,
        validUntil: new Date(date.getTime() + 30 * DAY),
        subtotal: calc.subtotal,
        cgstAmount: calc.cgst,
        sgstAmount: calc.sgst,
        igstAmount: calc.igst,
        gstAmount: calc.gst,
        isIntraState: intra,
        placeOfSupply: `${customer.state} (${custState})`,
        totalValue: calc.total,
        financialYear: fy(date),
        invoiceId: q.inv === null ? null : invoices[q.inv]!.invoice.id,
        convertedAt: q.inv === null ? null : invoices[q.inv]!.invoice.invoiceDate,
        createdAt: date,
        items: { create: calc.items.map((l) => ({ ...l, productId: prod.id })) },
      },
    });
  }

  // Purchase orders ----------------------------------------------------------
  console.log('Purchase orders…');
  const poDefs = [
    { s: vedic, ago: 130, items: [['Ashwagandha', 150], ['Turmeric', 60]], status: 'COMPLETED', paid: 1 },
    { s: nutrichem, ago: 100, items: [['Vitamin C', 300], ['Zinc', 80]], status: 'COMPLETED', paid: 1 },
    { s: gujExc, ago: 75, items: [['Microcrystalline', 600], ['Magnesium', 50]], status: 'COMPLETED', paid: 0.6 },
    { s: capsutech, ago: 50, items: [['HPMC', 400000]], status: 'PARTIAL_DELIVERY', paid: 0.5 },
    { s: nutrichem, ago: 15, items: [['Vitamin D3', 25], ['Omega-3', 200]], status: 'CONFIRMED', paid: 0 },
    { s: vedic, ago: 3, items: [['Turmeric', 80]], status: 'DRAFT', paid: 0 },
  ] as const;
  const pos = [];
  for (const d of poDefs) {
    const date = daysAgo(d.ago);
    const intra = stateCodeOf(d.s.gstin) === COMPANY_STATE_CODE;
    const calc = lines(
      d.items.map(([n, qty]) => {
        const m = rm(n);
        return { name: m.name, qty, unit: m.unit, price: m.unitPrice ?? 0, gst: m.defaultGstRate, hsn: m.hsnCode ?? undefined };
      }),
      intra
    );
    const po = await prisma.purchaseOrder.create({
      data: {
        poNumber: nextNumber('PO', date),
        supplierId: d.s.id,
        supplierGstin: d.s.gstin,
        status: d.status,
        orderDate: date,
        expectedDate: new Date(date.getTime() + 14 * DAY),
        subtotal: calc.subtotal,
        cgstAmount: calc.cgst,
        sgstAmount: calc.sgst,
        igstAmount: calc.igst,
        gstAmount: calc.gst,
        isIntraState: intra,
        totalValue: calc.total,
        placeOfSupply: 'Gujarat (24)',
        transportMode: 'Road',
        createdAt: date,
        items: {
          create: calc.items.map((l, i) => {
            const m = rm(d.items[i]![0]);
            const received = d.status === 'COMPLETED' ? l.quantity : d.status === 'PARTIAL_DELIVERY' ? l.quantity / 2 : 0;
            return { ...l, rawMaterialId: m.id, supplierGstin: d.s.gstin, receivedQty: received };
          }),
        },
      },
    });
    pos.push({ po, paidRatio: d.paid, supplier: d.s });
  }

  // Payments -----------------------------------------------------------------
  console.log('Payments…');
  const methods = ['BANK_TRANSFER', 'UPI', 'CHEQUE', 'BANK_TRANSFER'] as const;
  let m = 0;
  for (const { invoice, paidRatio, customer } of invoices) {
    if (paidRatio <= 0) continue;
    const amount = r2(invoice.totalAmount * paidRatio);
    const date = new Date(invoice.invoiceDate.getTime() + 12 * DAY);
    await prisma.payment.create({
      data: {
        paymentNumber: nextNumber('PAY', date),
        type: 'RECEIPT',
        entityType: 'CUSTOMER',
        entityId: customer.id,
        customerId: customer.id,
        invoiceId: invoice.id,
        amount,
        paymentDate: date,
        paymentMethod: methods[m++ % methods.length],
        referenceNumber: `UTR${String(880000000 + m * 7919)}`,
        createdAt: date,
      },
    });
    await prisma.invoice.update({ where: { id: invoice.id }, data: { paidAmount: amount } });
  }
  for (const { po, paidRatio, supplier } of pos) {
    if (paidRatio <= 0) continue;
    const amount = r2((po.totalValue ?? 0) * paidRatio);
    const date = new Date(po.orderDate.getTime() + 20 * DAY);
    await prisma.payment.create({
      data: {
        paymentNumber: nextNumber('PAY', date),
        type: 'PAYMENT',
        entityType: 'SUPPLIER',
        entityId: supplier.id,
        supplierId: supplier.id,
        purchaseOrderId: po.id,
        amount,
        paymentDate: date,
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: `NEFT${String(550000000 + m++ * 104729)}`,
        createdAt: date,
      },
    });
    await prisma.purchaseOrder.update({ where: { id: po.id }, data: { paidAmount: amount } });
  }

  // Document counters — keep the API's number generator in sync with seeded data
  for (const [key, lastSequence] of counters) {
    const [docType, financialYear] = key.split('|') as [string, string];
    await prisma.documentCounter.create({ data: { docType, financialYear, lastSequence } });
  }

  console.log('\nDemo data loaded. Log in with any of these (password: %s):', DEMO_PASSWORD);
  for (const u of userDefs) console.log(`  ${u.role.padEnd(10)} ${u.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
