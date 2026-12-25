import type { AppState, AuditSlip, StudentRecord } from '../types';

const FEMALE_FIRST_NAMES = [
  'Ayesha', 'Zainab', 'Fatima', 'Hira', 'Mahnoor', 'Sana', 'Laiba', 'Amna', 'Mehwish', 'Maryam',
  'Bushra', 'Sadia', 'Hafsa', 'Areeba', 'Nimra', 'Kiran', 'Sumbal', 'Rida', 'Iqra', 'Palwasha',
  'Spozhmay', 'Laila', 'Gulalai', 'Tabassum', 'Naila', 'Zara', 'Eman', 'Aimen', 'Bisma', 'Alina',
  'Hina', 'Rabia', 'Shanza', 'Komal', 'Sehrish', 'Sumaira', 'Aiman', 'Noor', 'Anam', 'Fariha',
  'Nadia', 'Saba', 'Kinza', 'Urooj', 'Anum', 'Maria', 'Sidra', 'Farah', 'Momina', 'Salma',
];

const KP_LAST_NAMES = [
  'Afridi', 'Yousafzai', 'Khattak', 'Bangash', 'Orakzai', 'Wazir', 'Shinwari', 'Durrani', 'Khalil', 'Mohmand',
  'Niazi', 'Khan', 'Malik', 'Qazi', 'Gilani', 'Siddiqui', 'Gul', 'Bibi', 'Rehman', 'Habib',
  'Farooq', 'Jehangir', 'Saleem', 'Tariq', 'Shah', 'Abbasi', 'Raza', 'Qureshi', 'Javed', 'Akram',
];

const WINGS: Array<{
  name: StudentRecord['wing'];
  code: string;
}> = [
  { name: 'Fatima', code: 'F' },
  { name: 'Ayesha', code: 'A' },
  { name: 'Khadija', code: 'K' },
  { name: 'Zainab', code: 'Z' },
];

const PROGRAMS = [
  'BS Computer Science',
  'BBA (Hons)',
  'BS Software Eng.',
  'BS Data Science',
  'BS Economics',
  'BS Accounting & Fin.',
];

const SEMESTERS = ['2nd Sem', '3rd Sem', '4th Sem', '5th Sem', '6th Sem', '7th Sem', '8th Sem'];

