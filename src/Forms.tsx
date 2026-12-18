import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { unitPrice, usd } from './data';
import type { Doc, Kind, Material, Project, Store, Supplier, WbsItem } from './types';
import { Card } from './ui';

type Values = Record<string, string>;
type Errors = Record<string, string>;
interface Opt { value: string; label: string }
export interface Field {
  key: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea';
  options?: Opt[] | ((v: Values) => Opt[]); required?: boolean; wide?: boolean; hint?: string; clears?: string[];
}
const opt = (a: string[]): Opt[] => a.map((x) => ({ value: x, label: x }));
const today = () => new Date().toISOString().slice(0, 10);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Change = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

function Control({ id, type = 'text', value, options, invalid, onChange }: {
  id: string; type?: Field['type']; value: string; options?: Opt[]; invalid: boolean; onChange: (v: string) => void;
}) {
  const p = { id, value, 'aria-invalid': invalid, onChange: (e: Change) => onChange(e.target.value) };
  if (type === 'textarea') return <textarea rows={3} {...p} />;
  if (type === 'select') {
    const o = options ?? [];
    return (
      <select {...p}>
        {!o.some((x) => x.value === '') && <option value="" disabled>Select…</option>}
        {o.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
      </select>
    );
  }
  return <input {...p} type={type} {...(type === 'number' ? { min: 0, step: 'any' } : {})} />;
}

function Fld({ f, value, error, options, onChange }: { f: Field; value: string; error?: string; options?: Opt[]; onChange: (v: string) => void }) {
  return (
    <div className={f.wide ? 'fld wide' : 'fld'}>
      <label htmlFor={f.key}>{f.label}{f.required && <em> *</em>}</label>
      <Control id={f.key} type={f.type} value={value} options={options} invalid={!!error} onChange={onChange} />
      {error ? <small className="err">{error}</small> : f.hint ? <small>{f.hint}</small> : null}
    </div>
  );
}

function SimpleForm({ fields, init, submitLabel, check, onSubmit, onCancel }: {
  fields: Field[]; init: Values; submitLabel: string; check?: (v: Values) => Errors;
  onSubmit: (v: Values) => void; onCancel: () => void;
}) {
  const [v, setV] = useState<Values>(init);
  const [errs, setErrs] = useState<Errors>({});
  const set = (f: Field, val: string) =>
    setV((p) => {
      const n = { ...p, [f.key]: val };
      (f.clears ?? []).forEach((k) => { n[k] = ''; });
      return n;
    });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t: Values = {};
    fields.forEach((f) => { t[f.key] = (v[f.key] ?? '').trim(); });
    const own: Errors = {};
    fields.forEach((f) => {
      const x = t[f.key];
      if (f.required && !x) own[f.key] = 'Required';
      else if (x && f.type === 'number' && !(Number(x) >= 0)) own[f.key] = 'Enter a number ≥ 0';
    });
    const all = { ...(check ? check(t) : {}), ...own };
    setErrs(all);
    if (Object.keys(all).length === 0) onSubmit(t);
  };
  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <div className="fgrid">
          {fields.map((f) => (
            <Fld key={f.key} f={f} value={v[f.key] ?? ''} error={errs[f.key]} onChange={(x) => set(f, x)}
              options={typeof f.options === 'function' ? f.options(v) : f.options} />
          ))}
        </div>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn">{submitLabel}</button>
        </div>
      </form>
    </Card>
  );
}
const blank = (fields: Field[], extra: Values = {}): Values => ({ ...Object.fromEntries(fields.map((f) => [f.key, ''])), ...extra });

