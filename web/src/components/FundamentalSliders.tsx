import { Button } from '@chirag127/oriz-shell/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardAction } from '@chirag127/oriz-shell/ui/card';
import type { Filter } from './FilterBuilder';
import { METRICS, METRIC_GROUPS, type Metric, type Weights, DEFAULT_WEIGHTS, cloneWeights } from '../lib/scoring';

// The ~28 fundamental rows. Each row = a DUAL-THUMB filter band (writes to the
// shared Filter state, reusing passes()) PLUS a WEIGHT dial (how much the metric
// drives the composite). Key-6 always visible; the rest under expandable
// category <details>. A band left at full min–max applies no filter (dropped).
interface Props {
  filters: Filter[]; setFilters: (f: Filter[]) => void;
  weights: Weights; setWeights: (w: Weights) => void;
  onClear: () => void;
}

// current [min, max] for a field, read from num filters (>= / <= / between)
function bounds(m: Metric, filters: Filter[]): [number, number] {
  let lo = m.lo, hi = m.hi;
  for (const f of filters) {
    if (f.kind !== 'num' || f.field !== m.key) continue;
    if (f.op === '>=' || f.op === '>') lo = Math.max(lo, f.a);
    else if (f.op === '<=' || f.op === '<') hi = Math.min(hi, f.a);
    else if (f.op === 'between') { lo = Math.max(lo, f.a); hi = Math.min(hi, f.b ?? m.hi); }
  }
  return [Math.max(m.lo, Math.min(lo, m.hi)), Math.min(m.hi, Math.max(hi, m.lo))];
}

export function FundamentalSliders({ filters, setFilters, weights, setWeights, onClear }: Props) {
  // rewrite the two band-filters for a field; drop when at the extreme (= off)
  const setRange = (m: Metric, lo: number, hi: number) => {
    const rest = filters.filter((f) => !(f.kind === 'num' && f.field === m.key));
    const add: Filter[] = [];
    if (lo > m.lo) add.push({ kind: 'num', field: m.key, op: '>=', a: lo });
    if (hi < m.hi) add.push({ kind: 'num', field: m.key, op: '<=', a: hi });
    setFilters([...rest, ...add]);
  };
  const setWeight = (key: string, v: number) => setWeights({ ...cloneWeights(weights), [key]: v });

  const row = (m: Metric) => {
    const [lo, hi] = bounds(m, filters);
    const banded = lo > m.lo || hi < m.hi;
    const w = weights[m.key] || 0;
    const pctLo = ((lo - m.lo) / (m.hi - m.lo)) * 100;
    const pctHi = ((hi - m.lo) / (m.hi - m.lo)) * 100;
    return (
      <div className={'srow' + (banded ? ' on' : '') + (w > 0 ? ' weighted' : '')} key={m.key}>
        <div className="slab" title={m.help}>
          <span className="sname">{m.label}<span className="sdir">{m.dir === -1 ? ' ↓good' : ' ↑good'}</span></span>
          <span className="sval">{banded ? `${m.fmt(lo)}–${m.fmt(hi)}` : 'any'}</span>
        </div>
        <div className="strack">
          <span className="sfill" style={{ left: pctLo + '%', right: (100 - pctHi) + '%' }}></span>
          <input type="range" min={m.lo} max={m.hi} step={m.step} value={lo}
            onChange={(e) => setRange(m, Math.min(+(e.target as HTMLInputElement).value, hi), hi)}
            aria-label={`${m.label} minimum`} />
          <input type="range" min={m.lo} max={m.hi} step={m.step} value={hi}
            onChange={(e) => setRange(m, lo, Math.max(+(e.target as HTMLInputElement).value, lo))}
            aria-label={`${m.label} maximum`} />
        </div>
        <div className="wdial" title="weight in the composite rank">
          <input type="range" min={0} max={30} step={1} value={w}
            onChange={(e) => setWeight(m.key, +(e.target as HTMLInputElement).value)}
            aria-label={`${m.label} weight`} />
          <span className="wval">{w}</span>
        </div>
      </div>
    );
  };

  const key6 = METRICS.filter((m) => m.key6);
  const byGroup = (g: string) => METRICS.filter((m) => m.group === g && !m.key6);

  return (
    <Card size="sm" className="mb-3.5">
      <CardHeader>
        <CardTitle className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase" role="heading" aria-level={2}>Metrics — filter band + weight</CardTitle>
        <CardAction><Button variant="outline" size="xs" onClick={onClear}>clear</Button></CardAction>
      </CardHeader>
      <CardContent>
      <div className="scol-head">
        <span>metric</span><span>filter band</span><span>weight</span>
      </div>
      <div className="sgrid">{key6.map(row)}</div>
      {METRIC_GROUPS.map((g) => {
        const ms = byGroup(g);
        if (!ms.length) return null;
        const anyW = ms.some((m) => (weights[m.key] || 0) > 0);
        return (
          <details className="scat" key={g} open={g === 'Valuation'}>
            <summary>{g}<span className="scat-n">{ms.length}{anyW ? ' · weighted' : ''}</span></summary>
            <div className="sgrid">{ms.map(row)}</div>
          </details>
        );
      })}
      <p className="note">Drag the <b>band</b> to filter (left at full = off, ignored). Drag the <b>weight</b> to set how much the metric drives the composite rank (0 = excluded). Default weights are value-heavy; presets re-tilt them.</p>
      </CardContent>
    </Card>
  );
}

export { DEFAULT_WEIGHTS };
