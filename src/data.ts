import { MATERIALS } from './materials';
import type { Doc, Line, Material, Project, Store, Supplier, WbsItem } from './types';

export { MATERIALS };

export const matOf = (ms: Material[], code: string): Material =>
  ms.find((m) => m.code === code) ?? { code, nameEn: code, nameAr: '', category: '', uom: '' };

// Demo unit prices (USD) per unit of measure - replace with supplier prices / quotations from the API.
const PRICE: Record<string, number> = { TO: 690, M3: 95, M: 4, EA: 12, L: 3 };
export const unitPrice = (m: Material): number => PRICE[m.uom] ?? 10;
const L = (i: number, qty: number, wbs: string, rec = 0): Line => {
  const m = MATERIALS[i];
  return { code: m.code, qty, price: unitPrice(m), wbs, rec };
};

export const usd = (n: number): string =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const total = (d: Doc): number => d.lines.reduce((s, l) => s + l.qty * l.price, 0);

const P = 'P-001';
const DOCS: Pick<Store, 'pr' | 'rfq' | 'po'> = {
  pr: [
    { no: 'PR-2026-000001', project: P, party: 'Ali Hassan', date: '2026-11-02', status: 'Closed', lines: [L(0, 50, '1.1.1'), L(1, 30, '1.1.1')] },
    { no: 'PR-2026-000002', project: P, party: 'Ali Hassan', date: '2026-11-18', status: 'Approved', lines: [L(4, 120, '1.1.2'), L(5, 80, '1.2.1'), L(7, 40, '1.1.2')] },
    { no: 'PR-2026-000003', project: P, party: 'Mona Said', date: '2026-12-04', status: 'Submitted', lines: [L(8, 200, '2.1.1'), L(10, 15, '2.1.1')] },
    { no: 'PR-2026-000004', project: P, party: 'Omar Khalid', date: '2026-12-10', status: 'Draft', lines: [L(12, 500, '2.2.1'), L(14, 60, '2.2.1')] },
    { no: 'PR-2026-000005', project: P, party: 'Ali Hassan', date: '2026-12-11', status: 'Rejected', lines: [L(16, 40, '2.2.1')] },
  ],
  rfq: [
    { no: 'RFQ-2026-000001', project: P, party: '3 suppliers invited', date: '2026-11-04', status: 'Awarded', lines: [L(0, 50, '1.1.1'), L(1, 30, '1.1.1')] },
    { no: 'RFQ-2026-000002', project: P, party: '4 suppliers invited', date: '2026-11-20', status: 'Evaluated', lines: [L(4, 120, '1.1.2'), L(5, 80, '1.2.1'), L(7, 40, '1.1.2')] },
    { no: 'RFQ-2026-000003', project: P, party: '3 suppliers invited', date: '2026-12-08', status: 'Issued', lines: [L(8, 200, '2.1.1'), L(10, 15, '2.1.1')] },
    { no: 'RFQ-2026-000004', project: P, party: '2 suppliers invited', date: '2026-12-12', status: 'Draft', lines: [L(12, 500, '2.2.1')] },
  ],
  po: [
    { no: 'PO-2026-000001', project: P, party: 'Delta Steel Trading', date: '2026-11-10', status: 'Received', lines: [L(0, 50, '1.1.1', 50), L(1, 30, '1.1.1', 30)] },
    { no: 'PO-2026-000002', project: P, party: 'Gulf Cement & Concrete', date: '2026-11-26', status: 'Partially Received', lines: [L(4, 120, '1.1.2', 70), L(7, 40, '1.1.2', 40)] },
    { no: 'PO-2026-000003', project: P, party: 'Gulf Cement & Concrete', date: '2026-11-28', status: 'Issued', lines: [L(5, 80, '1.2.1')] },
    { no: 'PO-2026-000004', project: P, party: 'Cairo Timber House', date: '2026-12-09', status: 'Approved', lines: [L(10, 15, '2.1.1'), L(11, 10, '2.1.1')] },
    { no: 'PO-2026-000005', project: P, party: 'Al Noor Electrical', date: '2026-12-13', status: 'Pending Approval', lines: [L(12, 500, '2.2.1'), L(13, 300, '2.2.1')] },
    { no: 'PO-2026-000006', project: P, party: 'Prime Fasteners & Tools', date: '2026-12-14', status: 'Draft', lines: [L(16, 40, '2.2.1'), L(17, 800, '2.2.1')] },
    { no: 'PO-2026-000007', project: P, party: 'Al Noor Electrical', date: '2026-12-01', status: 'Cancelled', lines: [L(9, 100, '2.1.1')] },
  ],
};

// Next workflow step offered per document type.
export const NEXT: Record<'pr' | 'rfq' | 'po', Record<string, string>> = {
  pr: { Draft: 'Submitted', Submitted: 'Approved' },
  rfq: { Draft: 'Issued', Issued: 'Evaluated', Evaluated: 'Awarded' },
  po: { Draft: 'Pending Approval', 'Pending Approval': 'Approved', Approved: 'Issued' },
};