function buildStudents(): StudentRecord[] {
  const students: StudentRecord[] = [];
  const monthlyFee = 5750;

  // 270 female residents at PKR 5,750/month -> Expected Monthly Mess Fee = PKR 1,552,500
  // - 200 Paid in full (200 * 5,750 = PKR 1,150,000 collected)
  // - 30 Partial payers (30 * 2,875 = PKR 86,250 collected, PKR 86,250 current unpaid)
  // - 40 Defaulters (40 * 0 = PKR 0 collected, PKR 230,000 current unpaid)
  // Exact Cash Collected = PKR 1,236,250 | Current-Month Unpaid = PKR 316,250

  const specialDefaulters: Record<
    number,
    {
      name: string;
      room: string;
      wing: StudentRecord['wing'];
      program: string;
      semester: string;
      monthsUnpaid: number;
      priorArrears: number;
      lastPaymentDate: string;
      notes: string;
    }
  > = {
    14: {
      name: 'Palwasha Afridi',
      room: 'A-208',
      wing: 'Ayesha',
      program: 'BBA (Hons)',
      semester: '7th Sem',
      monthsUnpaid: 6,
      priorArrears: 69000,
      lastPaymentDate: '2026-06-08',
      notes: 'Carried-forward prior semester mess dues, farewell dinner charges & late surcharge (6+ mo overdue).',
    },
    41: {
      name: 'Gulalai Yousafzai',
      room: 'K-112',
      wing: 'Khadija',
      program: 'BS Computer Science',
      semester: '8th Sem',
      monthsUnpaid: 6,
      priorArrears: 66250,
      lastPaymentDate: '2026-06-12',
      notes: 'Legacy carry-forward balance over 6 months; degree clearance hold flagged for warden review.',
    },
    22: {
      name: 'Mahnoor Khattak',
      room: 'F-304',
      wing: 'Fatima',
      program: 'BS Economics',
      semester: '5th Sem',
      monthsUnpaid: 5,
      priorArrears: 23000,
      lastPaymentDate: '2026-07-05',
      notes: '5 months unpaid (4 prior cycles + current month).',
    },
    37: {
      name: 'Spozhmay Wazir',
      room: 'A-115',
      wing: 'Ayesha',
      program: 'BS Software Eng.',
      semester: '6th Sem',
      monthsUnpaid: 4,
      priorArrears: 17250,
      lastPaymentDate: '2026-08-11',
      notes: 'Written notice issued; installment plan discussed with guardian.',
    },
    63: {
      name: 'Laiba Bangash',
      room: 'K-209',
      wing: 'Khadija',
      program: 'BS Data Science',
      semester: '4th Sem',
      monthsUnpaid: 4,
      priorArrears: 17250,
      lastPaymentDate: '2026-08-19',
      notes: 'Awaiting HEC Need-Based Scholarship disbursement confirmation.',
    },
    78: {
      name: 'Mehwish Durrani',
      room: 'Z-107',
      wing: 'Zainab',
      program: 'BS Accounting & Fin.',
      semester: '6th Sem',
      monthsUnpaid: 3,
      priorArrears: 11500,
      lastPaymentDate: '2026-09-09',
      notes: '3 months overdue; guardian phone reminder scheduled.',
    },
    95: {
      name: 'Hira Shinwari',
      room: 'F-214',
      wing: 'Fatima',
      program: 'BBA (Hons)',
      semester: '3rd Sem',
      monthsUnpaid: 3,
      priorArrears: 11500,
      lastPaymentDate: '2026-09-14',
      notes: '3 months overdue; pending verification of bank deposit slip.',
    },
    108: {
      name: 'Bushra Orakzai',
      room: 'Z-302',
      wing: 'Zainab',
      program: 'BS Computer Science',
      semester: '5th Sem',
      monthsUnpaid: 3,
      priorArrears: 11500,
      lastPaymentDate: '2026-09-20',
      notes: '3 months unpaid; mess committee follow-up assigned.',
    },
    116: {
      name: 'Sumbal Khalil',
      room: 'F-118',
      wing: 'Fatima',
      program: 'BS Software Eng.',
      semester: '4th Sem',
      monthsUnpaid: 3,
      priorArrears: 11500,
      lastPaymentDate: '2026-09-25',
      notes: '3 months unpaid; reminder letter ready for issue.',
    },
    129: {
      name: 'Rida Mohmand',
      room: 'A-310',
      wing: 'Ayesha',
      program: 'BS Economics',
      semester: '7th Sem',
      monthsUnpaid: 3,
      priorArrears: 11500,
      lastPaymentDate: '2026-09-28',
      notes: '3 months unpaid; awaiting fee adjustment confirmation.',
    },
  };

  // 12 moderate defaulters (2 months unpaid: 5,750 prior + 5,750 current = PKR 11,500)
  const moderateIds = [134, 141, 149, 156, 162, 168, 175, 181, 187, 193, 199, 205];
  // 18 recent defaulters (1 month unpaid: PKR 5,750 current)
  const recentDefaulterIds = [
    210, 214, 218, 222, 226, 230, 234, 238, 241, 244, 247, 250, 253, 256, 259, 262, 265, 268,
  ];
  const defaulterSet = new Set([
    ...Object.keys(specialDefaulters).map(Number),
    ...moderateIds,
    ...recentDefaulterIds,
  ]);
  // 30 partial payers (paid PKR 2,875, remaining PKR 2,875)
  const partialIds = new Set([
    8, 17, 25, 33, 44, 52, 58, 67, 73, 82, 88, 99, 104, 112, 121, 126, 138, 145, 152, 160,
    171, 179, 190, 197, 208, 219, 229, 240, 255, 266,
  ]);

  for (let i = 1; i <= 270; i++) {
    const id = `IGH-${String(i).padStart(3, '0')}`;
    const wingObj = WINGS[(i - 1) % 4];
    const floor = Math.floor(((i - 1) / 4) % 3) + 1;
    const roomNum = String(Math.floor((i - 1) / 12) + 1).padStart(2, '0');
    const defaultRoom = `${wingObj.code}-${floor}${roomNum}`;
    const first = FEMALE_FIRST_NAMES[(i * 7) % FEMALE_FIRST_NAMES.length];
    const last = KP_LAST_NAMES[(i * 11 + 3) % KP_LAST_NAMES.length];
    const defaultName = `${first} ${last}`;
    const program = PROGRAMS[i % PROGRAMS.length];
    const semester = SEMESTERS[i % SEMESTERS.length];

    if (specialDefaulters[i]) {
      const sp = specialDefaulters[i];
      students.push({
        id,
        name: sp.name,
        room: sp.room,
        wing: sp.wing,
        program: sp.program,
        semester: sp.semester,
        monthlyFee,
        paidThisMonth: 0,
        monthsUnpaid: sp.monthsUnpaid,
        priorArrears: sp.priorArrears,
        lastPaymentDate: sp.lastPaymentDate,
        notes: sp.notes,
      });
    } else if (moderateIds.includes(i)) {
      students.push({
        id,
        name: defaultName,
        room: defaultRoom,
        wing: wingObj.name,
        program,
        semester,
        monthlyFee,
        paidThisMonth: 0,
        monthsUnpaid: 2,
        priorArrears: monthlyFee,
        lastPaymentDate: '2026-10-10',
        notes: 'November and December mess challan unpaid.',
      });
    } else if (defaulterSet.has(i)) {
      students.push({
        id,
        name: defaultName,
        room: defaultRoom,
        wing: wingObj.name,
        program,
        semester,
        monthlyFee,
        paidThisMonth: 0,
        monthsUnpaid: 1,
        priorArrears: 0,
        lastPaymentDate: '2026-11-08',
        notes: 'Current month mess fee pending.',
      });
    } else if (partialIds.has(i)) {
      students.push({
        id,
        name: defaultName,
        room: defaultRoom,
        wing: wingObj.name,
        program,
        semester,
        monthlyFee,
        paidThisMonth: 2875,
        monthsUnpaid: 1,
        priorArrears: 0,
        lastPaymentDate: '2026-12-11',
        notes: 'Half installment received (PKR 2,875); PKR 2,875 balance due.',
      });
    } else {
      const day = String(((i * 3) % 14) + 1).padStart(2, '0');
      students.push({
        id,
        name: defaultName,
        room: defaultRoom,
        wing: wingObj.name,
        program,
        semester,
        monthlyFee,
        paidThisMonth: monthlyFee,
        monthsUnpaid: 0,
        priorArrears: 0,
        lastPaymentDate: `2026-12-${day}`,
      });
    }
  }

  return students;
}

