import { Fragment, useState } from 'react';
import { inTree, matOf, usd, wbsFigures } from './data';
import { Badge, Card, PageHead } from './ui';
import type { Store, WbsItem } from './types';

const CODE = /^\d+(\.\d+)*$/;
const depth = (c: string) => c.split('.').length;
const parentOf = (c: string) => c.split('.').slice(0, -1).join('.');
const numeric = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

function health(budget: number, committed: number): string {
  if (budget === 0) return committed > 0 ? 'No budget' : '—';
  if (committed === 0) return 'Not started';
  const p = (committed / budget) * 100;
  return p > 100 ? 'Over budget' : p >= 90 ? 'Near limit' : 'On track';
}

function Stack({ budget, committed, received }: { budget: number; committed: number; received: number }) {
  if (budget === 0) return <span className="muted">—</span>;
  const rec = Math.min(100, (received / budget) * 100);
  const com = Math.min(100, (committed / budget) * 100);
  return (
    <div className={committed > budget ? 'stack hot' : 'stack'} title={`Received ${Math.round(rec)}% · Committed ${Math.round((committed / budget) * 100)}% of budget`}>
      <i className="rec" style={{ width: `${rec}%` }} />
      <i className="com" style={{ width: `${Math.max(0, com - rec)}%` }} />
    </div>
  );
}

/** Parses "code,name,budget" lines (comma or tab separated). Returns rows or a list of errors. */
export function parseWbsImport(text: string, project: string, existing: WbsItem[]): { items: WbsItem[]; errors: string[] } {
  const errors: string[] = [];
  const rows: { n: number; item: WbsItem }[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length && /^code\b/i.test(lines[0])) lines.shift();
  const mine = existing.filter((w) => w.project === project);
  const seen = new Set<string>();
  lines.forEach((ln, i) => {
    const n = i + 1;
    let code = '';
    let name = '';
    let budget = '0';
    if (ln.includes('\t')) {
      const p = ln.split('\t').map((x) => x.trim());
      code = p[0] ?? ''; name = p[1] ?? ''; budget = p[2] || '0';
    } else {
      const a = ln.indexOf(',');
      const b = ln.lastIndexOf(',');
      if (a < 0) code = ln;
      else if (a === b) { code = ln.slice(0, a).trim(); name = ln.slice(a + 1).trim(); }
      else { code = ln.slice(0, a).trim(); name = ln.slice(a + 1, b).trim(); budget = ln.slice(b + 1).trim() || '0'; }
    }
    if (!CODE.test(code)) return void errors.push(`Line ${n}: “${code}” is not a valid WBS code`);
    if (seen.has(code) || mine.some((w) => w.code === code)) return void errors.push(`Line ${n}: code ${code} already exists`);
    if (!name) return void errors.push(`Line ${n}: name is missing`);
    if (!(Number(budget) >= 0)) return void errors.push(`Line ${n}: budget “${budget}” is not a number ≥ 0`);
    seen.add(code);
    rows.push({ n, item: { project, code, name, budget: Number(budget) } });
  });
  const all = [...mine, ...rows.map((r) => r.item)];
  rows.forEach(({ n, item }) => {
    const par = parentOf(item.code);
    const pi = par ? all.find((w) => w.code === par) : undefined;
    if (par && !pi) errors.push(`Line ${n}: parent ${par} does not exist`);
    else if (pi && pi.budget > 0) errors.push(`Line ${n}: parent ${par} already holds a budget`);
    if (item.budget > 0 && all.some((o) => o.code.startsWith(`${item.code}.`))) errors.push(`Line ${n}: ${item.code} has children, so its budget must be 0`);
  });
  if (rows.length === 0 && errors.length === 0) errors.push('Nothing to import — paste at least one line.');
  return { items: rows.map((r) => r.item), errors };
}

