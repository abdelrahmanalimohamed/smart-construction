import { Fragment, useEffect, useState } from 'react';
import { INITIAL, NEXT, matOf, total, usd, wbsFigures } from './data';
import { DocForm, MaterialForm, ProjectForm, SupplierForm, WbsForm } from './Forms';
import { Badge, Bar, Card, PageHead } from './ui';
import { WbsPage } from './Wbs';
import type { Doc, Kind, Page, Store, WbsItem } from './types';

const NAV: { id: Page; label: string; icon: string; group: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦', group: 'Procurement' },
  { id: 'pr', label: 'Purchase Requisitions', icon: '✎', group: 'Procurement' },
  { id: 'rfq', label: 'RFQs', icon: '✉', group: 'Procurement' },
  { id: 'po', label: 'Purchase Orders', icon: '≡', group: 'Procurement' },
  { id: 'suppliers', label: 'Suppliers', icon: '⌂', group: 'Master data' },
  { id: 'materials', label: 'Materials', icon: '◫', group: 'Master data' },
  { id: 'projects', label: 'Projects', icon: '⚑', group: 'Planning' },
  { id: 'wbs', label: 'WBS & Budget', icon: '⎇', group: 'Planning' },
];
const PARENT: Partial<Record<Page, Page>> = {
  'new-pr': 'pr', 'new-rfq': 'rfq', 'new-po': 'po', 'new-supplier': 'suppliers',
  'new-material': 'materials', 'new-project': 'projects', 'new-wbs': 'wbs',
};
const TITLES: Record<Page, string> = {
  dashboard: 'Procurement Dashboard', pr: 'Purchase Requisitions', rfq: 'Requests for Quotation', po: 'Purchase Orders',
  suppliers: 'Suppliers', materials: 'Materials Catalog', projects: 'Projects', wbs: 'WBS & Budget Control',
  'new-pr': 'New Purchase Requisition', 'new-rfq': 'New Request for Quotation', 'new-po': 'New Purchase Order',
  'new-supplier': 'New Supplier', 'new-material': 'New Material', 'new-project': 'New Project', 'new-wbs': 'New WBS Element',
};
const SUBS: Partial<Record<Page, string>> = {
  'new-pr': 'Request materials for a project WBS element.', 'new-rfq': 'Ask approved suppliers to quote on materials.',
  'new-po': 'Order materials from an approved supplier.', 'new-supplier': 'Register a vendor in the supplier master.',
  'new-material': 'Add an item to the materials catalog.', 'new-project': 'Create a project to plan and buy against.',
  'new-wbs': 'Add an element to a project work breakdown structure.',
};
const LIVE = ['Approved', 'Issued', 'Partially Received', 'Received', 'Closed'];

