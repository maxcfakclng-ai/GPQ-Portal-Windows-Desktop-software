import { DEMO_IMAGES } from './demoSeed';
import {
  createDefaultBuyerFollowUpConfig,
  DEFAULT_FOLLOWUP_CATEGORIES,
} from './followUpDefaults';
import {
  createInitialGpqSampleTypes,
  createInitialGpqTestCategories,
  createInitialMonthlyRecognitionRules,
  createInitialMonthlyScoringConfig,
} from './gpqActivityDefaults';
import { DEFAULT_INSPECTION_TYPES } from './inspectionDefaults';
import {
  DEFAULT_READINESS_TYPES,
  ensureBuyerHasLineStartedConfig,
  LINE_STARTED_CATEGORY,
} from './readinessDefaults';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  DailyActivity,
  FollowUpCategory,
  FollowUpHistoryEntry,
  FollowUpRecord,
  GarmentOrder,
  GpqActivityEntry,
  GpqAttendanceRecord,
  GpqAttendanceStatus,
  GpqDailySubmission,
  GpqInspectionAttemptRecord,
  GpqUser,
  InspectionRecord,
  MonthlyCalendarSetting,
  MonthlyManagerReview,
  OrderCategoryOption,
  OrderColorLine,
  OrderLot,
  PortalDatabase,
  ProductionHistoryRecord,
  ReadinessRuleVersion,
  StandaloneInspectionRecord,
} from '../types/erp';
import { calculateProductionMetrics } from '../utils/productionHistoryEngine';
import { computeReadinessSnapshots } from '../utils/readinessEngine';

// Deterministic Mulberry32 PRNG for repeatable demo generation
function createRng(seed: number) {
  let state = seed >>> 0;
  return {
    next(): number {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min: number, max: number): number {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(this.next() * arr.length)];
    },
    chance(probability: number): boolean {
      return this.next() < probability;
    },
  };
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const DEMO_MERCHANDISERS = [
  'Farhana Kabir',
  'Sajib Chowdhury',
  'Mehjabin Rahman',
  'Tanvir Ahmed',
  'Nusrat Jahan',
  'Kamrul Hasan',
  'Rashedul Alam',
  'Samira Hossain',
  'Ashraful Karim',
  'Fariha Tasnim',
  'Imran Mahmud',
  'Shabnam Sultana',
  'Rezaul Karim',
  'Tahmina Akter',
  'Mushfiqur Islam',
  'Lubna Yasmin',
  'Ziaur Rahman',
  'Anika Tabassum',
] as const;

const DEMO_COLORS = [
  'Midnight Navy',
  'Stone White',
  'Optic White',
  'Jet Black',
  'Heather Grey',
  'Olive Drab',
  'Sand Khaki',
  'Raw Indigo',
  'Burgundy Wine',
  'Slate Charcoal',
  'Sage Mist',
  'Cobalt Blue',
  'Terracotta Clay',
  'Forest Pine',
  'Oatmeal Melange',
] as const;

const STYLE_TEMPLATES = [
  {
    prefix: 'PK',
    desc: 'Mens Combed Cotton Pique Polo Shirt',
    group: 'Knitwear',
    type: 'Polo Shirt',
    img: DEMO_IMAGES.poloNavy,
  },
  {
    prefix: 'DN',
    desc: 'Heavyweight Selvedge Denim Trucker Jacket',
    group: 'Denim',
    type: 'Denim Jacket',
    img: DEMO_IMAGES.denimJacket,
  },
  {
    prefix: 'FL',
    desc: 'Brushed Fleece Drop-Shoulder Pullover Hoodie',
    group: 'Fleece',
    type: 'Fleece Hoodie',
    img: DEMO_IMAGES.fleeceHoodie,
  },
  {
    prefix: 'CH',
    desc: 'Garment Dyed Stretch Twill Chino Trouser',
    group: 'Woven',
    type: 'Chino Trouser',
    img: DEMO_IMAGES.chinoTrouser,
  },
  {
    prefix: 'LN',
    desc: 'Womens Organic Linen Pintuck Tunic Blouse',
    group: 'Woven',
    type: 'Linen Blouse',
    img: DEMO_IMAGES.linenBlouse,
  },
  {
    prefix: 'JR',
    desc: 'Single Jersey Mercerized Crew Neck Tee',
    group: 'Jersey',
    type: 'Crew Neck Tee',
    img: DEMO_IMAGES.poloNavy,
  },
  {
    prefix: 'CR',
    desc: 'Ripstop Cotton Utility Cargo Trouser',
    group: 'Woven',
    type: 'Cargo Pant',
    img: DEMO_IMAGES.chinoTrouser,
  },
  {
    prefix: 'OW',
    desc: 'Water-Repellent Quilted Insulated Vest',
    group: 'Outerwear',
    type: 'Quilted Vest',
    img: DEMO_IMAGES.denimJacket,
  },
] as const;

const INLINE_FAILURE_REASONS = [
  'Skip stitch & broken seam at side seam',
  'Shade variation outside approved delta-E tolerance',
  'Measurement out of spec (+/- 1.5cm chest/hem)',
  'Uncut loose threads & oil stain marks',
  'Uneven collar rib tension & puckering',
  'Buttonhole bartack density insufficient',
  'Care label placement misaligned',
] as const;

const PRE_FINAL_FAILURE_REASONS = [
  'Carton moisture content above 12% limit',
  'Barcode hangtag scan mismatch on inner polybag',
  'Critical needle-pull defect on front placket',
  'Major measurement variance in Medium & Large sizes',
  'Assortment ratio discrepancy against packing list',
] as const;

const FINAL_FAILURE_REASONS = [
  'AQL 1.5 major defect count exceeded (6 vs max 5)',
  'Incorrect carton shipping mark on export outer box',
  'Shade band deviation between body & rib trim',
  'Pull-test failure on snap button hardware',
] as const;

const LEAVE_REASONS = [
  'Annual scheduled family leave',
  'Medical appointment & recovery rest',
  'Approved personal emergency leave',
  'Casual leave approved by Dept Head',
] as const;

const ABSENT_REASONS = [
  'Unplanned medical absence — clinic visit',
  'Transport disruption during morning shift',
  'Sudden family emergency notice',
] as const;

const OUTSIDE_WORK_PURPOSES = [
  '3rd-Party Testing Lab Witness (SGS / Intertek)',
  'Washing Plant Bulk Shade Band Sign-Off',
  'Sub-Contract Sewing Unit Process Audit',
  'Port / CFS Container Loading Verification',
  'Mill Fabric Shrinkage & Colorfastness Review',
] as const;