export function WbsPage({ s, onNew, onImport }: { s: Store; onNew: () => void; onImport: (items: WbsItem[]) => void }) {
  const [prj, setPrj] = useState(s.projects[0]?.code ?? '');
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const project = s.projects.find((p) => p.code === prj);
  const items = s.wbs.filter((w) => w.project === prj).sort((a, b) => numeric(a.code, b.code));
  const hasKids = (c: string) => items.some((o) => o.code.startsWith(`${c}.`));
  const term = q.trim().toLowerCase();
  const rows = items.filter((w) => (term ? `${w.code} ${w.name}`.toLowerCase().includes(term) : ![...collapsed].some((c) => w.code.startsWith(`${c}.`))));
  const tops = items.filter((w) => !w.code.includes('.')).map((w) => wbsFigures(w.code, prj, s.po, s.wbs));
  const sum = (k: 'budget' | 'committed' | 'received') => tops.reduce((t, f) => t + f[k], 0);
  const budget = sum('budget'), committed = sum('committed'), received = sum('received');
  const toggle = (c: string) => setCollapsed((p) => { const n = new Set(p); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const charged = (code: string) => s.po.filter((p) => p.project === prj).flatMap((p) => p.lines.filter((l) => inTree(l.wbs, code)).map((l) => ({ p, l })));

  const runImport = () => {
    const r = parseWbsImport(text, prj, s.wbs);
    setErrors(r.errors);
    if (r.errors.length === 0) { onImport(r.items); setText(''); setImporting(false); }
  };

  const kpis = [
    { label: 'Total budget', value: usd(budget), sub: `${items.length} WBS elements` },
    { label: 'PO committed', value: usd(committed), sub: 'Approved POs and later' },
    { label: 'Goods received', value: usd(received), sub: committed ? `${Math.round((received / committed) * 100)}% of committed` : '—' },
    { label: 'Budget remaining', value: usd(budget - committed), sub: budget - committed < 0 ? 'Over budget' : 'Uncommitted' },
    { label: 'Utilisation', value: budget ? `${Math.round((committed / budget) * 100)}%` : '—', sub: 'Committed ÷ budget' },
  ];

  return (
    <>
      <PageHead title="WBS & budget control" sub={project ? `${project.code} · ${project.name}` : 'Select a project'}>
        <button className="btn ghost" onClick={() => setImporting((v) => !v)}>⇪ Import WBS</button>
        <button className="btn" onClick={onNew}>+ New element</button>
      </PageHead>

      <div className="kpis five">
        {kpis.map((k) => (
          <div key={k.label} className="kpi st"><span>{k.label}</span><strong>{k.value}</strong><small>{k.sub}</small></div>
        ))}
      </div>

      {importing && (
        <Card title={`Import WBS into ${prj}`}>
          <p className="muted">One element per line: <code>code,name,budget</code> (comma or tab separated — pasting from Excel works). Parents must exist or be included; budget goes on the lowest level.</p>
          <textarea className="mono" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'3,Architectural finishes,0\n3.1,Plastering,0\n3.1.1,Internal plaster,25000'} aria-invalid={errors.length > 0} />
          {errors.length > 0 && (
            <ul className="errlist">{errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}{errors.length > 8 && <li>…and {errors.length - 8} more</li>}</ul>
          )}
          <div className="actions"><button className="btn ghost" onClick={() => { setImporting(false); setErrors([]); }}>Cancel</button><button className="btn" onClick={runImport}>Validate & import</button></div>
        </Card>
      )}

      <div className="toolbar">
        <select value={prj} onChange={(e) => { setPrj(e.target.value); setSel(null); setCollapsed(new Set()); }} aria-label="Project">
          {s.projects.map((p) => <option key={p.code} value={p.code}>{p.code} · {p.name}</option>)}
        </select>
        <input placeholder="Search WBS code or name…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn ghost" onClick={() => setCollapsed(new Set())}>Expand all</button>
        <button className="btn ghost" onClick={() => setCollapsed(new Set(items.filter((w) => hasKids(w.code)).map((w) => w.code)))}>Collapse all</button>
      </div>

      <Card>
        <div className="legend"><span><i className="rec" />Received</span><span><i className="com" />Committed, not yet received</span><span><i className="rest" />Remaining budget</span></div>
        <div className="tablewrap">
          <table className="wbs">
            <thead><tr><th>WBS element</th><th className="r">Budget</th><th className="r">Committed</th><th className="r">Received</th><th className="r">Remaining</th><th className="w160">Progress</th><th>Health</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="muted">{items.length ? 'No elements match.' : 'No WBS elements yet — add one or import a list.'}</td></tr>}
              {rows.map((w) => {
                const f = wbsFigures(w.code, prj, s.po, s.wbs);
                const lvl = depth(w.code);
                const h = health(f.budget, f.committed);
                const kids = hasKids(w.code);
                return (
                  <Fragment key={w.code}>
                    <tr className={`click lvl${Math.min(lvl, 3)}${sel === w.code ? ' sel' : ''}`} onClick={() => setSel(sel === w.code ? null : w.code)}>
                      <td className="wname" style={{ paddingLeft: 10 + (lvl - 1) * 22 }}>
                        {kids ? <button className="tg" aria-label={collapsed.has(w.code) ? 'Expand' : 'Collapse'} onClick={(e) => { e.stopPropagation(); toggle(w.code); }}>{collapsed.has(w.code) ? '▸' : '▾'}</button> : <span className="tg dot">·</span>}
                        <code>{w.code}</code><span>{w.name}</span>
                      </td>
                      <td className="r">{usd(f.budget)}</td><td className="r">{usd(f.committed)}</td><td className="r">{usd(f.received)}</td>
                      <td className={f.budget - f.committed < 0 ? 'r neg' : 'r'}>{usd(f.budget - f.committed)}</td>
                      <td><Stack budget={f.budget} committed={f.committed} received={f.received} /></td>
                      <td>{h === '—' ? <span className="muted">—</span> : <Badge s={h} />}</td>
                    </tr>
                    {sel === w.code && (
                      <tr className="detail"><td colSpan={7}>
                        <b>Purchase orders charged to {w.code}</b>
                        {charged(w.code).length === 0 ? <p className="muted">No purchase orders charged to this element yet.</p> : (
                          <div className="tablewrap"><table className="inner">
                            <thead><tr><th>PO</th><th>Status</th><th>Material</th><th>WBS</th><th className="r">Qty</th><th className="r">Amount</th></tr></thead>
                            <tbody>
                              {charged(w.code).map(({ p, l }) => {
                                const m = matOf(s.materials, l.code);
                                return <tr key={`${p.no}-${l.code}`}><td><b>{p.no}</b><br /><small className="muted">{p.party}</small></td><td><Badge s={p.status} /></td><td>{m.nameEn}</td><td>{l.wbs}</td><td className="r">{l.qty} {m.uom}</td><td className="r">{usd(l.qty * l.price)}</td></tr>;
                              })}
                            </tbody>
                          </table></div>
                        )}
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