function Dashboard({ s, go }: { s: Store; go: (p: Page) => void }) {
  const count = (k: Kind, ...st: string[]) => s[k].filter((d) => st.includes(d.status)).length;
  const committed = s.po.filter((d) => LIVE.includes(d.status)).reduce((t, d) => t + total(d), 0);
  const pending = [...s.pr.filter((d) => d.status === 'Submitted'), ...s.po.filter((d) => d.status === 'Pending Approval')];
  const poStatuses = Array.from(new Set(s.po.map((d) => d.status)));
  const kpis: { label: string; value: string; sub: string; to: Page; icon: string }[] = [
    { label: 'Open requisitions', value: String(count('pr', 'Draft', 'Submitted', 'Approved')), sub: `${count('pr', 'Submitted')} awaiting approval`, to: 'pr', icon: '✎' },
    { label: 'RFQs in progress', value: String(count('rfq', 'Draft', 'Issued', 'Evaluated')), sub: `${count('rfq', 'Awarded')} awarded`, to: 'rfq', icon: '✉' },
    { label: 'PO value committed', value: usd(committed), sub: `${count('po', 'Issued', 'Partially Received')} POs awaiting delivery`, to: 'po', icon: '≡' },
    { label: 'Approved suppliers', value: String(s.suppliers.filter((x) => x.status === 'Approved').length), sub: `${s.suppliers.length} in total`, to: 'suppliers', icon: '⌂' },
  ];
  const quick: { label: string; to: Page }[] = [
    { label: 'New PR', to: 'new-pr' }, { label: 'New RFQ', to: 'new-rfq' }, { label: 'New PO', to: 'new-po' },
    { label: 'New supplier', to: 'new-supplier' }, { label: 'New material', to: 'new-material' },
    { label: 'New project', to: 'new-project' }, { label: 'New WBS element', to: 'new-wbs' },
  ];
  return (
    <>
      <PageHead title="Procurement overview" sub="Requisitions, sourcing, orders and budget at a glance." />
      <div className="kpis">
        {kpis.map((k) => (
          <button key={k.label} className="kpi" onClick={() => go(k.to)}>
            <i className="chip">{k.icon}</i><span>{k.label}</span><strong>{k.value}</strong><small>{k.sub}</small>
          </button>
        ))}
      </div>
      <Card title="Quick actions">
        <div className="quick">{quick.map((q) => <button key={q.to} className="btn ghost sm" onClick={() => go(q.to)}>+ {q.label}</button>)}</div>
      </Card>
      <div className="grid2">
        <Card title="Purchase orders by status">
          {poStatuses.map((st) => (
            <div className="row" key={st}><Badge s={st} /><Bar pct={(count('po', st) / s.po.length) * 100} /><b>{count('po', st)}</b></div>
          ))}
        </Card>
        <Card title="Awaiting approval">
          {pending.length === 0 && <p className="muted">Nothing pending.</p>}
          {pending.map((d) => (
            <div className="row between" key={d.no}>
              <span><b>{d.no}</b><br /><small className="muted">{d.party}</small></span><span>{usd(total(d))}</span>
            </div>
          ))}
        </Card>
      </div>
      <Card title="Budget vs. commitment (top-level WBS)">
        {s.wbs.filter((w) => !w.code.includes('.')).map((w) => {
          const f = wbsFigures(w.code, w.project, s.po, s.wbs);
          return (
            <div className="row" key={`${w.project}-${w.code}`}>
              <span className="grow">{w.project} · {w.code} {w.name}</span>
              <Bar pct={f.budget ? (f.committed / f.budget) * 100 : 0} />
              <span className="num">{usd(f.committed)} / {usd(f.budget)}</span>
            </div>
          );
        })}
      </Card>
    </>
  );
}