export function createComprehensiveDemoDatabase(seedOffset = 20261211): PortalDatabase {
  const rng = createRng(seedOffset);
  const nowIso = '2026-12-11T10:30:00.000Z';
  const refDate = '2026-12-11';

  // 1. Dynamic Categories (Seasons, Product Groups, Product Types)
  const seasonNames = ['SS26', 'AW26', 'SS27', 'AW27', 'Resort27'];
  const seasonCategories: OrderCategoryOption[] = seasonNames.map((name, idx) => ({
    id: `sea-demo-${idx + 1}`,
    name,
    createdAt: '2026-07-01T08:00:00.000Z',
    updatedAt: nowIso,
  }));

  const pgNames = ['Knitwear', 'Woven', 'Denim', 'Fleece', 'Outerwear', 'Jersey'];
  const productGroupCategories: OrderCategoryOption[] = pgNames.map((name, idx) => ({
    id: `pg-demo-${idx + 1}`,
    name,
    createdAt: '2026-07-01T08:00:00.000Z',
    updatedAt: nowIso,
  }));

  const ptNames = [
    'Polo Shirt',
    'Denim Jacket',
    'Fleece Hoodie',
    'Chino Trouser',
    'Linen Blouse',
    'Crew Neck Tee',
    'Cargo Pant',
    'Quilted Vest',
  ];
  const productTypeCategories: OrderCategoryOption[] = ptNames.map((name, idx) => ({
    id: `pt-demo-${idx + 1}`,
    name,
    createdAt: '2026-07-01T08:00:00.000Z',
    updatedAt: nowIso,
  }));
  const ptLookup = new Map(productTypeCategories.map((p) => [p.name, p.id]));

  // 2. Custom + Default Follow-Up Categories
  const washShadeCustomCat: FollowUpCategory = {
    id: 'cat-custom-demo-wash',
    defaultOrder: 19,
    name: 'Wash Shade Band Sign-Off',
    followUpLevel: 'COLOR_WISE',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Approved', 'Resubmitted', 'Pending'],
    isCustom: true,
    createdAt: '2026-07-01T08:00:00.000Z',
  };

  const followUpCategories: FollowUpCategory[] = [
    ...DEFAULT_FOLLOWUP_CATEGORIES.map((c) => ({ ...c })),
    { ...LINE_STARTED_CATEGORY },
    washShadeCustomCat,
  ];

  // 3. 10 Demo Buyers
  const buyerDefs = [
    {
      id: 'buy-demo-01',
      code: 'NORD-EU',
      name: 'Nordic Loom Co.',
      contact: 'Henrik Lindqvist',
      email: 'h.lindqvist@demo-nordic.se',
      phone: '+46 8 5010 2410',
      country: 'Sweden',
      gpqId: 'usr-demo-02',
      summary:
        'Flagship knit & outerwear buyer. 4-gate PP Meeting rule + Line Status Any-Color bypass; Final Inspection via GS Test Report or Packing List.',
    },
    {
      id: 'buy-demo-02',
      code: 'KST-UK',
      name: 'Kestrel Apparel Group',
      contact: 'Eleanor Bennett',
      email: 'ebennett@demo-kestrel.co.uk',
      phone: '+44 20 7946 0821',
      country: 'United Kingdom',
      gpqId: 'usr-demo-03',
      summary:
        'Denim & brushed fleece program. Custom follow-up sequence with Color-Wise Wash Shade Band sign-off and Pre-Final + GS Final gate.',
    },
    {
      id: 'buy-demo-03',
      code: 'MRL-US',
      name: 'Marlowe Heritage',
      contact: 'Daniel Brooks',
      email: 'dbrooks@demo-marlowe.com',
      phone: '+1 212 555 0194',
      country: 'United States',
      gpqId: 'usr-demo-04',
      summary:
        'Order-Wise tailored chinos & wovens. US-NY / US-LA destination tracking and Port/DC seal audit required.',
    },
    {
      id: 'buy-demo-04',
      code: 'SLS-DE',
      name: 'Solstice Retail GmbH',
      contact: 'Klara Weber',
      email: 'k.weber@demo-solstice.de',
      phone: '+49 89 4120 9931',
      country: 'Germany',
      gpqId: 'usr-demo-05',
      summary:
        'Organic linen & jersey essentials. Eco-tag barcode audit on packing inline and strict chemical 3rd-party test gate.',
    },
    {
      id: 'buy-demo-05',
      code: 'VLD-NL',
      name: 'Veldt & Co. Amsterdam',
      contact: 'Pieter Van Dijk',
      email: 'p.vandijk@demo-veldt.nl',
      phone: '+31 20 794 0382',
      country: 'Netherlands',
      gpqId: 'usr-demo-06',
      summary:
        'Smart casual polo & chino capsules. Color-wise inline sewing + packing signoff across European distribution centers.',
    },
    {
      id: 'buy-demo-06',
      code: 'ARV-FR',
      name: 'Atelier Rive Paris',
      contact: 'Camille Moreau',
      email: 'cmoreau@demo-atelierrive.fr',
      phone: '+33 1 42 68 55 12',
      country: 'France',
      gpqId: 'usr-demo-07',
      summary:
        'Fashion blouse & fine-gauge knitwear buyer. Multi-stage sample approval with strict trim card validation.',
    },
    {
      id: 'buy-demo-07',
      code: 'BORE-CA',
      name: 'Borealis Outfitters',
      contact: 'Liam Tremblay',
      email: 'ltremblay@demo-borealis.ca',
      phone: '+1 416 555 0147',
      country: 'Canada',
      gpqId: 'usr-demo-08',
      summary:
        'Cold-weather fleece & quilted outerwear program. Pre-final + final AQL 1.5 carton moisture checks mandatory.',
    },
    {
      id: 'buy-demo-08',
      code: 'HZN-AU',
      name: 'Horizon Pacific Apparel',
      contact: 'Charlotte Reed',
      email: 'creed@demo-horizon.com.au',
      phone: '+61 2 9012 4480',
      country: 'Australia',
      gpqId: 'usr-demo-09',
      summary:
        'Southern hemisphere resort & jersey line. Standalone inspection readiness tracking active; readiness rules intentionally unconfigured.',
    },
    {
      id: 'buy-demo-09',
      code: 'ALBA-ES',
      name: 'Alba Moda Iberia',
      contact: 'Mateo Alvarez',
      email: 'malvarez@demo-albamoda.es',
      phone: '+34 91 555 8310',
      country: 'Spain',
      gpqId: 'usr-demo-10',
      summary:
        'Fast-turn denim & jersey capsules. Streamlined follow-up columns with unconfigured readiness rules for baseline testing.',
    },
    {
      id: 'buy-demo-10',
      code: 'FJRD-NO',
      name: 'Fjord & Peak AS',
      contact: 'Ingrid Solberg',
      email: 'ingrid@demo-fjordpeak.no',
      phone: '+47 21 98 44 20',
      country: 'Norway',
      gpqId: 'usr-demo-11',
      summary:
        'Technical outerwear & heavyweight fleece buyer. Unconfigured readiness state verification buyer.',
    },
  ];

  const buyers: Buyer[] = buyerDefs.map((b, idx) => ({
    id: b.id,
    buyerCode: b.code,
    buyerName: b.name,
    contactPerson: b.contact,
    contactEmail: b.email,
    contactPhone: b.phone,
    country: b.country,
    assignedGpqId: b.gpqId,
    followUpSummary: b.summary,
    isDemo: true,
    createdAt: `2026-07-0${Math.min(9, idx + 1)}T09:00:00.000Z`,
    updatedAt: nowIso,
  }));

  // 4. 12 Demo GPQ Team Members (1 Admin Head + 10 Active GPQ + 1 Inactive GPQ)
  const gpqUserSpecs: Array<{
    id: string;
    empId: string;
    name: string;
    mobile: string;
    role: 'ADMIN_HEAD' | 'GPQ_MEMBER';
    status: 'Active' | 'Inactive';
    designation: string;
    buyers: string[];
    avatar: string;
    tier: 'HIGH' | 'STEADY' | 'DEVELOPING';
  }> = [
    {
      id: 'usr-demo-01',
      empId: 'GPQ-D101',
      name: 'Marcus Vance',
      mobile: '+880 1700-100101',
      role: 'ADMIN_HEAD',
      status: 'Active',
      designation: 'GPQ Department Head',
      buyers: buyerDefs.map((b) => b.id),
      avatar: DEMO_IMAGES.avatarHead,
      tier: 'HIGH',
    },
    {
      id: 'usr-demo-02',
      empId: 'GPQ-D102',
      name: 'Tariq Rahman',
      mobile: '+880 1700-100102',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Principal GPQ Lead',
      buyers: ['buy-demo-01', 'buy-demo-02'],
      avatar: '',
      tier: 'HIGH',
    },
    {
      id: 'usr-demo-03',
      empId: 'GPQ-D103',
      name: 'Nadia Islam',
      mobile: '+880 1700-100103',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Senior GPQ Inspector',
      buyers: ['buy-demo-02', 'buy-demo-06'],
      avatar: '',
      tier: 'HIGH',
    },
    {
      id: 'usr-demo-04',
      empId: 'GPQ-D104',
      name: 'Farhan Ahmed',
      mobile: '+880 1700-100104',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Senior Quality Executive',
      buyers: ['buy-demo-03', 'buy-demo-05'],
      avatar: '',
      tier: 'HIGH',
    },
    {
      id: 'usr-demo-05',
      empId: 'GPQ-D105',
      name: 'Maliha Chowdhury',
      mobile: '+880 1700-100105',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'GPQ Quality Executive',
      buyers: ['buy-demo-04', 'buy-demo-06'],
      avatar: '',
      tier: 'STEADY',
    },
    {
      id: 'usr-demo-06',
      empId: 'GPQ-D106',
      name: 'Rafiqul Islam',
      mobile: '+880 1700-100106',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'GPQ Process Auditor',
      buyers: ['buy-demo-05', 'buy-demo-07'],
      avatar: '',
      tier: 'STEADY',
    },
    {
      id: 'usr-demo-07',
      empId: 'GPQ-D107',
      name: 'Tasnim Jahan',
      mobile: '+880 1700-100107',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'GPQ Technical Auditor',
      buyers: ['buy-demo-06', 'buy-demo-01'],
      avatar: '',
      tier: 'STEADY',
    },
    {
      id: 'usr-demo-08',
      empId: 'GPQ-D108',
      name: 'Shafiqul Alam',
      mobile: '+880 1700-100108',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Final Inspection Specialist',
      buyers: ['buy-demo-07', 'buy-demo-03'],
      avatar: '',
      tier: 'STEADY',
    },
    {
      id: 'usr-demo-09',
      empId: 'GPQ-D109',
      name: 'Nabil Hasan',
      mobile: '+880 1700-100109',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Inline Quality Officer',
      buyers: ['buy-demo-08', 'buy-demo-09'],
      avatar: '',
      tier: 'DEVELOPING',
    },
    {
      id: 'usr-demo-10',
      empId: 'GPQ-D110',
      name: 'Sumaiya Akter',
      mobile: '+880 1700-100110',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Inline Quality Officer',
      buyers: ['buy-demo-09', 'buy-demo-04'],
      avatar: '',
      tier: 'DEVELOPING',
    },
    {
      id: 'usr-demo-11',
      empId: 'GPQ-D111',
      name: 'Mahmudul Karim',
      mobile: '+880 1700-100111',
      role: 'GPQ_MEMBER',
      status: 'Active',
      designation: 'Junior GPQ Inspector',
      buyers: ['buy-demo-10', 'buy-demo-08'],
      avatar: '',
      tier: 'DEVELOPING',
    },
    {
      id: 'usr-demo-12',
      empId: 'GPQ-D112',
      name: 'Arif Hossain',
      mobile: '+880 1700-100112',
      role: 'GPQ_MEMBER',
      status: 'Inactive',
      designation: 'Former Inline Officer',
      buyers: ['buy-demo-02'],
      avatar: '',
      tier: 'DEVELOPING',
    },
  ];

  const users: GpqUser[] = gpqUserSpecs.map((u) => ({
    id: u.id,
    employeeId: u.empId,
    fullName: u.name,
    mobile: u.mobile,
    role: u.role,
    assignedBuyerIds: u.buyers,
    status: u.status,
    avatarUrl: u.avatar,
    designation: u.designation,
    createdAt: '2026-07-01T08:00:00.000Z',
    updatedAt: nowIso,
  }));

  // 5. Buyer-Wise Independent Follow-Up Configurations
  const buyerFollowUpConfigs: BuyerFollowUpConfigItem[] = [];
  for (const buyer of buyers) {
    let cfgs = createDefaultBuyerFollowUpConfig(buyer.id, DEFAULT_FOLLOWUP_CATEGORIES);

    if (buyer.id === 'buy-demo-01') {
      // Buyer A: Add Line Started (Color-Wise) + Color-Wise Sewing/Packing Inline + Pre-Final
      cfgs = ensureBuyerHasLineStartedConfig(buyer.id, cfgs).map((c) => {
        if (
          c.categoryId === 'cat-11-sewing-inline' ||
          c.categoryId === 'cat-12-packing-inline'
        ) {
          return { ...c, followUpLevel: 'COLOR_WISE' };
        }
        return c;
      });
    } else if (buyer.id === 'buy-demo-02') {
      // Buyer B: Different order, Color-Wise Pre-Final + Wash Shade Band custom column + custom status options
      cfgs = cfgs.map((c) => {
        if (c.categoryId === 'cat-02-sample-comments') {
          return {
            ...c,
            statusOptions: ['Approved', 'Approved with Comments', 'Revise'],
          };
        }
        if (c.categoryId === 'cat-05-fabric-approval') {
          return { ...c, position: 3 };
        }
        if (c.categoryId === 'cat-03-component-test-3p') {
          return { ...c, position: 5 };
        }
        if (
          c.categoryId === 'cat-11-sewing-inline' ||
          c.categoryId === 'cat-12-packing-inline' ||
          c.categoryId === 'cat-15-pre-final'
        ) {
          return { ...c, followUpLevel: 'COLOR_WISE' };
        }
        return c;
      });
      cfgs.push({
        id: `cfg-${buyer.id}-${washShadeCustomCat.id}`,
        buyerId: buyer.id,
        categoryId: washShadeCustomCat.id,
        position: 19,
        name: washShadeCustomCat.name,
        followUpLevel: 'COLOR_WISE',
        dateEnabled: true,
        selectionType: 'single-select',
        multipleSelection: false,
        statusOptions: [...washShadeCustomCat.statusOptions],
        archived: false,
        updatedAt: nowIso,
      });
    } else if (buyer.id === 'buy-demo-03') {
      // Buyer C: Mostly Order-Wise, custom destinations on GS/TOP
      cfgs = cfgs.map((c) => {
        if (c.categoryId === 'cat-10-gs-top-submission') {
          return { ...c, destinationOptions: ['US-NY', 'US-LA', 'Canada'] };
        }
        return { ...c, followUpLevel: 'ORDER_WISE' };
      });
    } else if (buyer.id === 'buy-demo-05' || buyer.id === 'buy-demo-06') {
      // Color-wise Fabric Approval, Sewing Inline, Packing Inline, Final Inspection
      cfgs = cfgs.map((c) => {
        if (
          c.categoryId === 'cat-05-fabric-approval' ||
          c.categoryId === 'cat-11-sewing-inline' ||
          c.categoryId === 'cat-12-packing-inline' ||
          c.categoryId === 'cat-16-final-inspection'
        ) {
          return { ...c, followUpLevel: 'COLOR_WISE' };
        }
        return c;
      });
    } else if (buyer.id === 'buy-demo-09' || buyer.id === 'buy-demo-10') {
      // Archive Port/DC & Print Approval on two buyers to test buyer-specific subsets
      cfgs = cfgs.map((c) => {
        if (
          c.categoryId === 'cat-06-print-approval' ||
          c.categoryId === 'cat-17-port-dc'
        ) {
          return { ...c, archived: true };
        }
        return c;
      });
    }

    // Normalize active positions cleanly
    const active = cfgs
      .filter((c) => !c.archived)
      .sort((a, b) => a.position - b.position)
      .map((c, i) => ({ ...c, position: i + 1 }));
    const archived = cfgs.filter((c) => c.archived);
    buyerFollowUpConfigs.push(...active, ...archived);
  }

  const configLookup = new Map<string, BuyerFollowUpConfigItem[]>();
  for (const b of buyers) {
    configLookup.set(
      b.id,
      buyerFollowUpConfigs
        .filter((c) => c.buyerId === b.id && !c.archived)
        .sort((a, b2) => a.position - b2.position)
    );
  }

  // 6. Generate 220 Unique Demo Orders across 10 buyers (22 orders per buyer)
  const orders: GarmentOrder[] = [];
  const usedOrderNumbers = new Set<string>();
  const usedStyleCodes = new Set<string>();

  const TOTAL_ORDERS = 220;
  for (let i = 0; i < TOTAL_ORDERS; i += 1) {
    const orderIdx = i + 1;
    const buyer = buyers[i % buyers.length];
    const buyerCodePrefix = buyer.buyerCode.split('-')[0];
    const template = STYLE_TEMPLATES[(i + Math.floor(i / buyers.length)) % STYLE_TEMPLATES.length];
    const merchandiserName = DEMO_MERCHANDISERS[i % DEMO_MERCHANDISERS.length];
    const season = seasonNames[i % seasonNames.length];

    const orderNumber = `DM-${buyerCodePrefix}-${String(26001 + orderIdx)}`;
    const styleCode = `${buyerCodePrefix}-${template.prefix}-${String(400 + orderIdx)}`;
    usedOrderNumbers.add(orderNumber);
    usedStyleCodes.add(styleCode);

    // Dates distributed across Oct 2026 - Jan 2027 (shipped mostly Oct-early Dec, upcoming mid Dec - Jan)
    const shipmentBucket = i % 10; // 0..3 fully shipped (40%), 4..6 partial (30%), 7..9 unshipped (30%)
    const poDayOffset =
      shipmentBucket <= 3
        ? rng.int(-65, -8)
        : shipmentBucket <= 6
        ? rng.int(-12, 22)
        : rng.int(5, 45);
    const shipDatePO = addDays(refDate, poDayOffset);
    const reviseDelta = rng.chance(0.55) ? rng.int(2, 10) : 0;
    const shipDateRevised = addDays(shipDatePO, reviseDelta);

    // 2 to 4 unique color lines per order
    const colorCount = (i % 3) + 2; // 2, 3, or 4 colors
    const chosenColors: string[] = [];
    const startColorIdx = (i * 3) % DEMO_COLORS.length;
    for (let c = 0; c < colorCount; c += 1) {
      chosenColors.push(DEMO_COLORS[(startColorIdx + c * 2) % DEMO_COLORS.length]);
    }

    const pcsPerPack = [4, 6, 8, 12][i % 4];
    const colorLines: OrderColorLine[] = chosenColors.map((colorName, cIdx) => {
      const qty = rng.int(4, 24) * 500; // 2,000 - 12,000 pcs per color
      let shippedQty = 0;
      if (shipmentBucket <= 3) {
        shippedQty = qty; // Fully shipped
      } else if (shipmentBucket <= 6) {
        // Partial shipment: first color(s) partially or fully shipped, last color 0 or partial
        shippedQty =
          cIdx === 0
            ? Math.round((qty * rng.int(40, 90)) / 100 / 50) * 50
            : cIdx === 1 && rng.chance(0.5)
            ? Math.round((qty * rng.int(20, 60)) / 100 / 50) * 50
            : 0;
      } else {
        shippedQty = 0;
      }
      shippedQty = Math.min(qty, Math.max(0, shippedQty));

      return {
        id: `cl-demo-${String(orderIdx).padStart(3, '0')}-${cIdx + 1}`,
        colorName,
        pcsPerPack,
        quantity: qty,
        shippedQty,
        artworkUrl: template.img,
        readyForPP: false,
        readyForFinal: false,
      };
    });

    const createdDate = addDays(shipDatePO, -rng.int(35, 55));
    const activeMemberIds = gpqUserSpecs
      .filter((u) => u.status === 'Active' && u.role === 'GPQ_MEMBER')
      .map((u) => u.id);
    const assignedGpqId =
      i === 3 || i === 13 || i === 23
        ? 'usr-demo-12' // Legacy Inactive GPQ retained on historical orders
        : i % 4 === 1
        ? activeMemberIds[(i + 2) % activeMemberIds.length]
        : buyer.assignedGpqId || activeMemberIds[0];

    orders.push({
      id: `ord-demo-${String(orderIdx).padStart(3, '0')}`,
      merchandiserName,
      buyerId: buyer.id,
      buyerName: buyer.buyerName,
      customer: `${buyer.buyerName} (${buyer.country})`,
      orderNumber,
      styleCode,
      styleDescription: `${template.desc} · ${season}`,
      season,
      productGroup: template.group,
      productTypeId: ptLookup.get(template.type),
      productType: template.type,
      shipDatePO,
      shipDateRevised,
      assignedGpqId,
      comboMainColorCode: `${chosenColors[0].slice(0, 3).toUpperCase()}-${String(10 + (i % 80))}`,
      productImageUrl: template.img,
      colorLines,
      inspections: [],
      followUpRemarks:
        shipmentBucket <= 3
          ? 'Bulk production completed & handed over for export shipment.'
          : shipmentBucket <= 6
          ? 'Split delivery in progress; remaining balance under final finishing.'
          : 'Pre-production approvals & inline monitoring active.',
      isDemo: true,
      createdByUserId: assignedGpqId,
      createdAt: `${createdDate}T08:30:00.000Z`,
      updatedAt: nowIso,
    });
  }

  // 7. Buyer-Wise Readiness Rules (Configured for Buyers 01..07; Unconfigured for 08..10)
  const buyerReadinessRules: BuyerReadinessRule[] = [];
  const readinessRuleVersions: ReadinessRuleVersion[] = [];

  const addRule = (
    buyerId: string,
    readinessTypeId: string,
    paths: BuyerReadinessRule['paths'],
    summary: string
  ) => {
    const ruleId = `rule-${buyerId}-${readinessTypeId}`;
    buyerReadinessRules.push({
      id: ruleId,
      buyerId,
      readinessTypeId,
      currentVersion: 1,
      publicationStatus: 'PUBLISHED',
      active: true,
      paths,
      createdByUserId: 'usr-demo-01',
      createdByUserName: 'Marcus Vance',
      createdAt: '2026-07-05T09:00:00.000Z',
      updatedByUserId: 'usr-demo-01',
      updatedByUserName: 'Marcus Vance',
      updatedAt: '2026-07-05T09:00:00.000Z',
    });
    readinessRuleVersions.push({
      id: `ver-${ruleId}-v1`,
      ruleId,
      buyerId,
      readinessTypeId,
      version: 1,
      publicationStatus: 'PUBLISHED',
      previousConfigSnapshot: null,
      newConfigSnapshot: paths,
      changeSummary: summary,
      createdByUserId: 'usr-demo-01',
      createdByUserName: 'Marcus Vance',
      modifiedByUserId: 'usr-demo-01',
      modifiedByUserName: 'Marcus Vance',
      createdAt: '2026-07-05T09:00:00.000Z',
    });
  };

  // Buyer A (buy-demo-01): Full spec PP Meeting + Line Started bypass, and Final GS Report + Packing List bypass
  addRule(
    'buy-demo-01',
    'rt-pp-meeting',
    [
      {
        id: 'path-d01-pp-1',
        name: 'Path 1 — 4 Mandatory Pre-Production Gates',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d01-pp-1',
            categoryId: 'cat-01-approve-sample',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['In-Hand'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'c-d01-pp-2',
            categoryId: 'cat-02-sample-comments',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Approved'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'c-d01-pp-3',
            categoryId: 'cat-03-component-test-3p',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'c-d01-pp-4',
            categoryId: 'cat-04-component-test-int',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
      {
        id: 'path-d01-pp-2',
        name: 'Path 2 — Line Status Bypass (Any Color)',
        isBypass: true,
        active: true,
        order: 2,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d01-pp-b1',
            categoryId: 'cat-18-line-started',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Yes', 'Started'],
            scope: 'ANY_COLOR',
            active: true,
          },
        ],
        groups: [],
      },
    ],
    'Nordic Loom PP Meeting rule: 4 mandatory criteria OR Any Color Line Status bypass'
  );

  addRule(
    'buy-demo-01',
    'rt-final-inspection',
    [
      {
        id: 'path-d01-fin-1',
        name: 'Path 1 — GS Test Report Gate',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d01-fin-1',
            categoryId: 'cat-13-gs-test-report',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
      {
        id: 'path-d01-fin-2',
        name: 'Path 2 — Packing List Receive Bypass',
        isBypass: true,
        active: true,
        order: 2,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d01-fin-b1',
            categoryId: 'cat-14-packing-list',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Received'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ],
    'Nordic Loom Final Inspection rule: GS Test Report OR Packing List Received'
  );

  // Buyer B (buy-demo-02): Distinct rules
  addRule(
    'buy-demo-02',
    'rt-pp-meeting',
    [
      {
        id: 'path-d02-pp-1',
        name: 'Path 1 — Kestrel Sample & Shade Gate',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d02-pp-1',
            categoryId: 'cat-05-fabric-approval',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Received'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'c-d02-pp-2',
            categoryId: 'cat-02-sample-comments',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Approved', 'Approved with Comments'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ],
    'Kestrel PP Gate: Fabric Approval + Sample Comments'
  );
  addRule(
    'buy-demo-02',
    'rt-final-inspection',
    [
      {
        id: 'path-d02-fin-1',
        name: 'Path 1 — All Colors Pre-Final + GS Report',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'c-d02-fin-1',
            categoryId: 'cat-15-pre-final',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed'],
            scope: 'ALL_COLORS',
            active: true,
          },
          {
            id: 'c-d02-fin-2',
            categoryId: 'cat-13-gs-test-report',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ],
    'Kestrel Final Gate: All Colors Pre-Final Pass AND GS Test Report'
  );

  // Buyers 03..07: Varied independent configurations
  for (const bId of ['buy-demo-03', 'buy-demo-04', 'buy-demo-05', 'buy-demo-06', 'buy-demo-07']) {
    addRule(
      bId,
      'rt-pp-meeting',
      [
        {
          id: `path-${bId}-pp-1`,
          name: 'Path 1 — Pre-Production Readiness',
          isBypass: false,
          active: true,
          order: 1,
          logic: 'AND',
          conditions: [
            {
              id: `c-${bId}-pp-1`,
              categoryId: 'cat-01-approve-sample',
              field: 'status',
              operator: 'IN',
              acceptedValues: ['In-Hand'],
              scope: 'ORDER_WISE',
              active: true,
            },
            {
              id: `c-${bId}-pp-2`,
              categoryId: 'cat-07-trim-card',
              field: 'status',
              operator: 'IN',
              acceptedValues: ['Received'],
              scope: 'ORDER_WISE',
              active: true,
            },
          ],
          groups: [],
        },
      ],
      `${bId} PP Readiness rule`
    );

    addRule(
      bId,
      'rt-final-inspection',
      [
        {
          id: `path-${bId}-fin-1`,
          name: 'Path 1 — Final Gate',
          isBypass: false,
          active: true,
          order: 1,
          logic: 'AND',
          conditions: [
            {
              id: `c-${bId}-fin-1`,
              categoryId: 'cat-14-packing-list',
              field: 'status',
              operator: 'IN',
              acceptedValues: ['Received'],
              scope: 'ORDER_WISE',
              active: true,
            },
            {
              id: `c-${bId}-fin-2`,
              categoryId: 'cat-13-gs-test-report',
              field: 'status',
              operator: 'IN',
              acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
              scope: 'ORDER_WISE',
              active: true,
            },
          ],
          groups: [],
        },
      ],
      `${bId} Final Readiness rule`
    );
  }
  // Note: buy-demo-08, buy-demo-09, buy-demo-10 intentionally have NO readiness rules -> "Rule Not Configured"

  // 8. Build Follow-Up Records + Buyer QC Inline Inspection records
  //    Strictly follow each buyer's independent config (COLOR_WISE vs ORDER_WISE)
  const followUpRecords: FollowUpRecord[] = [];
  const ordersByBuyerIndex = new Map<string, number>();

  for (const order of orders) {
    const bIdx = ordersByBuyerIndex.get(order.buyerId) || 0;
    ordersByBuyerIndex.set(order.buyerId, bIdx + 1);

    const activeConfigs = configLookup.get(order.buyerId) || [];
    const ownerUser = users.find((u) => u.id === order.createdByUserId) || users[1];
    const baseRecDate = addDays(order.shipDateRevised, -28);

    // Determine explicit readiness archetype for Buyer A & general orders
    // 0: All PP mandatory met + Final GS Pass
    // 1: Missing 1 PP mandatory + Line Started on 1 color (Bypass PP!) + Final Packing List Received (Bypass Final!)
    // 2: Missing PP + NO Line Started (Not Ready PP) + Final GS Commercial (Ready Final)
    // 3: All PP mandatory met + Final missing both GS & Packing List (Not Ready Final)
    // 4: Newly booked order (sparse follow-up)
    const archetype = bIdx % 5;

    for (const cfg of activeConfigs) {
      const catDate = addDays(baseRecDate, Math.min(24, cfg.position));
      const safeDate = catDate > refDate ? addDays(refDate, -rng.int(1, 14)) : catDate;

      const pickCommentForCategory = (colorIdx: number): {
        date: string;
        comment: string;
        secondaryComment: string;
        destinations: string[];
        hasFailRetryHistory?: boolean;
      } => {
        if (archetype === 4 && cfg.position > 4) {
          return { date: '', comment: '', secondaryComment: '', destinations: [] };
        }

        const catId = cfg.categoryId;

        if (catId === 'cat-01-approve-sample') {
          if (order.buyerId === 'buy-demo-01' && (archetype === 1 || archetype === 2)) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          return { date: safeDate, comment: 'In-Hand', secondaryComment: '', destinations: [] };
        }

        if (catId === 'cat-02-sample-comments') {
          if (order.buyerId === 'buy-demo-01' && archetype === 2) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          const opt =
            cfg.statusOptions.includes('Approved with Comments') && rng.chance(0.35)
              ? 'Approved with Comments'
              : 'Approved';
          return { date: safeDate, comment: opt, secondaryComment: '', destinations: [] };
        }

        if (catId === 'cat-03-component-test-3p' || catId === 'cat-04-component-test-int') {
          if (order.buyerId === 'buy-demo-01' && (archetype === 1 || archetype === 2)) {
            return {
              date: safeDate,
              comment: 'Fail',
              secondaryComment: '',
              destinations: [],
            };
          }
          const opt = rng.pick(['Pass', 'Pass', 'Commercial', 'Permission']);
          return {
            date: safeDate,
            comment: opt,
            secondaryComment: '',
            destinations: [],
            hasFailRetryHistory: opt === 'Pass' && rng.chance(0.25),
          };
        }

        if (catId === 'cat-18-line-started') {
          // Bypass scenario: on archetype === 1, ONLY colorIdx === 0 has Started!
          if (archetype === 1) {
            return colorIdx === 0
              ? { date: safeDate, comment: 'Started', secondaryComment: '', destinations: [] }
              : { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          if (archetype === 2) {
            return { date: safeDate, comment: 'No', secondaryComment: '', destinations: [] };
          }
          return colorIdx === 0 && rng.chance(0.4)
            ? { date: safeDate, comment: 'Yes', secondaryComment: '', destinations: [] }
            : { date: '', comment: '', secondaryComment: '', destinations: [] };
        }

        if (catId === 'cat-13-gs-test-report') {
          if (order.buyerId === 'buy-demo-01' && (archetype === 1 || archetype === 3)) {
            return {
              date: safeDate,
              comment: archetype === 1 ? 'Fail' : '',
              secondaryComment: '',
              destinations: [],
            };
          }
          const opt =
            archetype === 2
              ? 'Commercial'
              : rng.pick(['Pass', 'Pass', 'Commercial', 'Permission']);
          return { date: safeDate, comment: opt, secondaryComment: '', destinations: [] };
        }

        if (catId === 'cat-14-packing-list') {
          if (order.buyerId === 'buy-demo-01' && archetype === 3) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          if (archetype === 1 || archetype === 0 || rng.chance(0.6)) {
            return { date: safeDate, comment: 'Received', secondaryComment: '', destinations: [] };
          }
          return { date: '', comment: '', secondaryComment: '', destinations: [] };
        }

        if (catId === 'cat-10-gs-top-submission') {
          const opts = cfg.destinationOptions || ['BD', 'TR', 'Dubai'];
          const picked = opts.filter(() => rng.chance(0.6));
          if (picked.length === 0) picked.push(opts[0]);
          return { date: safeDate, comment: '', secondaryComment: '', destinations: picked };
        }

        // Buyer QC Inline Columns (Strictly separate from GPQ Personal Inline!)
        if (catId === 'cat-11-sewing-inline' || catId === 'cat-12-packing-inline') {
          const roll = rng.next();
          const isFail = roll < 0.14;
          const comment = isFail ? 'Fail' : 'Pass';
          const band = isFail ? 'Red' : roll < 0.34 ? 'Yellow' : 'Green';
          return {
            date: safeDate,
            comment,
            secondaryComment: band,
            destinations: [],
            hasFailRetryHistory: !isFail && rng.chance(0.2),
          };
        }

        // Pre-Final / Final / Port-DC populated on followUp sheet (Pre-Final & Final also get GPQ activity history below)
        if (catId === 'cat-15-pre-final') {
          if (archetype === 3 && rng.chance(0.5)) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          const isFail = archetype === 2 && rng.chance(0.3);
          return {
            date: safeDate,
            comment: isFail ? 'Fail' : 'Pass',
            secondaryComment: isFail ? rng.pick(PRE_FINAL_FAILURE_REASONS) : '',
            destinations: [],
            hasFailRetryHistory: !isFail && rng.chance(0.2),
          };
        }

        if (catId === 'cat-16-final-inspection') {
          const shippedTotal = order.colorLines.reduce((s, l) => s + l.shippedQty, 0);
          if (shippedTotal === 0 && archetype >= 3) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          const isFail = shippedTotal === 0 && rng.chance(0.18);
          return {
            date: safeDate,
            comment: isFail ? 'Fail' : 'Pass',
            secondaryComment: isFail ? rng.pick(FINAL_FAILURE_REASONS) : '',
            destinations: [],
            hasFailRetryHistory: !isFail && rng.chance(0.18),
          };
        }

        if (catId === 'cat-17-port-dc') {
          const shippedTotal = order.colorLines.reduce((s, l) => s + l.shippedQty, 0);
          if (shippedTotal === 0) {
            return { date: '', comment: '', secondaryComment: '', destinations: [] };
          }
          return {
            date: safeDate,
            comment: rng.chance(0.92) ? 'Pass' : 'Fail',
            secondaryComment: '',
            destinations: [],
          };
        }

        // Default status options (Fabric, Print, Trim, Size Set, GS Test Garments, Custom Wash)
        if (cfg.statusOptions.length > 0 && rng.chance(0.82)) {
          return {
            date: safeDate,
            comment: cfg.statusOptions[0],
            secondaryComment: '',
            destinations: [],
          };
        }
        return { date: '', comment: '', secondaryComment: '', destinations: [] };
      };

      const makeHistory = (
        date: string,
        comment: string,
        secondary: string,
        dests: string[],
        level: 'ORDER_WISE' | 'COLOR_WISE',
        line?: OrderColorLine,
        hasFailRetry?: boolean
      ): FollowUpHistoryEntry[] => {
        if (!date && !comment && dests.length === 0) return [];
        const entries: FollowUpHistoryEntry[] = [
          {
            id: `fuh-demo-${order.id}-${cfg.categoryId}-${line?.id || 'ord'}-1`,
            updatedAt: `${date || refDate}T14:20:00.000Z`,
            updatedByUserId: ownerUser.id,
            updatedByUserName: ownerUser.fullName,
            date,
            comment,
            secondaryComment: secondary || undefined,
            destinations: dests,
            level,
            colorLineId: line?.id,
            colorName: line?.colorName,
          },
        ];
        if (hasFailRetry && date) {
          entries.push({
            id: `fuh-demo-${order.id}-${cfg.categoryId}-${line?.id || 'ord'}-0`,
            updatedAt: `${addDays(date, -4)}T11:10:00.000Z`,
            updatedByUserId: ownerUser.id,
            updatedByUserName: ownerUser.fullName,
            date: addDays(date, -4),
            comment: 'Fail',
            secondaryComment: 'Initial submission rejected; corrected and re-audited.',
            destinations: [],
            level,
            colorLineId: line?.id,
            colorName: line?.colorName,
          });
        }
        return entries;
      };

      if (cfg.followUpLevel === 'COLOR_WISE') {
        order.colorLines.forEach((line, cIdx) => {
          const val = pickCommentForCategory(cIdx);
          followUpRecords.push({
            id: `fur-${order.id}-${cfg.categoryId}-${line.id}`,
            buyerId: order.buyerId,
            orderId: order.id,
            colorLineId: line.id,
            categoryId: cfg.categoryId,
            followUpLevel: 'COLOR_WISE',
            date: val.date,
            comment: val.comment,
            secondaryComment: val.secondaryComment || undefined,
            destinations: val.destinations,
            updatedByUserId: val.comment ? ownerUser.id : '',
            updatedByUserName: val.comment ? ownerUser.fullName : '',
            updatedAt: val.comment ? `${val.date || refDate}T14:20:00.000Z` : '',
            history: makeHistory(
              val.date,
              val.comment,
              val.secondaryComment,
              val.destinations,
              'COLOR_WISE',
              line,
              val.hasFailRetryHistory
            ),
          });

          // Sync Buyer QC Inline / Pre-Final / Final / Port-DC to order.inspections
          const stageMap: Record<string, InspectionRecord['stage']> = {
            'cat-11-sewing-inline': 'Sewing Inline',
            'cat-12-packing-inline': 'Packing Inline',
            'cat-15-pre-final': 'Pre-Final',
            'cat-16-final-inspection': 'Final',
            'cat-17-port-dc': 'Port / DC',
          };
          const stage = stageMap[cfg.categoryId];
          if (stage && (val.comment === 'Pass' || val.comment === 'Fail')) {
            order.inspections.push({
              id: `insp-demo-${order.id}-${cfg.categoryId}-${line.id}`,
              stage,
              colorLineId: line.id,
              colorName: line.colorName,
              result: val.comment === 'Pass' ? 'PASS' : 'FAIL',
              failReason:
                val.comment === 'Fail'
                  ? val.secondaryComment ||
                    `${stage} marked Fail (${line.colorName})`
                  : undefined,
              inspectorId: ownerUser.id,
              inspectedAt: val.date || refDate,
            });
          }
        });
      } else {
        const val = pickCommentForCategory(0);
        followUpRecords.push({
          id: `fur-${order.id}-${cfg.categoryId}`,
          buyerId: order.buyerId,
          orderId: order.id,
          categoryId: cfg.categoryId,
          followUpLevel: 'ORDER_WISE',
          date: val.date,
          comment: val.comment,
          secondaryComment: val.secondaryComment || undefined,
          destinations: val.destinations,
          updatedByUserId: val.comment ? ownerUser.id : '',
          updatedByUserName: val.comment ? ownerUser.fullName : '',
          updatedAt: val.comment ? `${val.date || refDate}T14:20:00.000Z` : '',
          history: makeHistory(
            val.date,
            val.comment,
            val.secondaryComment,
            val.destinations,
            'ORDER_WISE',
            undefined,
            val.hasFailRetryHistory
          ),
        });

        const stageMap: Record<string, InspectionRecord['stage']> = {
          'cat-11-sewing-inline': 'Sewing Inline',
          'cat-12-packing-inline': 'Packing Inline',
          'cat-15-pre-final': 'Pre-Final',
          'cat-16-final-inspection': 'Final',
          'cat-17-port-dc': 'Port / DC',
        };
        const stage = stageMap[cfg.categoryId];
        const firstLine = order.colorLines[0];
        if (stage && firstLine && (val.comment === 'Pass' || val.comment === 'Fail')) {
          order.inspections.push({
            id: `insp-demo-${order.id}-${cfg.categoryId}`,
            stage,
            colorLineId: firstLine.id,
            colorName: firstLine.colorName,
            result: val.comment === 'Pass' ? 'PASS' : 'FAIL',
            failReason:
              val.comment === 'Fail'
                ? val.secondaryComment || `${stage} audit Fail`
                : undefined,
            inspectorId: ownerUser.id,
            inspectedAt: val.date || refDate,
          });
        }
      }
    }
  }

  // 9. Standalone Inspection Entry Records (independent inspection-only records across multiple lots)
  const inspectionTypes = DEFAULT_INSPECTION_TYPES.map((t) => ({ ...t }));
  const standaloneInspections: StandaloneInspectionRecord[] = [];
  for (let sIdx = 0; sIdx < 24; sIdx += 1) {
    const buyer = buyers[7 + (sIdx % 3)]; // Primarily Horizon, Alba, Fjord inspection-only flows
    const gpq = users.find((u) => u.id === buyer.assignedGpqId) || users[8];
    const tmpl = STYLE_TEMPLATES[sIdx % STYLE_TEMPLATES.length];
    const typeOpt = inspectionTypes[sIdx % inspectionTypes.length];
    const orderNum = `INSP-${buyer.buyerCode.split('-')[0]}-${9100 + Math.floor(sIdx / 2)}`;
    const lotNum = `LOT-${(sIdx % 2) + 1}`;
    const totalQty = rng.int(2000, 9000);
    const result: StandaloneInspectionRecord['inspectionResult'] =
      sIdx % 6 === 0 ? 'FAIL' : sIdx % 7 === 0 ? 'PENDING' : 'PASS';
    const inspDate = addDays(refDate, -rng.int(1, 55));

    standaloneInspections.push({
      id: `stand-demo-${String(sIdx + 1).padStart(3, '0')}`,
      merchandiserName: DEMO_MERCHANDISERS[sIdx % DEMO_MERCHANDISERS.length],
      assignedGpqId: gpq.id,
      assignedGpqName: gpq.fullName,
      buyerId: buyer.id,
      buyerName: buyer.buyerName,
      customer: `${buyer.buyerName} Direct`,
      orderNumber: orderNum,
      lotNumber: lotNum,
      styleCode: `${buyer.buyerCode.split('-')[0]}-EX-${300 + sIdx}`,
      styleDescription: `${tmpl.desc} (Inspection Only)`,
      season: seasonNames[sIdx % seasonNames.length],
      productGroup: tmpl.group,
      productTypeId: ptLookup.get(tmpl.type),
      productType: tmpl.type,
      shipDatePO: addDays(inspDate, 10),
      shipDateRevised: addDays(inspDate, 12),
      comboMainColorCode: DEMO_COLORS[sIdx % DEMO_COLORS.length],
      totalOrderQty: totalQty,
      totalShippedQty: result === 'PASS' ? totalQty : 0,
      inspectionTypeId: typeOpt.id,
      inspectionTypeName: typeOpt.name,
      inspectionResult: result,
      inspectionDate: inspDate,
      failReason:
        result === 'FAIL' ? rng.pick(FINAL_FAILURE_REASONS) : undefined,
      isDemo: true,
      createdByUserId: gpq.id,
      createdAt: `${inspDate}T16:00:00.000Z`,
      updatedAt: nowIso,
    });
  }

  // 10. GPQ Sample Types & Test Categories
  const gpqSampleTypes = createInitialGpqSampleTypes();
  const gpqTestCategories = createInitialGpqTestCategories();

  // 11. 2+ Consecutive Full Months + Historical 6-Month Trend of GPQ Daily Submissions & Attendance
  //     Primary full consecutive months: Oct 2026 (2026-10-01..31), Nov 2026 (2026-11-01..30), Dec 2026 MTD (2026-12-01..11)
  //     Plus Jul, Aug, Sep 2026 (6 days each) for 6-month trend continuity!
  const gpqAttendanceRecords: GpqAttendanceRecord[] = [];
  const gpqDailySubmissions: GpqDailySubmission[] = [];
  const gpqActivityEntries: GpqActivityEntry[] = [];
  const gpqInspectionAttempts: GpqInspectionAttemptRecord[] = [];
  const activities: DailyActivity[] = [];

  const ordersByBuyerMap = new Map<string, GarmentOrder[]>();
  for (const o of orders) {
    const arr = ordersByBuyerMap.get(o.buyerId);
    if (arr) arr.push(o);
    else ordersByBuyerMap.set(o.buyerId, [o]);
  }

  // Build list of target dates
  const activityDates: Array<{ date: string; isHistoricalSparse: boolean }> = [];
  // Jul, Aug, Sep 2026 sparse trend dates (10 working days per month)
  for (const m of [7, 8, 9]) {
    const daysInM = new Date(2026, m, 0).getDate();
    for (let d = 2; d <= daysInM; d += 3) {
      const dt = new Date(Date.UTC(2026, m - 1, d));
      const dow = dt.getUTCDay();
      if (dow === 5 || dow === 6) continue; // skip Fri/Sat
      activityDates.push({ date: isoDate(2026, m, d), isHistoricalSparse: true });
    }
  }
  // Full Oct 2026, Nov 2026, and Dec 1-11 2026 (every weekday Mon-Fri / Sun-Thu -> match getMissingWeekdaysInMonth Mon-Fri)
  for (const [m, maxDay] of [
    [10, 31],
    [11, 30],
    [12, 11],
  ] as const) {
    for (let d = 1; d <= maxDay; d += 1) {
      const dt = new Date(Date.UTC(2026, m - 1, d));
      const dow = dt.getUTCDay();
      // Weekday Mon..Fri (1..5), matching monthlyPerformanceEngine getMissingWeekdaysInMonth
      if (dow === 0 || dow === 6) continue;
      activityDates.push({ date: isoDate(2026, m, d), isHistoricalSparse: false });
    }
  }

  let seqEntryCounter = 1;
  let seqAttemptCounter = 1;
  let seqDailyLogCounter = 1;

  // Create attendance & activities per GPQ member
  for (const spec of gpqUserSpecs) {
    const memberOrders = spec.buyers.flatMap(
      (bId) => ordersByBuyerMap.get(bId) || []
    );
    const fallbackOrders = memberOrders.length > 0 ? memberOrders : orders.slice(0, 20);

    for (let dIdx = 0; dIdx < activityDates.length; dIdx += 1) {
      const { date, isHistoricalSparse } = activityDates[dIdx];
      // Inactive user stops submitting after October 2026
      if (spec.status === 'Inactive' && date > '2026-10-25') {
        continue;
      }

      // Skip ~1 weekday per month for realism on developing/steady users (except Dec 10 & 11 keep populated!)
      if (
        !isHistoricalSparse &&
        date < '2026-12-10' &&
        spec.tier !== 'HIGH' &&
        rng.chance(0.05)
      ) {
        continue;
      }

      // Determine attendance status realistically
      let attStatus: GpqAttendanceStatus = 'Present';
      let attReason: string | undefined;
      let attOutsideNote: string | undefined;

      if (!isHistoricalSparse && date < '2026-12-11') {
        const roll = rng.next();
        const leaveThreshold =
          spec.tier === 'HIGH' ? 0.04 : spec.tier === 'STEADY' ? 0.08 : 0.13;
        const absentThreshold =
          spec.tier === 'HIGH'
            ? leaveThreshold
            : spec.tier === 'STEADY'
            ? leaveThreshold + 0.03
            : leaveThreshold + 0.07;
        const outsideThreshold = absentThreshold + 0.09;

        if (roll < leaveThreshold) {
          attStatus = 'Leave';
          attReason = rng.pick(LEAVE_REASONS);
        } else if (roll < absentThreshold) {
          attStatus = 'Absent';
          attReason = rng.pick(ABSENT_REASONS);
        } else if (roll < outsideThreshold) {
          attStatus = 'Official Outside Work';
          attOutsideNote = `${rng.pick(OUTSIDE_WORK_PURPOSES)} — Full-day vendor follow-up`;
        }
      } else if (date === '2026-12-11' && spec.id === 'usr-demo-10') {
        attStatus = 'Official Outside Work';
        attOutsideNote = 'Intertek Lab Textile Colorfastness Witness (Gazipur)';
      }

      const submissionId = `gpqsub-demo-${date}-${spec.id}`;
      const attendanceId = `gpqatt-demo-${date}-${spec.id}`;
      const createdTs = `${date}T17:30:00.000Z`;
      const primaryBuyerId = spec.buyers[dIdx % spec.buyers.length] || buyers[0].id;
      const primaryBuyer = buyers.find((b) => b.id === primaryBuyerId) || buyers[0];

      const isDraft =
        date === '2026-12-11' && spec.id === 'usr-demo-11'; // 1 active draft for realism
      const submissionStatus = isDraft ? 'DRAFT' : 'SUBMITTED';

      gpqAttendanceRecords.push({
        id: attendanceId,
        gpqUserId: spec.id,
        employeeId: spec.empId,
        gpqMemberName: spec.name,
        activityDate: date,
        status: attStatus,
        reason: attReason,
        outsideWorkNote: attOutsideNote,
        submissionStatus,
        createdAt: createdTs,
        updatedAt: createdTs,
        createdBy: spec.name,
        updatedBy: spec.name,
      });

      const awarenessPostCount =
        attStatus === 'Present' && rng.chance(spec.tier === 'HIGH' ? 0.45 : 0.3)
          ? rng.int(1, 3)
          : 0;

      gpqDailySubmissions.push({
        id: submissionId,
        gpqUserId: spec.id,
        employeeId: spec.empId,
        gpqMemberName: spec.name,
        activityDate: date,
        assignedBuyerFilterId: primaryBuyer.id,
        attendanceId,
        awarenessPostCount,
        submissionStatus,
        submittedAt: submissionStatus === 'SUBMITTED' ? createdTs : undefined,
        createdAt: createdTs,
        updatedAt: createdTs,
        createdBy: spec.name,
        updatedBy: spec.name,
      });

      if (attStatus === 'Leave' || attStatus === 'Absent') {
        continue;
      }

      if (attStatus === 'Official Outside Work') {
        const purpose = rng.pick(OUTSIDE_WORK_PURPOSES);
        gpqActivityEntries.push({
          id: `gpqact-demo-${seqEntryCounter++}`,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: primaryBuyer.id,
          buyerName: primaryBuyer.buyerName,
          activityType: 'OUTSIDE_WORK',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `${purpose} (6.5 hrs) — ${attOutsideNote}`,
          result: 'LOGGED',
          outsideWorkPurpose: purpose,
          outsideWorkNote: attOutsideNote,
          outsideWorkDuration: '6.5 hrs',
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });
        continue;
      }

      // Present Day Activities
      const orderPick = fallbackOrders[(dIdx * 3 + seqEntryCounter) % fallbackOrders.length];
      const linePick =
        orderPick.colorLines[dIdx % orderPick.colorLines.length] || orderPick.colorLines[0];

      // A. GPQ Personal Inline Inspection (STRICTLY ISOLATED from Buyer QC Inline!)
      const inlineSessions =
        spec.tier === 'HIGH'
          ? rng.int(3, 5)
          : spec.tier === 'STEADY'
          ? rng.int(2, 4)
          : rng.int(1, 3);
      const inlineFailRate =
        spec.tier === 'HIGH' ? 0.06 : spec.tier === 'STEADY' ? 0.14 : 0.28;
      let inlineFailed = 0;
      for (let k = 0; k < inlineSessions; k += 1) {
        if (rng.chance(inlineFailRate)) inlineFailed += 1;
      }
      const inlinePassed = Math.max(0, inlineSessions - inlineFailed);
      const garmentsChecked = inlineSessions * rng.int(18, 28);
      const defectsFound =
        inlineFailed * rng.int(2, 5) + (rng.chance(0.45) ? rng.int(1, 2) : 0);
      const inlineReasons =
        defectsFound > 0
          ? [rng.pick(INLINE_FAILURE_REASONS)]
          : undefined;

      gpqActivityEntries.push({
        id: `gpqact-demo-${seqEntryCounter++}`,
        submissionId,
        gpqUserId: spec.id,
        employeeId: spec.empId,
        gpqMemberName: spec.name,
        activityDate: date,
        buyerId: orderPick.buyerId,
        buyerName: orderPick.buyerName,
        orderId: orderPick.id,
        orderNumber: orderPick.orderNumber,
        styleDescription: orderPick.styleDescription,
        colorLineId: linePick.id,
        colorName: linePick.colorName,
        activityType: 'GPQ_INLINE',
        source: 'GPQ_DAILY_ACTIVITY',
        activityDetails: `${inlineSessions} Inline (${inlinePassed} Pass, ${inlineFailed} Fail) · ${garmentsChecked} pcs checked · ${defectsFound} defects`,
        result:
          inlineFailed > 0 && inlinePassed > 0
            ? 'MIXED'
            : inlineFailed > 0
            ? 'FAIL'
            : 'PASS',
        inlineConducted: inlineSessions,
        inlinePassed,
        inlineFailed,
        garmentsChecked,
        defectsFound,
        failureReasons: inlineReasons,
        submissionStatus,
        createdAt: createdTs,
        updatedAt: createdTs,
        createdBy: spec.name,
        updatedBy: spec.name,
      });

      // B. Pre-Final Inspection (every ~3rd day, synced with attempt history + followUpRecords)
      if (dIdx % 3 === 0) {
        const pfOrder = fallbackOrders[(dIdx + 5) % fallbackOrders.length];
        const pfLine = pfOrder.colorLines[0];
        const pfPassChance =
          spec.tier === 'HIGH' ? 0.92 : spec.tier === 'STEADY' ? 0.84 : 0.72;
        const pfResult: 'PASS' | 'FAIL' = rng.chance(pfPassChance) ? 'PASS' : 'FAIL';
        const pfReason =
          pfResult === 'FAIL' ? rng.pick(PRE_FINAL_FAILURE_REASONS) : undefined;
        const entryId = `gpqact-demo-${seqEntryCounter++}`;

        gpqActivityEntries.push({
          id: entryId,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: pfOrder.buyerId,
          buyerName: pfOrder.buyerName,
          orderId: pfOrder.id,
          orderNumber: pfOrder.orderNumber,
          styleDescription: pfOrder.styleDescription,
          colorLineId: pfLine.id,
          colorName: pfLine.colorName,
          activityType: 'PRE_FINAL',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `Pre-Final Inspection: ${pfResult}${
            pfReason ? ` — ${pfReason}` : ''
          }`,
          result: pfResult,
          inspectionResult: pfResult,
          failureReason: pfReason,
          inspectionNotes:
            pfResult === 'PASS'
              ? 'Finishing & assortment verified; approved for final packing.'
              : 'Hold released pending CAPA verification.',
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });

        if (submissionStatus === 'SUBMITTED') {
          gpqInspectionAttempts.push({
            id: `attempt-demo-${seqAttemptCounter++}`,
            sourceEntryId: entryId,
            stage: 'Pre-Final',
            buyerId: pfOrder.buyerId,
            orderId: pfOrder.id,
            orderNumber: pfOrder.orderNumber,
            colorLineId: pfLine.id,
            colorName: pfLine.colorName,
            result: pfResult,
            failureReason: pfReason,
            gpqUserId: spec.id,
            gpqMemberName: spec.name,
            activityDate: date,
            createdAt: createdTs,
          });
        }
      }

      // C. Final Inspection (every ~4th day)
      if (dIdx % 4 === 1) {
        const fnOrder = fallbackOrders[(dIdx + 9) % fallbackOrders.length];
        const fnLine = fnOrder.colorLines[fnOrder.colorLines.length - 1];
        const fnPassChance =
          spec.tier === 'HIGH' ? 0.94 : spec.tier === 'STEADY' ? 0.85 : 0.74;
        const fnResult: 'PASS' | 'FAIL' = rng.chance(fnPassChance) ? 'PASS' : 'FAIL';
        const fnReason =
          fnResult === 'FAIL' ? rng.pick(FINAL_FAILURE_REASONS) : undefined;
        const entryId = `gpqact-demo-${seqEntryCounter++}`;

        gpqActivityEntries.push({
          id: entryId,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: fnOrder.buyerId,
          buyerName: fnOrder.buyerName,
          orderId: fnOrder.id,
          orderNumber: fnOrder.orderNumber,
          styleDescription: fnOrder.styleDescription,
          colorLineId: fnLine.id,
          colorName: fnLine.colorName,
          activityType: 'FINAL',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `Final Inspection: ${fnResult}${
            fnReason ? ` — ${fnReason}` : ''
          }`,
          result: fnResult,
          inspectionResult: fnResult,
          failureReason: fnReason,
          inspectionNotes:
            fnResult === 'PASS'
              ? 'AQL 1.5 carton audit cleared for shipment release.'
              : 'Re-inspection scheduled post corrective rework.',
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });

        if (submissionStatus === 'SUBMITTED') {
          gpqInspectionAttempts.push({
            id: `attempt-demo-${seqAttemptCounter++}`,
            sourceEntryId: entryId,
            stage: 'Final',
            buyerId: fnOrder.buyerId,
            orderId: fnOrder.id,
            orderNumber: fnOrder.orderNumber,
            colorLineId: fnLine.id,
            colorName: fnLine.colorName,
            result: fnResult,
            failureReason: fnReason,
            gpqUserId: spec.id,
            gpqMemberName: spec.name,
            activityDate: date,
            createdAt: createdTs,
          });
        }
      }

      // D. PP Meeting (every ~5th day)
      if (dIdx % 5 === 2) {
        const ppOrder = fallbackOrders[(dIdx + 12) % fallbackOrders.length];
        const ppLine = ppOrder.colorLines[0];
        gpqActivityEntries.push({
          id: `gpqact-demo-${seqEntryCounter++}`,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: ppOrder.buyerId,
          buyerName: ppOrder.buyerName,
          orderId: ppOrder.id,
          orderNumber: ppOrder.orderNumber,
          styleDescription: ppOrder.styleDescription,
          colorLineId: ppLine.id,
          colorName: ppLine.colorName,
          activityType: 'PP_MEETING',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails:
            'PP Meeting conducted — Size-set fit comments, stitch SPI & tolerance verified with floor IE.',
          result: 'LOGGED',
          ppMeetingNote:
            'Size-set fit comments, stitch SPI & tolerance verified with floor IE.',
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });
      }

      // E. Sample Checking (every 2nd day)
      if (dIdx % 2 === 0) {
        const st = gpqSampleTypes[dIdx % gpqSampleTypes.length];
        const qty = rng.int(2, 6);
        gpqActivityEntries.push({
          id: `gpqact-demo-${seqEntryCounter++}`,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: primaryBuyer.id,
          buyerName: primaryBuyer.buyerName,
          activityType: 'SAMPLE_CHECK',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `${st.name}: ${qty} checked`,
          result: 'LOGGED',
          sampleTypeId: st.id,
          sampleTypeName: st.name,
          quantityChecked: qty,
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });
      }

      // F. Test Garment Checking (every 3rd day)
      if (dIdx % 3 === 1) {
        const tc = gpqTestCategories[dIdx % gpqTestCategories.length];
        const qty = rng.int(2, 5);
        gpqActivityEntries.push({
          id: `gpqact-demo-${seqEntryCounter++}`,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: primaryBuyer.id,
          buyerName: primaryBuyer.buyerName,
          activityType: 'TEST_GARMENT_CHECK',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `${tc.name}: ${qty} checked`,
          result: 'LOGGED',
          testCategoryId: tc.id,
          testCategoryName: tc.name,
          quantityChecked: qty,
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });
      }

      // G. Awareness Post
      if (awarenessPostCount > 0) {
        gpqActivityEntries.push({
          id: `gpqact-demo-${seqEntryCounter++}`,
          submissionId,
          gpqUserId: spec.id,
          employeeId: spec.empId,
          gpqMemberName: spec.name,
          activityDate: date,
          buyerId: primaryBuyer.id,
          buyerName: primaryBuyer.buyerName,
          activityType: 'AWARENESS_POST',
          source: 'GPQ_DAILY_ACTIVITY',
          activityDetails: `${awarenessPostCount} Awareness Post(s) conducted`,
          result: 'LOGGED',
          awarenessCount: awarenessPostCount,
          submissionStatus,
          createdAt: createdTs,
          updatedAt: createdTs,
          createdBy: spec.name,
          updatedBy: spec.name,
        });
      }

      // H. Daily Activities Log entries (for Daily Activities View)
      if (!isHistoricalSparse && dIdx % 6 === 0 && activities.length < 75) {
        activities.push({
          id: `act-demo-${seqDailyLogCounter++}`,
          date,
          gpqUserId: spec.id,
          buyerId: orderPick.buyerId,
          orderId: orderPick.id,
          activityType: rng.pick([
            'PP Meeting Audit',
            'Inline Roving Floor Check',
            'GS Test Lab Follow-Up',
            'Pre-Final Carton Verification',
            'Trim Card & Shade Band Review',
          ]),
          remarks: `${orderPick.orderNumber} (${linePick.colorName}) — Floor inspection & buyer CAPA sync completed.`,
          status: rng.chance(0.8)
            ? 'Completed'
            : rng.chance(0.5)
            ? 'In Progress'
            : 'Action Required',
          isDemo: true,
          createdAt: createdTs,
        });
      }
    }
  }

  // Ensure chronological descending order for display tables
  gpqDailySubmissions.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  gpqAttendanceRecords.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  gpqActivityEntries.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  gpqInspectionAttempts.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  activities.sort((a, b) => b.date.localeCompare(a.date));

  // 12. Monthly Calendar Settings (Oct, Nov, Dec 2026) & Demo Manager Reviews
  //     Keep monthlyScoringConfig.approved = false so "Score Not Configured" displays faithfully
  const monthlyCalendarSettings: MonthlyCalendarSetting[] = [
    {
      id: 'cal-2026-10',
      year: 2026,
      month: 10,
      workingDays: 22,
      countOfficialOutsideWorkAsPresent: true,
      countApprovedLeaveAsExcused: true,
      notes: 'DEMO · October 2026 standard 22 working days',
      configuredByUserName: 'Marcus Vance',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 'cal-2026-11',
      year: 2026,
      month: 11,
      workingDays: 21,
      countOfficialOutsideWorkAsPresent: true,
      countApprovedLeaveAsExcused: true,
      notes: 'DEMO · November 2026 standard 21 working days',
      configuredByUserName: 'Marcus Vance',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: 'cal-2026-12',
      year: 2026,
      month: 12,
      workingDays: 9,
      countOfficialOutsideWorkAsPresent: true,
      countApprovedLeaveAsExcused: true,
      notes: 'DEMO · December 2026 MTD (1-11 Dec: 9 working weekdays)',
      configuredByUserName: 'Marcus Vance',
      updatedAt: nowIso,
    },
  ];

  const monthlyManagerReviews: MonthlyManagerReview[] = gpqUserSpecs
    .slice(0, 6)
    .map((spec) => ({
      id: `mrev-${spec.id}-2026-11`,
      gpqUserId: spec.id,
      year: 2026,
      month: 11,
      keyAchievements:
        spec.tier === 'HIGH'
          ? 'DEMO: Maintained >92% inspection pass rate across assigned buyers with consistent daily activity discipline.'
          : 'DEMO: Executed steady inline roving audits and timely Pre-Final defect escalation.',
      areasForImprovement:
        spec.tier === 'HIGH'
          ? 'DEMO: Continue mentoring junior inspectors on shade-band sign-offs.'
          : 'DEMO: Tighten early seam-puckering escalation during initial line setup.',
      managerComments:
        'DEMO EVALUATION NOTE: Generated from isolated Demo Environment operational records.',
      nextMonthFocus: 'Zero missed daily activity logs & proactive PP Meeting documentation.',
      nextMonthTarget: 'Maintain <=2% defect leakage on Final Inspection lots.',
      recognitionNote:
        spec.tier === 'HIGH' ? 'DEMO: Strong Quality Consistency' : undefined,
      reviewedByUserId: 'usr-demo-01',
      reviewedByUserName: 'Marcus Vance',
      reviewDate: '2026-12-02',
      updatedAt: '2026-12-02T11:00:00.000Z',
      history: [],
    }));

  // 13. Generate Realistic Production Lots & Order Closing Reports (Single-lot + Split Multi-Lot Orders)
  const orderLots: OrderLot[] = [];
  const productionHistoryRecords: ProductionHistoryRecord[] = [];
  const buyerLookup = new Map(buyers.map((b) => [b.id, b]));
  const userLookup = new Map(users.map((u) => [u.id, u]));

  let lotSeq = 1;
  let phSeq = 1;

  for (let oIdx = 0; oIdx < orders.length; oIdx += 1) {
    const order = orders[oIdx];
    const orderTotalQty = order.colorLines.reduce((s, c) => s + c.quantity, 0);
    const orderShippedQty = order.colorLines.reduce((s, c) => s + c.shippedQty, 0);
    const buyer = buyerLookup.get(order.buyerId);
    const gpqId = order.assignedGpqId || buyer?.assignedGpqId || order.createdByUserId;
    const gpqUser = userLookup.get(gpqId) || users[1];

    const finalInsp = (order.inspections || []).find(
      (i) => i.stage === 'Final' && i.result === 'PASS'
    );
    const isFullyShipped = orderTotalQty > 0 && orderShippedQty >= orderTotalQty;

    // Keep 5 legacy unconfigured orders (0 OrderLot rows) to validate "Lots Not Configured" behavior
    const isLegacyUnconfigured =
      oIdx === 7 || oIdx === 17 || oIdx === 27 || oIdx === 37 || oIdx === 47;
    if (isLegacyUnconfigured) {
      continue;
    }

    const isThreeLotOrder = oIdx % 15 === 0;
    const isTwoLotOrder = !isThreeLotOrder && oIdx % 5 === 0;

    const lotDefinitions: Array<{
      lotNumber: string;
      lotQty: number;
      shipDatePO: string;
      shipDateRevised: string;
      notes?: string;
      fiCompleted: boolean;
      fiDate: string;
      physShipped: number;
      createReport: boolean;
      hasDateRevision?: boolean;
    }> = [];

    if (isThreeLotOrder) {
      const lot1Qty = Math.round((orderTotalQty * 0.4) / 50) * 50 || Math.floor(orderTotalQty / 3);
      const lot2Qty = Math.round((orderTotalQty * 0.35) / 50) * 50 || Math.floor(orderTotalQty / 3);
      const lot3Qty = Math.max(100, orderTotalQty - lot1Qty - lot2Qty);

      const po1 = order.shipDatePO;
      const rev1 = order.shipDateRevised;
      const po2 = addDays(po1, 10);
      const rev2 = addDays(po2, 4);
      const po3 = addDays(po1, 22);
      const rev3 = addDays(po3, 5);

      const lot1Closed = isFullyShipped || Boolean(finalInsp) || oIdx % 30 === 0;
      const lot2Closed = isFullyShipped;
      const lot3Closed = isFullyShipped && oIdx % 30 === 0;

      const fi1Date =
        finalInsp?.inspectedAt ||
        (rev1 <= refDate ? addDays(rev1, -2) : addDays(refDate, -5));
      const fi2Date = addDays(fi1Date, 5) <= refDate ? addDays(fi1Date, 5) : addDays(refDate, -2);
      const fi3Date = addDays(fi2Date, 4) <= refDate ? addDays(fi2Date, 4) : addDays(refDate, -1);

      lotDefinitions.push(
        {
          lotNumber: 'LOT-01',
          lotQty: lot1Qty,
          shipDatePO: po1,
          shipDateRevised: rev1,
          notes: 'First vessel allocation',
          fiCompleted: lot1Closed,
          fiDate: lot1Closed ? fi1Date : '',
          physShipped: isFullyShipped ? lot1Qty : Math.min(lot1Qty, orderShippedQty),
          createReport: lot1Closed,
          hasDateRevision: rev1 !== po1,
        },
        {
          lotNumber: 'LOT-02',
          lotQty: lot2Qty,
          shipDatePO: po2,
          shipDateRevised: rev2,
          notes: 'Mid-month container split',
          fiCompleted: lot2Closed,
          fiDate: lot2Closed ? fi2Date : '',
          physShipped: isFullyShipped
            ? lot2Qty
            : Math.max(0, Math.min(lot2Qty, orderShippedQty - lot1Qty)),
          createReport: lot2Closed,
          hasDateRevision: true,
        },
        {
          lotNumber: 'LOT-03',
          lotQty: lot3Qty,
          shipDatePO: po3,
          shipDateRevised: rev3,
          notes: 'Final balance shipment lot',
          fiCompleted: lot3Closed,
          fiDate: lot3Closed ? fi3Date : '',
          physShipped: isFullyShipped
            ? lot3Qty
            : Math.max(0, orderShippedQty - lot1Qty - lot2Qty),
          createReport: lot3Closed,
          hasDateRevision: true,
        }
      );
    } else if (isTwoLotOrder) {
      const lot1Qty = Math.round((orderTotalQty * 0.55) / 50) * 50 || Math.floor(orderTotalQty / 2);
      const lot2Qty = Math.max(100, orderTotalQty - lot1Qty);
      const po1 = order.shipDatePO;
      const rev1 = order.shipDateRevised;
      const po2 = addDays(po1, 12);
      const rev2 = addDays(po2, 4);

      const lot1Closed = isFullyShipped || Boolean(finalInsp) || oIdx % 10 === 0;
      const lot2Closed = isFullyShipped && oIdx % 10 === 0; // Mixed split: Lot 1 Closed, Lot 2 On-Process
      const fi1Date =
        finalInsp?.inspectedAt ||
        (rev1 <= refDate ? addDays(rev1, -2) : addDays(refDate, -4));
      const fi2Date = addDays(fi1Date, 6) <= refDate ? addDays(fi1Date, 6) : addDays(refDate, -1);

      lotDefinitions.push({
        lotNumber: 'LOT-01',
        lotQty: lot1Qty,
        shipDatePO: po1,
        shipDateRevised: rev1,
        notes: 'Primary dispatch lot',
        fiCompleted: lot1Closed,
        fiDate: lot1Closed ? fi1Date : '',
        physShipped: isFullyShipped
          ? lot1Qty
          : Math.min(lot1Qty, orderShippedQty),
        createReport: lot1Closed,
        hasDateRevision: rev1 !== po1,
      });
      lotDefinitions.push({
        lotNumber: 'LOT-02',
        lotQty: lot2Qty,
        shipDatePO: po2,
        shipDateRevised: rev2,
        notes: 'Secondary staggered delivery',
        fiCompleted: lot2Closed,
        fiDate: lot2Closed ? fi2Date : '',
        physShipped: isFullyShipped
          ? lot2Qty
          : Math.max(0, orderShippedQty - lot1Qty),
        createReport: lot2Closed,
        hasDateRevision: true,
      });
    } else {
      const fiCompleted = Boolean(finalInsp) || isFullyShipped;
      const fiDate = fiCompleted
        ? finalInsp?.inspectedAt ||
          (order.shipDateRevised <= refDate
            ? addDays(order.shipDateRevised, -2)
            : addDays(refDate, -3))
        : '';
      lotDefinitions.push({
        lotNumber: 'LOT-01',
        lotQty: orderTotalQty,
        shipDatePO: order.shipDatePO,
        shipDateRevised: order.shipDateRevised,
        notes: 'Single full-order lot',
        fiCompleted,
        fiDate,
        physShipped: orderShippedQty,
        createReport: isFullyShipped || (Boolean(finalInsp) && oIdx % 3 !== 2),
        hasDateRevision: order.shipDateRevised !== order.shipDatePO,
      });
    }

    for (const def of lotDefinitions) {
      const lotId = `lot-demo-${String(lotSeq++).padStart(4, '0')}`;
      orderLots.push({
        id: lotId,
        buyerId: order.buyerId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        styleCode: order.styleCode,
        lotNumber: def.lotNumber,
        lotQty: def.lotQty,
        shipDatePO: def.shipDatePO,
        shipDateRevised: def.shipDateRevised,
        notes: def.notes,
        lotStatus: 'ACTIVE',
        history: def.hasDateRevision
          ? [
              {
                id: `lrev-demo-${lotSeq}`,
                revisedAt: nowIso,
                revisedByUserId: gpqUser.id,
                revisedByName: gpqUser.fullName,
                changeSummary: `Revised shipment date from ${def.shipDatePO} to ${def.shipDateRevised}`,
                previousLotNumber: def.lotNumber,
                previousLotQty: def.lotQty,
                previousShipDatePO: def.shipDatePO,
                previousShipDateRevised: def.shipDatePO,
              },
            ]
          : [],
        colorLineIds: order.colorLines.map((c) => c.id),
        finalInspectionCompleted: def.fiCompleted,
        finalInspectionResult: def.fiCompleted ? 'PASS' : 'PENDING',
        finalInspectionDate: def.fiDate || undefined,
        finalInspectionSource: finalInsp ? 'ORDER_INSPECTION' : 'LOT_ENTRY',
        finalInspectionRecordId: finalInsp?.id,
        physicalShippedQty: def.physShipped,
        gpqUserId: gpqId,
        isDemo: true,
        createdByUserId: gpqId,
        createdAt: order.createdAt,
        updatedAt: nowIso,
      });

      if (def.createReport && def.fiDate) {
        const cutQty = Math.round(def.lotQty * (1.03 + rng.next() * 0.03));
        const cutRej = Math.round(cutQty * (0.005 + rng.next() * 0.014));
        const totalInput = Math.max(def.lotQty, cutQty - cutRej - rng.int(10, 40));
        const sampleAndTest = rng.int(8, 28);
        const incRej = rng.int(6, Math.max(12, Math.round(def.lotQty * 0.01)));
        const cmpRej = rng.int(4, Math.max(10, Math.round(def.lotQty * 0.012)));
        const output = Math.max(
          100,
          totalInput - incRej - cmpRej - sampleAndTest - rng.int(0, 35)
        );
        const finReceived = output;
        const packedPcs = Math.max(
          50,
          finReceived - rng.int(15, Math.max(30, Math.round(def.lotQty * 0.02)))
        );
        // Realistic shipped quantity: slight under/over tolerance, independent from Order Qty
        const varianceRoll = rng.next();
        const shippedQty =
          def.physShipped > 0 && varianceRoll < 0.7
            ? def.physShipped
            : varianceRoll > 0.88
            ? Math.round(def.lotQty * 1.02)
            : Math.max(50, Math.min(packedPcs, Math.round(def.lotQty * (0.97 + rng.next() * 0.03))));
        const finRej = rng.int(3, Math.max(8, Math.round(def.lotQty * 0.006)));
        const othersSample = rng.int(2, 14);

        const inputs = {
          cuttingQty: cutQty,
          cuttingRejection: cutRej,
          totalInput,
          output,
          sampleAndTest,
          incompleteRejection: incRej,
          completeGmtsRejection: cmpRej,
          finishingReceived: finReceived,
          packedPcs,
          shippedQty,
          finishingRejection: finRej,
          othersSample,
        };
        const calculated = calculateProductionMetrics(inputs, def.lotQty);
        const closingDate =
          addDays(def.fiDate, 2) <= refDate ? addDays(def.fiDate, 2) : def.fiDate;
        const overShipped = shippedQty > def.lotQty;
        const hasRevision = phSeq % 7 === 0;

        productionHistoryRecords.push({
          id: `ph-demo-${String(phSeq++).padStart(4, '0')}`,
          buyerId: order.buyerId,
          buyerName: order.buyerName,
          orderId: order.id,
          orderNumber: order.orderNumber,
          styleCode: order.styleCode,
          styleDescription: order.styleDescription,
          season: order.season,
          productGroup: order.productGroup,
          productType: order.productType,
          merchandiserName: order.merchandiserName,
          gpqUserId: gpqId,
          gpqMemberName: gpqUser.fullName,
          lotId,
          lotNumber: def.lotNumber,
          lotQty: def.lotQty,
          orderQty: orderTotalQty,
          finalInspectionDate: def.fiDate,
          productionClosingDate: closingDate,
          entryDate: closingDate,
          enteredByUserId: gpqUser.id,
          enteredByName: gpqUser.fullName,
          inputs,
          calculated,
          overShipmentConfirmed: overShipped || undefined,
          overShipmentNote: overShipped
            ? 'Buyer +2% tolerance shipment approved by Merchandising Desk.'
            : undefined,
          remarks: hasRevision
            ? 'Reconciled carton leftover count with finishing floor.'
            : 'Closing report verified post-Final Inspection.',
          status: 'ACTIVE',
          revisionNumber: hasRevision ? 2 : 1,
          revisions: hasRevision
            ? [
                {
                  id: `phrev-demo-${phSeq}`,
                  revisionNumber: 1,
                  updatedAt: `${closingDate}T11:15:00.000Z`,
                  updatedByUserId: gpqUser.id,
                  updatedByName: gpqUser.fullName,
                  correctionReason:
                    'Updated packed & leftover pcs after final carton reconciliation.',
                  previousInputs: {
                    ...inputs,
                    packedPcs: Math.max(0, inputs.packedPcs - 15),
                    othersSample: inputs.othersSample + 4,
                  },
                  previousCalculated: calculateProductionMetrics(
                    {
                      ...inputs,
                      packedPcs: Math.max(0, inputs.packedPcs - 15),
                      othersSample: inputs.othersSample + 4,
                    },
                    def.lotQty
                  ),
                  previousProductionClosingDate: closingDate,
                  previousFinalInspectionDate: def.fiDate,
                  previousRemarks: 'Initial closing submission',
                },
              ]
            : [],
          isDemo: true,
          createdByUserId: gpqUser.id,
          createdByName: gpqUser.fullName,
          createdAt: `${closingDate}T16:30:00.000Z`,
          updatedByUserId: gpqUser.id,
          updatedByName: gpqUser.fullName,
          updatedAt: `${closingDate}T16:30:00.000Z`,
        });
      }
    }
  }

  // 14. Compute live Readiness Snapshots across all 220 demo orders
  const readinessTypes = DEFAULT_READINESS_TYPES.map((t) => ({ ...t }));
  const orderReadinessEvaluations = computeReadinessSnapshots(
    orders,
    buyers,
    readinessTypes,
    buyerReadinessRules,
    buyerFollowUpConfigs,
    followUpRecords
  );

  return {
    schemaVersion: 10,
    workspaceMode: 'DEMO',
    workspaceId: 'ws-demo',
    lastSavedAt: nowIso,
    storageFolderLabel: 'Isolated Demo Workspace (220 Orders · 2+ Months)',
    orders,
    buyers,
    users,
    activities,
    auditLogs: [
      {
        id: 'aud-demo-init-1',
        timestamp: nowIso,
        actorName: 'Marcus Vance',
        action: 'CREATE',
        entityType: 'DemoEnvironment',
        entityLabel: `${orders.length} Orders · ${buyers.length} Buyers`,
        details: `Generated complete isolated Demo Environment (${orders.length} orders, ${orderLots.length} lots, ${productionHistoryRecords.length} closing reports, ${gpqDailySubmissions.length} daily submissions across Jul–Dec 2026).`,
      },
    ],
    followUpCategories,
    buyerFollowUpConfigs,
    followUpRecords,
    seasonCategories,
    productGroupCategories,
    productTypeCategories,
    inspectionTypes,
    standaloneInspections,
    readinessTypes,
    buyerReadinessRules,
    readinessRuleVersions,
    orderReadinessEvaluations,
    gpqAttendanceRecords,
    gpqDailySubmissions,
    gpqActivityEntries,
    gpqSampleTypes,
    gpqTestCategories,
    gpqInspectionAttempts,
    monthlyScoringConfig: createInitialMonthlyScoringConfig(), // approved: false -> "Score Not Configured"
    monthlyCalendarSettings,
    monthlyRecognitionRules: createInitialMonthlyRecognitionRules(),
    monthlyManagerReviews,
    monthlyPerformanceSnapshots: [],
    orderLots,
    productionHistoryRecords,
  };
}
