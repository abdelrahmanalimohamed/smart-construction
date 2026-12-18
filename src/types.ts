export type Page =
  | 'dashboard' | 'pr' | 'rfq' | 'po' | 'suppliers' | 'materials' | 'projects' | 'wbs'
  | 'new-pr' | 'new-rfq' | 'new-po' | 'new-supplier' | 'new-material' | 'new-project' | 'new-wbs';
export type Kind = 'pr' | 'rfq' | 'po';

export interface Material { code: string; nameEn: string; nameAr: string; category: string; uom: string; notes?: string }
export interface Supplier { code: string; name: string; type: string; city: string; terms: string; rating: number; status: 'Approved' | 'Prospect' | 'On Hold'; email?: string; phone?: string; taxNo?: string }
export interface Line { code: string; qty: number; price: number; wbs: string; rec: number }
export interface Doc { no: string; project: string; party: string; date: string; status: string; lines: Line[]; priority?: string; required?: string; notes?: string; invited?: string[] }
export interface WbsItem { code: string; project: string; name: string; budget: number }
export interface Project { code: string; name: string; client: string; location: string; currency: string; budget: number; start: string; end: string; status: string }
export interface Store {
  pr: Doc[]; rfq: Doc[]; po: Doc[];
  suppliers: Supplier[]; materials: Material[]; wbs: WbsItem[]; projects: Project[];
}