// ---------------------------------------------------------------- Supplier
export function SupplierForm({ s, onSave, onCancel }: { s: Store; onSave: (x: Supplier) => void; onCancel: () => void }) {
  const fields: Field[] = [
    { key: 'name', label: 'Supplier name', required: true, wide: true },
    { key: 'type', label: 'Type', type: 'select', required: true, options: opt(['Manufacturer', 'Distributor', 'Contractor', 'Service Provider', 'Other']) },
    { key: 'terms', label: 'Payment terms', type: 'select', required: true, options: opt(['Immediate', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'Net 90']) },
    { key: 'city', label: 'City', required: true },
    { key: 'taxNo', label: 'Tax registration no.' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status', type: 'select', required: true, options: opt(['Prospect', 'Approved', 'On Hold']), hint: 'Only Approved suppliers can be invited to RFQs or receive POs.' },
  ];
  const check = (v: Values): Errors => {
    const e: Errors = {};
    if (v.email && !EMAIL.test(v.email)) e.email = 'Invalid email address';
    if (s.suppliers.some((x) => x.name.toLowerCase() === v.name.toLowerCase())) e.name = 'A supplier with this name already exists';
    return e;
  };
  const save = (v: Values) =>
    onSave({
      code: `S-${String(s.suppliers.length + 1).padStart(3, '0')}`, name: v.name, type: v.type, city: v.city, terms: v.terms,
      rating: 0, status: v.status as Supplier['status'], email: v.email, phone: v.phone, taxNo: v.taxNo,
    });
  return <SimpleForm fields={fields} init={blank(fields, { type: 'Distributor', terms: 'Net 30', status: 'Prospect' })} submitLabel="Create supplier" check={check} onSubmit={save} onCancel={onCancel} />;
}

// ---------------------------------------------------------------- Material
export function MaterialForm({ s, onSave, onCancel }: { s: Store; onSave: (x: Material) => void; onCancel: () => void }) {
  const cats = Array.from(new Set(s.materials.map((m) => m.category)));
  const fields: Field[] = [
    { key: 'nameEn', label: 'English technical name', required: true, wide: true },
    { key: 'nameAr', label: 'Arabic name', required: true, wide: true },
    { key: 'category', label: 'Category', type: 'select', required: true, options: opt(cats) },
    { key: 'mg3', label: 'MG3 group code', required: true, hint: '8 digits, e.g. 10101002 (Ribbed Rebar)' },
    { key: 'uom', label: 'Unit of measure', type: 'select', required: true, options: opt(['EA', 'ST', 'M', 'M2', 'M3', 'KG', 'TO', 'L', 'PACK', 'ROLL', 'BAG']) },
    { key: 'notes', label: 'Technical notes', type: 'textarea', wide: true },
  ];
  const check = (v: Values): Errors => {
    const e: Errors = {};
    if (v.mg3 && !/^\d{8}$/.test(v.mg3)) e.mg3 = 'Must be exactly 8 digits';
    if (s.materials.some((m) => m.nameEn.toLowerCase() === v.nameEn.toLowerCase())) e.nameEn = 'This material already exists';
    return e;
  };
  const save = (v: Values) => {
    const serial = s.materials.filter((m) => m.code.includes(`-${v.mg3}-`)).reduce((mx, m) => Math.max(mx, Number(m.code.split('-')[2])), 0) + 1;
    onSave({ code: `M00${v.mg3[0]}-${v.mg3}-${String(serial).padStart(6, '0')}`, nameEn: v.nameEn, nameAr: v.nameAr, category: v.category, uom: v.uom, notes: v.notes });
  };
  return <SimpleForm fields={fields} init={blank(fields, { uom: 'EA' })} submitLabel="Add material" check={check} onSubmit={save} onCancel={onCancel} />;
}

// ---------------------------------------------------------------- Project
export function ProjectForm({ s, onSave, onCancel }: { s: Store; onSave: (x: Project) => void; onCancel: () => void }) {
  const fields: Field[] = [
    { key: 'code', label: 'Project code', required: true, hint: 'e.g. P-003' },
    { key: 'status', label: 'Status', type: 'select', required: true, options: opt(['Planning', 'Active', 'On Hold', 'Completed']) },
    { key: 'name', label: 'Project name', required: true, wide: true },
    { key: 'client', label: 'Client', required: true },
    { key: 'location', label: 'Location', required: true },
    { key: 'currency', label: 'Currency', type: 'select', required: true, options: opt(['USD', 'SAR', 'AED', 'EGP', 'EUR']) },
    { key: 'budget', label: 'Total budget', type: 'number', required: true },
    { key: 'start', label: 'Start date', type: 'date', required: true },
    { key: 'end', label: 'End date', type: 'date', required: true },
  ];
  const check = (v: Values): Errors => {
    const e: Errors = {};
    if (s.projects.some((p) => p.code.toLowerCase() === v.code.toLowerCase())) e.code = 'Project code already exists';
    if (v.start && v.end && v.end < v.start) e.end = 'End date must be after the start date';
    return e;
  };
  const save = (v: Values) => onSave({ ...v, code: v.code.toUpperCase(), budget: Number(v.budget) } as unknown as Project);
  return <SimpleForm fields={fields} init={blank(fields, { status: 'Planning', currency: 'USD' })} submitLabel="Create project" check={check} onSubmit={save} onCancel={onCancel} />;
}

// ---------------------------------------------------------------- WBS
const defaultProject = (s: Store): string => (s.projects.find((p) => p.status === 'Active') ?? s.projects[0])?.code ?? '';

export function WbsForm({ s, onSave, onCancel }: { s: Store; onSave: (x: WbsItem) => void; onCancel: () => void }) {
  const parents = (v: Values): Opt[] => [
    { value: '', label: v.project ? '— Top level (no parent) —' : '— Select a project first —' },
    ...s.wbs.filter((w) => w.project === v.project).map((w) => ({ value: w.code, label: `${w.code} · ${w.name}` })),
  ];
  const fields: Field[] = [
    { key: 'project', label: 'Project', type: 'select', required: true, options: s.projects.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` })), clears: ['parent'] },
    { key: 'parent', label: 'Parent element', type: 'select', options: parents },
    { key: 'code', label: 'WBS code', required: true, hint: 'Numeric levels, e.g. 1.3 under 1, or 1.3.2 under 1.3' },
    { key: 'name', label: 'Element name', required: true },
    { key: 'budget', label: 'Material budget', type: 'number', required: true, hint: 'Enter 0 for summary elements; budget belongs to the lowest level.' },
  ];
  const check = (v: Values): Errors => {
    const e: Errors = {};
    if (v.code && !/^\d+(\.\d+)*$/.test(v.code)) e.code = 'Use numbers separated by dots';
    else if (v.code && v.project) {
      if (s.wbs.some((w) => w.project === v.project && w.code === v.code)) e.code = 'Code already exists in this project';
      else if (v.parent) {
        if (!v.code.startsWith(`${v.parent}.`) || v.code.split('.').length !== v.parent.split('.').length + 1) e.code = `Must be a direct child of ${v.parent} (e.g. ${v.parent}.1)`;
        const par = s.wbs.find((w) => w.project === v.project && w.code === v.parent);
        if (par && par.budget > 0) e.parent = 'Parent has its own budget; move it to the child elements first';
      } else if (v.code.includes('.')) e.code = 'Top-level codes have no dots; pick a parent for nested codes';
    }
    return e;
  };
  const save = (v: Values) => onSave({ project: v.project, code: v.code, name: v.name, budget: Number(v.budget) });
  return <SimpleForm fields={fields} init={blank(fields, { budget: '0', project: defaultProject(s) })} submitLabel="Add WBS element" check={check} onSubmit={save} onCancel={onCancel} />;
}

// ------------------------------------------------------- PR / RFQ / PO
interface Row { id: number; code: string; qty: string; price: string; wbs: string }
const PREFIX: Record<Kind, string> = { pr: 'PR', rfq: 'RFQ', po: 'PO' };
const SUBMIT: Record<Kind, { status: string; label: string }> = {
  pr: { status: 'Submitted', label: 'Submit for approval' },
  rfq: { status: 'Issued', label: 'Issue RFQ' },
  po: { status: 'Pending Approval', label: 'Send for approval' },
};
const DATE_LABEL: Record<Kind, string> = { pr: 'Required by', rfq: 'Response due', po: 'Delivery date' };

export function DocForm({ kind, s, onSave, onCancel }: { kind: Kind; s: Store; onSave: (k: Kind, d: Doc) => void; onCancel: () => void }) {
  const [h, setH] = useState<Values>({ project: defaultProject(s), party: '', date: '', priority: 'Normal', notes: '' });
  const [invited, setInvited] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([{ id: 1, code: '', qty: '', price: '', wbs: '' }]);
  const [errs, setErrs] = useState<Errors>({});
  const [rowErr, setRowErr] = useState<Record<number, string>>({});
  const approved = s.suppliers.filter((x) => x.status === 'Approved');
  const leaves = s.wbs.filter((w) => w.project === h.project && !s.wbs.some((o) => o.project === w.project && o.code.startsWith(`${w.code}.`)));
  const setLine = (id: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const pickMaterial = (id: number, code: string) => {
    const m = s.materials.find((x) => x.code === code);
    setLine(id, { code, price: m ? String(unitPrice(m)) : '' });
  };
  const sum = rows.reduce((t, r) => t + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);

  const submit = (status: string) => {
    const e: Errors = {};
    const re: Record<number, string> = {};
    if (!h.project) e.project = 'Select a project';
    if (kind === 'pr' && !h.party.trim()) e.party = 'Required';
    if (kind === 'po' && !h.party) e.party = 'Select a supplier';
    if (kind === 'rfq' && invited.length === 0) e.party = 'Invite at least one supplier';
    if (h.date && h.date < today()) e.date = 'Date cannot be in the past';
    if (status !== 'Draft' && !h.date) e.date = 'Required';
    const seen = new Set<string>();
    rows.forEach((r) => {
      let m = '';
      if (!r.code) m = 'Select a material';
      else if (seen.has(r.code)) m = 'Duplicate material';
      else if (!r.wbs) m = 'Select a WBS element';
      else if (!(Number(r.qty) > 0)) m = 'Quantity must be greater than 0';
      else if (r.price === '' || !(Number(r.price) >= 0)) m = 'Enter a valid price';
      seen.add(r.code);
      if (m) re[r.id] = m;
    });
    setErrs(e);
    setRowErr(re);
    if (Object.keys(e).length || Object.keys(re).length) return;
    const nums = s[kind].map((d) => Number(d.no.split('-')[2]) || 0);
    onSave(kind, {
      no: `${PREFIX[kind]}-${new Date().getFullYear()}-${String(Math.max(0, ...nums) + 1).padStart(6, '0')}`,
      project: h.project,
      party: kind === 'rfq' ? `${invited.length} supplier${invited.length > 1 ? 's' : ''} invited` : h.party.trim(),
      date: today(), status, required: h.date || undefined, priority: kind === 'pr' ? h.priority : undefined,
      notes: h.notes.trim() || undefined, invited: kind === 'rfq' ? invited : undefined,
      lines: rows.map((r) => ({ code: r.code, qty: Number(r.qty), price: Number(r.price), wbs: r.wbs, rec: 0 })),
    });
  };

  const pf: Field = { key: 'project', label: 'Project', required: true, type: 'select' };
  return (
    <>
      <Card title="Header">
        <div className="fgrid">
          <Fld f={pf} value={h.project} error={errs.project} options={s.projects.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` }))}
            onChange={(v) => { setH({ ...h, project: v }); setRows((rs) => rs.map((r) => ({ ...r, wbs: '' }))); }} />
          {kind === 'pr' && <Fld f={{ key: 'party', label: 'Requested by', required: true }} value={h.party} error={errs.party} onChange={(v) => setH({ ...h, party: v })} />}
          {kind === 'po' && <Fld f={{ key: 'party', label: 'Supplier', required: true, type: 'select' }} value={h.party} error={errs.party} options={approved.map((x) => ({ value: x.name, label: `${x.code} · ${x.name} (${x.terms})` }))} onChange={(v) => setH({ ...h, party: v })} />}
          <Fld f={{ key: 'date', label: DATE_LABEL[kind], type: 'date', hint: 'Required when submitting' }} value={h.date} error={errs.date} onChange={(v) => setH({ ...h, date: v })} />
          {kind === 'pr' && <Fld f={{ key: 'priority', label: 'Priority', type: 'select' }} value={h.priority} options={opt(['Low', 'Normal', 'High', 'Urgent'])} onChange={(v) => setH({ ...h, priority: v })} />}
          {kind === 'rfq' && (
            <div className="fld wide">
              <label>Invite suppliers<em> *</em></label>
              <div className="checks">
                {approved.map((x) => (
                  <label key={x.code} className="chk">
                    <input type="checkbox" checked={invited.includes(x.name)}
                      onChange={(e) => setInvited((a) => (e.target.checked ? [...a, x.name] : a.filter((n) => n !== x.name)))} />
                    <span><b>{x.name}</b><small>{x.city} · {x.terms}</small></span>
                  </label>
                ))}
              </div>
              {errs.party && <small className="err">{errs.party}</small>}
            </div>
          )}
          <Fld f={{ key: 'notes', label: kind === 'pr' ? 'Justification' : 'Notes & terms', type: 'textarea', wide: true }} value={h.notes} onChange={(v) => setH({ ...h, notes: v })} />
        </div>
      </Card>
      <Card title="Line items">
        {!h.project && <p className="muted">Select a project first to choose its WBS elements.</p>}
        <div className="tablewrap">
          <table className="lines">
            <thead><tr><th>Material</th><th>WBS</th><th className="r">Qty</th><th className="r">{kind === 'po' ? 'Unit price' : 'Est. price'}</th><th className="r">Amount</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const m = s.materials.find((x) => x.code === r.code);
                return (
                  <tr key={r.id}>
                    <td className="wide-cell">
                      <Control id={`m${r.id}`} type="select" value={r.code} invalid={!!rowErr[r.id]} onChange={(v) => pickMaterial(r.id, v)}
                        options={s.materials.map((x) => ({ value: x.code, label: `${x.code} — ${x.nameEn}`.slice(0, 80) }))} />
                      {rowErr[r.id] && <small className="err">{rowErr[r.id]}</small>}
                    </td>
                    <td><Control id={`w${r.id}`} type="select" value={r.wbs} invalid={false} onChange={(v) => setLine(r.id, { wbs: v })} options={leaves.length ? leaves.map((w) => ({ value: w.code, label: `${w.code} · ${w.name}` })) : [{ value: '', label: h.project ? 'No WBS elements in this project yet' : 'Select a project first' }]} /></td>
                    <td className="r"><Control id={`q${r.id}`} type="number" value={r.qty} invalid={false} onChange={(v) => setLine(r.id, { qty: v })} />{m && <small>{m.uom}</small>}</td>
                    <td className="r"><Control id={`p${r.id}`} type="number" value={r.price} invalid={false} onChange={(v) => setLine(r.id, { price: v })} /></td>
                    <td className="r">{usd((Number(r.qty) || 0) * (Number(r.price) || 0))}</td>
                    <td><button type="button" className="icon" aria-label="Remove line" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>✕</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn ghost sm" onClick={() => setRows((rs) => [...rs, { id: Math.max(...rs.map((r) => r.id)) + 1, code: '', qty: '', price: '', wbs: '' }])}>+ Add line</button>
        <div className="totalbar"><span>Total ({rows.length} line{rows.length > 1 ? 's' : ''})</span><strong>{usd(sum)}</strong></div>
      </Card>
      <div className="actions sticky">
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn ghost" onClick={() => submit('Draft')}>Save as draft</button>
        <button type="button" className="btn" onClick={() => submit(SUBMIT[kind].status)}>{SUBMIT[kind].label}</button>
      </div>
    </>
  );
}