function DocPage({ kind, s, title, sub, partyLabel, onAdvance, onNew }: {
  kind: Kind; s: Store; title: string; sub: string; partyLabel: string; onAdvance: (k: Kind, no: string) => void; onNew: () => void;
}) {
  const docs: Doc[] = s[kind];
  const [q, setQ] = useState('');
  const [st, setSt] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const statuses = ['All', ...Array.from(new Set(docs.map((d) => d.status)))];
  const rows = docs.filter((d) => (st === 'All' || d.status === st) && `${d.no} ${d.party} ${d.project}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHead title={title} sub={sub}><button className="btn" onClick={onNew}>+ New</button></PageHead>
      <div className="toolbar">
        <input placeholder="Search number, project or name…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={st} onChange={(e) => setSt(e.target.value)}>{statuses.map((x) => <option key={x}>{x}</option>)}</select>
      </div>
      <Card>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Number</th><th>Date</th><th>Project</th><th>{partyLabel}</th><th className="r">Lines</th><th className="r">Value</th><th>Status</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="muted">No documents match.</td></tr>}
              {rows.map((d) => (
                <Fragment key={d.no}>
                  <tr className="click" onClick={() => setOpen(open === d.no ? null : d.no)}>
                    <td><b>{d.no}</b></td><td>{d.date}</td><td>{d.project}</td><td>{d.party}</td>
                    <td className="r">{d.lines.length}</td><td className="r">{usd(total(d))}</td><td><Badge s={d.status} /></td>
                  </tr>
                  {open === d.no && (
                    <tr className="detail"><td colSpan={7}>
                      <p className="meta">
                        {d.required && <span>Date needed: <b>{d.required}</b></span>}
                        {d.priority && <span>Priority: <b>{d.priority}</b></span>}
                        {d.invited && <span>Invited: <b>{d.invited.join(', ')}</b></span>}
                        {d.notes && <span>Notes: <b>{d.notes}</b></span>}
                      </p>
                      <div className="tablewrap">
                        <table className="inner">
                          <thead><tr><th>Material</th><th>WBS</th><th className="r">Qty</th><th className="r">Unit price</th><th className="r">Amount</th>{kind === 'po' && <th className="r">Received</th>}</tr></thead>
                          <tbody>
                            {d.lines.map((l) => {
                              const m = matOf(s.materials, l.code);
                              return (
                                <tr key={l.code}>
                                  <td><b>{m.code}</b><br />{m.nameEn}<br /><span dir="rtl" lang="ar" className="muted">{m.nameAr}</span></td>
                                  <td>{l.wbs}</td><td className="r">{l.qty} {m.uom}</td><td className="r">{usd(l.price)}</td><td className="r">{usd(l.qty * l.price)}</td>
                                  {kind === 'po' && <td className="r">{l.rec} / {l.qty}</td>}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {NEXT[kind][d.status] && <button className="btn" onClick={() => onAdvance(kind, d.no)}>Move to “{NEXT[kind][d.status]}”</button>}
                    </td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function Suppliers({ s, onNew }: { s: Store; onNew: () => void }) {
  return (
    <>
      <PageHead title="Suppliers" sub="Vendor master and approval status."><button className="btn" onClick={onNew}>+ New supplier</button></PageHead>
      <Card>
        <div className="tablewrap"><table>
          <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>City</th><th>Terms</th><th>Contact</th><th>Rating</th><th>Status</th></tr></thead>
          <tbody>
            {s.suppliers.map((x) => (
              <tr key={x.code}>
                <td>{x.code}</td><td><b>{x.name}</b></td><td>{x.type}</td><td>{x.city}</td><td>{x.terms}</td>
                <td>{x.email || x.phone || '—'}</td><td>{x.rating ? `${x.rating.toFixed(1)} ★` : '—'}</td><td><Badge s={x.status} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </>
  );
}

function Materials({ s, onNew }: { s: Store; onNew: () => void }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...Array.from(new Set(s.materials.map((m) => m.category)))];
  const rows = s.materials.filter((m) => (cat === 'All' || m.category === cat) && `${m.code} ${m.nameEn} ${m.nameAr}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHead title="Materials catalog" sub={`${rows.length} of ${s.materials.length} sample items (from the 63,620-item catalog).`}><button className="btn" onClick={onNew}>+ New material</button></PageHead>
      <div className="toolbar">
        <input placeholder="Search code, English or Arabic name…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <Card>
        <div className="tablewrap"><table>
          <thead><tr><th>Code</th><th>English name</th><th>Arabic name</th><th>Category</th><th>UoM</th></tr></thead>
          <tbody>{rows.map((m) => <tr key={m.code}><td><b>{m.code}</b></td><td>{m.nameEn}</td><td dir="rtl" lang="ar">{m.nameAr}</td><td>{m.category}</td><td>{m.uom}</td></tr>)}</tbody>
        </table></div>
      </Card>
    </>
  );
}

