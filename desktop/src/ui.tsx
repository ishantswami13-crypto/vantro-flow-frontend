import { useEffect, useRef, useState, type ReactNode } from 'react';
import { asOf, healthLabel, healthTone, LIFECYCLE_LABEL, LIFECYCLE_TONE, type ActionLifecycle, type EvidenceItem, type EvidenceSet, type FeatureAction } from '@starlane/contracts';
import type { Resource } from './lib/useResource';

export function Mark({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) {
  // The Northmore N, same master as the app icon (brand/northmore-n.svg).
  return (
    <svg width={size} height={size} viewBox="0 0 1000 1000" aria-hidden="true">
      <path transform="translate(90 90) scale(0.82)" d="M963.4 0L963.4 28.2Q918.3 33.8 895.8 51.4Q873.2 69 865.5 107Q857.7 145.1 857.7 214.1L857.7 1000Q840.8 998.6 823.2 998.6Q805.6 998.6 785.9 1000L174.6 225.4L174.6 766.2Q174.6 843.7 183.1 885.2Q191.5 926.8 220.4 944.4Q249.3 962 311.3 969L311.3 997.2Q284.5 994.4 240.8 993.7Q197.2 993 159.2 993Q126.8 993 93 993.7Q59.2 994.4 36.6 997.2L36.6 969Q81.7 962 104.2 945.1Q126.8 928.2 134.5 889.4Q142.3 850.7 142.3 783.1L142.3 149.3Q142.3 97.2 134.5 72.5Q126.8 47.9 103.5 38.7Q80.3 29.6 36.6 28.2L36.6 0Q59.2 1.4 93 2.8Q126.8 4.2 159.2 4.2Q193 4.2 223.9 2.8Q254.9 1.4 280.3 0L825.4 671.8L825.4 231Q825.4 153.5 816.9 112Q808.5 70.4 779.6 52.1Q750.7 33.8 688.7 28.2L688.7 0Q715.5 1.4 759.2 2.8Q802.8 4.2 840.8 4.2Q874.6 4.2 907.7 2.8Q940.8 1.4 963.4 0" fill={color} />
    </svg>
  );
}

export function Health({ health }: { health: string }) {
  const tone = healthTone[health] || 'muted';
  return <span className={`chip ${tone === 'muted' ? '' : tone}`}><span className={`dot ${tone}`} />{healthLabel(health)}</span>;
}

export function Page({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="page fade-in">
      <div className="page-head"><h1 className="page-title">{title}</h1>{aside ? <div className="aside">{aside}</div> : null}</div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><div className="t">{title}</div>{children ? <div className="small">{children}</div> : null}</div>;
}

export function Spinner({ label }: { label?: string }) {
  return <span className="muted small" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><span className="spin" />{label}</span>;
}

/** Loading / error / stale-data framing shared by every screen. */
export function Loaded<T>({ r, children, empty }: { r: Resource<T>; children: (d: T) => ReactNode; empty?: ReactNode }) {
  if (r.data === undefined) {
    if (r.loading) return <div className="panel panel-pad"><Spinner label="Loading…" /></div>;
    if (r.error) {
      return (
        <div className="panel panel-pad">
          <div className="err" style={{ marginBottom: 10 }}>{r.offline ? 'Northmore cannot be reached from this computer.' : r.error.message}</div>
          <button className="btn sm" onClick={() => void r.reload()}>Try again</button>
        </div>
      );
    }
    return <>{empty}</>;
  }
  return <>{children(r.data)}</>;
}

export function Stale({ r }: { r: Resource<unknown> }) {
  if (!r.error || r.data === undefined) return null;
  return <span className="chip warn" title={r.error.message}>{r.offline ? 'Offline' : 'Not refreshed'} · {asOf(r.fetchedAt)}</span>;
}

export const Chevron = () => <span className="chev" aria-hidden="true">›</span>;

// ── Motion primitives ─────────────────────────────────────────────────────
// Motion here carries meaning only (a value changed, work is happening, a
// decision landed). Durations sit in the 150–600 ms band people read as
// "responsive but visible"; ease-out because things arriving should settle,
// not accelerate. prefers-reduced-motion turns all of it off (styles.css).
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A figure that counts from its previous value to the new one — only when the
 * value really changes, so a refresh with the same number stays still. Tabular
 * numerals in a box sized for the final string keep Indian-grouping commas
 * from shifting as digits grow.
 */
export function Figure({ value, format, ms = 600 }: { value: number; format: (n: number) => string; ms?: number }) {
  const prev = useRef<number | null>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === null || from === value || reducedMotion()) { setShown(value); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setShown(from + (value - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  const final = format(value);
  return <span className="fig" style={{ display: 'inline-block', minWidth: `${final.length}ch` }}>{format(Number.isInteger(value) ? Math.round(shown) : Math.round(shown * 100) / 100)}</span>;
}

/** A proportion bar that grows from its start (scaleX) — pre-attentive length reads faster than numbers. */
export function Bar({ ratio, tone = 'ink', label }: { ratio: number; tone?: 'ink' | 'warn' | 'ok' | 'bad' | 'faint'; label?: string }) {
  const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return (
    <span className="bar" role={label ? 'img' : undefined} aria-label={label}>
      <span className={`bar-fill ${tone}`} style={{ transform: `scaleX(${r})` }} />
    </span>
  );
}

/** Three dots that rise in turn — "working", with a visible rhythm but no false progress. */
export function TypingDots({ label = 'Working' }: { label?: string }) {
  return <span className="typing" role="status" aria-label={label}><i /><i /><i /></span>;
}

/** A check that draws itself once — closure for a completed decision. */
export function DoneCheck() {
  return (
    <svg className="done-check" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M7 12.5l3.2 3.2L17 9" />
    </svg>
  );
}

// ── Shared feature primitives ─────────────────────────────────────────────

const KIND_TITLE: Record<string, string> = {
  fact: 'From your records', calculated: 'Worked out from your records', assumption: 'An assumption — change it if you know better',
  estimate: 'A projection that depends on assumptions', model: 'Inferred by Northmore — may be wrong', observed: 'From your records', forecast: 'A projection',
};

export function showValue(v: unknown, unit?: string): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') {
    if (unit === 'INR') return `₹${Math.round(v).toLocaleString('en-IN')}`;
    const s = Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return unit && unit !== 'INR' ? `${s} ${unit}` : s;
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export function KindTag({ kind }: { kind: string }) {
  return <span className={`kind ${kind}`} title={KIND_TITLE[kind] || kind}>{kind}</span>;
}

export function FactRow({ f }: { f: EvidenceItem }) {
  return (
    <div className="fact">
      <span>{f.label}{f.note ? <span className="faint small"> · {f.note}</span> : null}</span>
      <span className="fig">{showValue(f.value, f.unit)}</span>
      <KindTag kind={f.kind} />
    </div>
  );
}

/** Evidence is one primitive across features: what, what kind, from where. */
export function EvidencePanel({ ev, title = 'Evidence' }: { ev: EvidenceSet | null | undefined; title?: string }) {
  if (!ev) return null;
  return (
    <div>
      <h2 className="section">{title}</h2>
      <div className="panel">{ev.facts.length ? ev.facts.map((f, i) => <FactRow key={i} f={f} />) : <Empty title="No evidence was recorded." />}</div>
      <div className="small faint" style={{ marginTop: 8 }}>
        {ev.summary}{ev.method ? ` ${ev.method}.` : ''}{ev.sources.length ? ` Source: ${ev.sources.join(', ')}.` : ''}
      </div>
    </div>
  );
}

export function LifecycleChip({ state }: { state: ActionLifecycle }) {
  const tone = LIFECYCLE_TONE[state] || 'muted';
  return <span className={`chip ${tone === 'muted' ? '' : tone}`}>{LIFECYCLE_LABEL[state] || state}</span>;
}

export function ActionList({ actions, onOpen, empty }: { actions: FeatureAction[]; onOpen: (id: string) => void; empty?: ReactNode }) {
  if (!actions.length) return <>{empty ?? <Empty title="No actions." />}</>;
  return (
    <ul className="rows">
      {actions.map((a) => (
        <li key={a.id}>
          <button className="row" onClick={() => onOpen(a.id)}>
            <span className={`risk ${a.riskLevel}`} aria-label={`${a.riskLevel} risk`} />
            <span style={{ minWidth: 0 }}>
              <div className="t">{a.title}</div>
              <div className="s">{a.description || a.type.replace(/_/g, ' ')}</div>
            </span>
            <LifecycleChip state={a.lifecycle} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export const inrShort = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
