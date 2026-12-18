import type { ReactNode } from 'react';

export function Badge({ s }: { s: string }) {
  return <span className={`badge s-${s.toLowerCase().replace(/\s+/g, '-')}`}>{s}</span>;
}
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="card">
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}
export function Bar({ pct }: { pct: number }) {
  return (
    <div className="bar" title={`${Math.round(pct)}%`}>
      <i className={pct > 90 ? 'hot' : ''} style={{ width: `${Math.min(100, Math.round(pct))}%` }} />
    </div>
  );
}
export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="phead">
      <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      <div className="pact">{children}</div>
    </div>
  );
}