function Projects({ s, onNew }: { s: Store; onNew: () => void }) {
  return (
    <>
      <PageHead title="Projects" sub="Every requisition, RFQ and PO is booked against a project."><button className="btn" onClick={onNew}>+ New project</button></PageHead>
      <Card>
        <div className="tablewrap"><table>
          <thead><tr><th>Code</th><th>Name</th><th>Client</th><th>Location</th><th>Period</th><th className="r">Budget</th><th className="r">PO committed</th><th>Status</th></tr></thead>
          <tbody>
            {s.projects.map((p) => (
              <tr key={p.code}>
                <td><b>{p.code}</b></td><td>{p.name}</td><td>{p.client}</td><td>{p.location}</td><td>{p.start} → {p.end}</td>
                <td className="r">{usd(p.budget)}</td>
                <td className="r">{usd(s.po.filter((d) => d.project === p.code && LIVE.includes(d.status)).reduce((t, d) => t + total(d), 0))}</td>
                <td><Badge s={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [menu, setMenu] = useState(false);
  const [s, setS] = useState<Store>(INITIAL);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);
  const go = (p: Page) => { setPage(p); setMenu(false); window.scrollTo(0, 0); };
  const done = (to: Page, msg: string) => { setToast(msg); go(to); };
  const mapDocs = (st: Store, k: Kind, f: (ds: Doc[]) => Doc[]): Store =>
    k === 'pr' ? { ...st, pr: f(st.pr) } : k === 'rfq' ? { ...st, rfq: f(st.rfq) } : { ...st, po: f(st.po) };
  const advance = (k: Kind, no: string) =>
    setS((p) => mapDocs(p, k, (ds) => ds.map((d) => (d.no === no && NEXT[k][d.status] ? { ...d, status: NEXT[k][d.status] } : d))));
  const addDoc = (k: Kind, d: Doc) => { setS((p) => mapDocs(p, k, (ds) => [...ds, d])); done(k, `${d.no} created as ${d.status}`); };
  const sortWbs = (a: WbsItem, b: WbsItem) => a.project.localeCompare(b.project) || a.code.localeCompare(b.code, undefined, { numeric: true });
  const importWbs = (items: WbsItem[]) => {
    setS((p) => ({ ...p, wbs: [...p.wbs, ...items].sort(sortWbs) }));
    setToast(`${items.length} WBS element${items.length > 1 ? 's' : ''} imported into ${items[0].project}`);
  };
  const active = PARENT[page] ?? page;
  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  return (
    <div className="app">
      <aside className={menu ? 'side open' : 'side'}>
        <div className="brand"><span className="logo">B</span><div>BuildERP<small>Procurement</small></div></div>
        <nav>
          {groups.map((g) => (
            <Fragment key={g}>
              <div className="grp">{g}</div>
              {NAV.filter((n) => n.group === g).map((n) => (
                <button key={n.id} className={active === n.id ? 'active' : ''} onClick={() => go(n.id)}><span className="ico">{n.icon}</span>{n.label}</button>
              ))}
            </Fragment>
          ))}
        </nav>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <div className="main">
        <header className="top">
          <button className="burger" aria-label="Menu" onClick={() => setMenu(true)}>☰</button>
          <div className="crumb">Procurement <span>›</span> <b>{TITLES[page]}</b></div>
          <div className="user"><span className="avatar">OK</span><span className="uname">Abdelrahman Ali<small>Procurement Officer</small></span></div>
        </header>
        <main className="content">
          {PARENT[page] && <PageHead title={TITLES[page]} sub={SUBS[page]} />}
          {page === 'dashboard' && <Dashboard s={s} go={go} />}
          {page === 'pr' && <DocPage kind="pr" s={s} title="Purchase requisitions" sub="Site requests awaiting sourcing." partyLabel="Requested by" onAdvance={advance} onNew={() => go('new-pr')} />}
          {page === 'rfq' && <DocPage kind="rfq" s={s} title="Requests for quotation" sub="Quotation rounds with invited suppliers." partyLabel="Suppliers" onAdvance={advance} onNew={() => go('new-rfq')} />}
          {page === 'po' && <DocPage kind="po" s={s} title="Purchase orders" sub="Commitments placed with suppliers." partyLabel="Supplier" onAdvance={advance} onNew={() => go('new-po')} />}
          {page === 'suppliers' && <Suppliers s={s} onNew={() => go('new-supplier')} />}
          {page === 'materials' && <Materials s={s} onNew={() => go('new-material')} />}
          {page === 'projects' && <Projects s={s} onNew={() => go('new-project')} />}
          {page === 'wbs' && <WbsPage s={s} onNew={() => go('new-wbs')} onImport={importWbs} />}
          {(page === 'new-pr' || page === 'new-rfq' || page === 'new-po') && (
            <DocForm key={page} kind={page === 'new-pr' ? 'pr' : page === 'new-rfq' ? 'rfq' : 'po'} s={s} onSave={addDoc} onCancel={() => go(PARENT[page] ?? 'dashboard')} />
          )}
          {page === 'new-supplier' && <SupplierForm s={s} onCancel={() => go('suppliers')} onSave={(x) => { setS((p) => ({ ...p, suppliers: [...p.suppliers, x] })); done('suppliers', `Supplier ${x.code} created`); }} />}
          {page === 'new-material' && <MaterialForm s={s} onCancel={() => go('materials')} onSave={(x) => { setS((p) => ({ ...p, materials: [...p.materials, x] })); done('materials', `Material ${x.code} added`); }} />}
          {page === 'new-project' && <ProjectForm s={s} onCancel={() => go('projects')} onSave={(x) => { setS((p) => ({ ...p, projects: [...p.projects, x] })); done('projects', `Project ${x.code} created`); }} />}
          {page === 'new-wbs' && <WbsForm s={s} onCancel={() => go('wbs')} onSave={(x) => { setS((p) => ({ ...p, wbs: [...p.wbs, x].sort(sortWbs) })); done('wbs', `WBS ${x.code} added`); }} />}
        </main>
      </div>
      {toast && <div className="toast" role="status">✓ {toast}</div>}
    </div>
  );
}