export const SUPPLIERS: Supplier[] = [
  { code: 'S-001', name: 'Delta Steel Trading', type: 'Distributor', city: 'Cairo', terms: 'Net 30', rating: 4.2, status: 'Approved' },
  { code: 'S-002', name: 'Nile Rebar Co.', type: 'Manufacturer', city: '10th of Ramadan', terms: 'Net 45', rating: 3.9, status: 'Approved' },
  { code: 'S-003', name: 'Gulf Cement & Concrete', type: 'Manufacturer', city: 'Giza', terms: 'Net 30', rating: 4.5, status: 'Approved' },
  { code: 'S-004', name: 'Al Noor Electrical', type: 'Distributor', city: 'Alexandria', terms: 'Net 60', rating: 4.0, status: 'Approved' },
  { code: 'S-005', name: 'Cairo Timber House', type: 'Distributor', city: 'Cairo', terms: 'Net 15', rating: 3.6, status: 'On Hold' },
  { code: 'S-006', name: 'Prime Fasteners & Tools', type: 'Distributor', city: 'Giza', terms: 'Net 30', rating: 0, status: 'Prospect' },
];

// Leaf elements carry the budget; parents are rolled up.
export const WBS: WbsItem[] = [
  { project: 'P-001', code: '1', name: 'Structure', budget: 0 },
  { project: 'P-001', code: '1.1', name: 'Foundations', budget: 0 },
  { project: 'P-001', code: '1.1.1', name: 'Foundation rebar', budget: 90000 },
  { project: 'P-001', code: '1.1.2', name: 'Foundation concrete', budget: 60000 },
  { project: 'P-001', code: '1.2', name: 'Superstructure', budget: 0 },
  { project: 'P-001', code: '1.2.1', name: 'Columns & slabs', budget: 12000 },
  { project: 'P-001', code: '2', name: 'Finishes & MEP', budget: 0 },
  { project: 'P-001', code: '2.1', name: 'Finishes', budget: 0 },
  { project: 'P-001', code: '2.1.1', name: 'Painting & joinery', budget: 8000 },
  { project: 'P-001', code: '2.2', name: 'MEP', budget: 0 },
  { project: 'P-001', code: '2.2.1', name: 'Electrical & plumbing first fix', budget: 20000 },
  { project: 'P-002', code: '1', name: 'Site works', budget: 0 },
  { project: 'P-002', code: '1.1', name: 'Earthworks', budget: 0 },
  { project: 'P-002', code: '1.1.1', name: 'Excavation & backfill', budget: 45000 },
  { project: 'P-002', code: '1.2', name: 'Paving & drainage', budget: 0 },
  { project: 'P-002', code: '1.2.1', name: 'Concrete yard slab', budget: 120000 },
  { project: 'P-002', code: '2', name: 'Warehouse structure', budget: 0 },
  { project: 'P-002', code: '2.1', name: 'Steel frame', budget: 0 },
  { project: 'P-002', code: '2.1.1', name: 'Columns, rafters & purlins', budget: 310000 },
  { project: 'P-002', code: '2.2', name: 'Roof & cladding', budget: 0 },
  { project: 'P-002', code: '2.2.1', name: 'Insulated roof & wall panels', budget: 95000 },
  { project: 'P-002', code: '3', name: 'Building services', budget: 0 },
  { project: 'P-002', code: '3.1', name: 'Electrical', budget: 0 },
  { project: 'P-002', code: '3.1.1', name: 'Lighting & power distribution', budget: 60000 },
];

const COMMITTED = ['Approved', 'Issued', 'Partially Received', 'Received', 'Closed'];
export const inTree = (code: string, of: string): boolean => code === of || code.startsWith(of + '.');

export function wbsFigures(code: string, project: string, pos: Doc[], wbs: WbsItem[]) {
  const budget = wbs.filter((w) => w.project === project && inTree(w.code, code)).reduce((s, w) => s + w.budget, 0);
  let committed = 0;
  let received = 0;
  for (const po of pos) {
    if (po.project !== project || !COMMITTED.includes(po.status)) continue;
    for (const l of po.lines) {
      if (!inTree(l.wbs, code)) continue;
      committed += l.qty * l.price;
      received += l.rec * l.price;
    }
  }
  return { budget, committed, received };
}

export const PROJECTS: Project[] = [
  { code: 'P-001', name: 'Tower A – Residential', client: 'Nile Developments', location: 'New Cairo', currency: 'USD', budget: 5000000, start: '2026-01-01', end: '2027-12-31', status: 'Active' },
  { code: 'P-002', name: 'Logistics Hub – Phase 1', client: 'Delta Logistics', location: '10th of Ramadan', currency: 'USD', budget: 2200000, start: '2027-02-01', end: '2027-11-30', status: 'Planning' },
];

export const INITIAL: Store = { ...DOCS, suppliers: SUPPLIERS, materials: MATERIALS, wbs: WBS, projects: PROJECTS };