// Provost Reported Dispatch Slips total = EXACTLY PKR 1,652,500 (PKR 100,000 above expected fee pool of PKR 1,552,500)
// Discrepancies inside PKR 1,652,500:
//   - Quantity Mismatch: PKR 72,400
//   - Rate Mismatch:     PKR 51,800
//   - Pending Verify:    PKR 62,000
//   - Total Variance:    PKR 186,200
// Verified Kitchen Spend = PKR 1,466,300
const DEMO_SLIPS: AuditSlip[] = [
  {
    id: 'slp-1',
    slipDate: '2026-12-02',
    slipRef: 'DSP-1201',
    vendor: 'Qissa Khwani Grain Mart',
    item: 'Basmati Rice (Super Kernel)',
    unit: 'kg',
    dispatchedQty: 800,
    slipRate: 320,
    receivedQty: 800,
    approvedRate: 320,
    qualityNote: 'Sixteen 50 kg sealed sacks weighed at girls hostel kitchen store; good grain quality.',
    receiptFileRef: 'KRC-1201_rice_scale.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-2',
    slipDate: '2026-12-03',
    slipRef: 'DSP-1202',
    vendor: 'Khyber Flour Mills Depot',
    item: 'Whole Wheat Flour (Chakki Atta)',
    unit: 'kg',
    dispatchedQty: 1600,
    slipRate: 140,
    receivedQty: 1450,
    approvedRate: 140,
    qualityNote: 'Only 29 bags (50 kg each) unloaded instead of 32 bags listed on dispatch slip.',
    receiptFileRef: 'KRC-1202_atta_note.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-3',
    slipDate: '2026-12-05',
    slipRef: 'DSP-1203',
    vendor: 'Saddar Wholesale Oils',
    item: 'Cooking Oil (1L Pouches)',
    unit: 'L',
    dispatchedQty: 350,
    slipRate: 560,
    receivedQty: 350,
    approvedRate: 490,
    qualityNote: 'Quantity intact (35 cartons × 10L), invoiced PKR 70/L above approved committee rate.',
    receiptFileRef: 'KRC-1203_oil_bill.pdf',
    verifiedByCook: true,
  },
  {
    id: 'slp-4',
    slipDate: '2026-12-07',
    slipRef: 'DSP-1204',
    vendor: 'Hayatabad Poultry Supply',
    item: 'Fresh Chicken (Dressed Broiler)',
    unit: 'kg',
    dispatchedQty: 380,
    slipRate: 620,
    receivedQty: 340,
    approvedRate: 620,
    qualityNote: 'Crates weighed 340 kg net on kitchen scale; 40 kg short vs provost dispatch slip.',
    receiptFileRef: 'KRC-1204_chicken_wt.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-5',
    slipDate: '2026-12-09',
    slipRef: 'DSP-1205',
    vendor: 'Peshawar Dairy Farm',
    item: 'Fresh Milk (Buffalo, Unskimmed)',
    unit: 'L',
    dispatchedQty: 750,
    slipRate: 240,
    receivedQty: 750,
    approvedRate: 220,
    qualityNote: 'Full monthly milk volume verified; billed PKR 20/L above approved tender rate.',
    receiptFileRef: 'KRC-1205_milk_log.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-6',
    slipDate: '2026-12-11',
    slipRef: 'DSP-1206',
    vendor: 'Qissa Khwani Grain Mart',
    item: 'Split Lentils (Daal Chana & Moong)',
    unit: 'kg',
    dispatchedQty: 300,
    slipRate: 350,
    receivedQty: 250,
    approvedRate: 350,
    qualityNote: '50 kg shortfall logged in kitchen register; credit note requested from supplier.',
    receiptFileRef: 'KRC-1206_daal_slip.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-7',
    slipDate: '2026-12-13',
    slipRef: 'DSP-1207',
    vendor: 'Sabzi Mandi Agent #08',
    item: 'Onions, Potatoes & Tomatoes (Bulk)',
    unit: 'kg',
    dispatchedQty: 550,
    slipRate: 130,
    receivedQty: 480,
    approvedRate: 130,
    qualityNote: '480 kg accepted after sorting out bruised onions and spoiled tomatoes.',
    receiptFileRef: 'KRC-1207_produce.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-8',
    slipDate: '2026-12-15',
    slipRef: 'DSP-1208',
    vendor: 'University Town Mart',
    item: 'Refined White Sugar',
    unit: 'kg',
    dispatchedQty: 260,
    slipRate: 180,
    receivedQty: 260,
    approvedRate: 150,
    qualityNote: 'Dry sealed sacks received; billed PKR 30/kg above utility store benchmark.',
    receiptFileRef: 'KRC-1208_sugar.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-9',
    slipDate: '2026-12-17',
    slipRef: 'DSP-1209',
    vendor: 'University Town Mart',
    item: 'Black Tea & Whole Spices Mix',
    unit: 'kg',
    dispatchedQty: 30,
    slipRate: 1100,
    receivedQty: 30,
    approvedRate: 950,
    qualityNote: 'Sealed pouches verified; billed PKR 150/kg higher than approved supplier quote.',
    receiptFileRef: 'KRC-1209_spices.pdf',
    verifiedByCook: true,
  },
  {
    id: 'slp-10',
    slipDate: '2026-12-18',
    slipRef: 'DSP-1210',
    vendor: 'Peshawar Dairy Farm',
    item: 'Fresh Yogurt (Plain Tubs)',
    unit: 'kg',
    dispatchedQty: 200,
    slipRate: 250,
    receivedQty: 200,
    approvedRate: 250,
    qualityNote: 'Forty 5 kg chilled tubs matched count and weight.',
    receiptFileRef: 'KRC-1210_yogurt.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-11',
    slipDate: '2026-12-19',
    slipRef: 'DSP-1211',
    vendor: 'Hayatabad Grocery Store',
    item: 'Iodized Salt, Vinegar & Condiments',
    unit: 'pack',
    dispatchedQty: 120,
    slipRate: 180,
    receivedQty: 120,
    approvedRate: 180,
    qualityNote: 'All 120 pantry packs checked and shelved in dry store.',
    receiptFileRef: 'KRC-1211_pantry.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-12',
    slipDate: '2026-12-20',
    slipRef: 'DSP-1212',
    vendor: 'Hayatabad Meat Centre',
    item: 'Fresh Beef & Mutton (Special Dinner)',
    unit: 'kg',
    dispatchedQty: 100,
    slipRate: 1250,
    receivedQty: 100,
    approvedRate: 1250,
    qualityNote: 'Weekend special menu meat verified on kitchen scale in presence of warden.',
    receiptFileRef: 'KRC-1212_meat.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-13',
    slipDate: '2026-12-21',
    slipRef: 'DSP-1213',
    vendor: 'Sabzi Mandi Agent #08',
    item: 'Seasonal Fruit & Salad Lot',
    unit: 'kg',
    dispatchedQty: 200,
    slipRate: 230,
    receivedQty: 200,
    approvedRate: 230,
    qualityNote: 'Fresh seasonal apples, bananas, cucumbers & lemons verified.',
    receiptFileRef: 'KRC-1213_fruit.jpg',
    verifiedByCook: true,
  },
  {
    id: 'slp-14',
    slipDate: '2026-12-22',
    slipRef: 'DSP-1214',
    vendor: 'Hayatabad LPG Depot',
    item: 'Commercial LPG Cylinders (45 kg)',
    unit: 'cyl',
    dispatchedQty: 6,
    slipRate: 6500,
    receivedQty: null,
    approvedRate: 6500,
    qualityNote: 'Awaiting cook signature and tare-weight photo verification.',
    receiptFileRef: 'Pending receipt upload',
    verifiedByCook: false,
  },
  {
    id: 'slp-15',
    slipDate: '2026-12-23',
    slipRef: 'DSP-1215',
    vendor: 'Phase-3 Fresh Bakery',
    item: 'Breakfast Bread Loaves & Eggs Crates',
    unit: 'lot',
    dispatchedQty: 1,
    slipRate: 23000,
    receivedQty: null,
    approvedRate: 23000,
    qualityNote: 'Dispatch slip submitted; morning kitchen receiving log missing.',
    receiptFileRef: 'Pending receipt upload',
    verifiedByCook: false,
  },
];

export function createDemoState(): AppState {
  return {
    meta: {
      hostelName: 'IMSciences Girls Hostel — Peshawar',
      auditMonth: 'December 2026',
      monthlyFeePerStudent: 5750,
      provostName: 'Dr. Samina Gul',
      wardenName: 'Ms. Farzana Afridi',
      cookHeadName: 'Amina Bibi',
    },
    students: buildStudents(),
    slips: DEMO_SLIPS.map((s) => ({ ...s })),
  };
}
