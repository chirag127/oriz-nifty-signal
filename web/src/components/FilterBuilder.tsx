import { useState } from 'react';
import { Badge } from '@chirag127/oriz-shell/ui/badge';
import { Button } from '@chirag127/oriz-shell/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@chirag127/oriz-shell/ui/card';
import { Input } from '@chirag127/oriz-shell/ui/input';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@chirag127/oriz-shell/ui/native-select';
import type { StockRow } from '../lib/screener';
import { COLS } from '../lib/scoring';

export type Filter =
  | { kind: 'num'; field: string; op: string; a: number; b?: number }
  | { kind: 'flag'; field: 'mtf_eligible' | 'n500' | 'quality_flag'; on: boolean }
  | { kind: 'text'; field: 'sector'; vals: string[] }
  | { kind: 'derived'; field: 'composite' | 'aftertax_1y'; op: string; a: number; b?: number };

const NUM_COLS = COLS.filter((c) => c.filterable);
const OPS = [['>=', '≥'], ['<=', '≤'], ['>', '>'], ['<', '<'], ['between', 'between']];

export function passes(row: StockRow, filters: Filter[], composite: number | null, aftertax: number | null): boolean {
  for (const f of filters) {
    if (f.kind === 'num' || f.kind === 'derived') {
      const v = f.kind === 'derived'
        ? (f.field === 'composite' ? composite : aftertax)
        : (f.field === 'fii_dii'
            ? ((row.fii == null && row.dii == null) ? undefined : (row.fii ?? 0) + (row.dii ?? 0))
            : (row[f.field] as number | undefined));
      if (typeof v !== 'number') return false;
      if (f.op === '>=' && !(v >= f.a)) return false;
      if (f.op === '<=' && !(v <= f.a)) return false;
      if (f.op === '>' && !(v > f.a)) return false;
      if (f.op === '<' && !(v < f.a)) return false;
      if (f.op === 'between' && !(v >= f.a && v <= (f.b ?? f.a))) return false;
    } else if (f.kind === 'flag') {
      if (Boolean(row[f.field]) !== f.on) return false;
    } else if (f.kind === 'text') {
      if (f.vals.length && !f.vals.includes(String(row.sector ?? ''))) return false;
    }
  }
  return true;
}

export function FilterBuilder({ filters, setFilters }: { filters: Filter[]; setFilters: (f: Filter[]) => void }) {
  const [field, setField] = useState('pe');
  const [op, setOp] = useState('<=');
  const [a, setA] = useState('');
  const [b, setB] = useState('');

  const add = () => {
    const na = parseFloat(a);
    if (!isFinite(na)) return;
    const derivedKeys = ['composite', 'aftertax_1y'];
    const f: Filter = derivedKeys.includes(field)
      ? { kind: 'derived', field: field as 'composite' | 'aftertax_1y', op, a: na, b: op === 'between' ? parseFloat(b) : undefined }
      : { kind: 'num', field, op, a: na, b: op === 'between' ? parseFloat(b) : undefined };
    setFilters([...filters, f]);
    setA(''); setB('');
  };
  const remove = (i: number) => setFilters(filters.filter((_, j) => j !== i));
  const toggleFlag = (field: 'mtf_eligible' | 'n500' | 'quality_flag', on: boolean) => {
    const key = JSON.stringify({ kind: 'flag', field, on });
    const idx = filters.findIndex((x) => JSON.stringify(x) === key);
    if (idx >= 0) setFilters(filters.filter((_, j) => j !== idx));
    else setFilters([...filters.filter((x) => !(x.kind === 'flag' && x.field === field)), { kind: 'flag', field, on }]);
  };
  const flagOn = (field: string, on: boolean) => filters.some((x) => x.kind === 'flag' && x.field === field && x.on === on);

  const label = (field: string) => {
    if (field === 'composite') return 'Composite';
    if (field === 'aftertax_1y') return 'After-tax 1Y';
    return COLS.find((c) => c.key === field)?.label ?? field;
  };

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase" role="heading" aria-level={2}>Filter builder</CardTitle>
      </CardHeader>
      <CardContent>
      <div className="grid grid-cols-2 gap-2">
        <NativeSelect className="col-span-2 w-full" value={field} onChange={(e) => setField(e.target.value)} aria-label="metric">
          <NativeSelectOptGroup label="Scores">
            <NativeSelectOption value="composite">Composite (live)</NativeSelectOption>
            <NativeSelectOption value="aftertax_1y">After-tax 1Y</NativeSelectOption>
          </NativeSelectOptGroup>
          {Object.entries(groupCols()).map(([g, cs]) => (
            <NativeSelectOptGroup label={g} key={g}>
              {cs.map((c) => <NativeSelectOption value={c.key} key={c.key}>{c.label}</NativeSelectOption>)}
            </NativeSelectOptGroup>
          ))}
        </NativeSelect>
        <NativeSelect className="w-full" value={op} onChange={(e) => setOp(e.target.value)} aria-label="operator">
          {OPS.map(([v, l]) => <NativeSelectOption value={v} key={v}>{l}</NativeSelectOption>)}
        </NativeSelect>
        <Input type="number" step="any" value={a} placeholder="value" onChange={(e) => setA(e.target.value)} aria-label="value" />
        {op === 'between' && <Input type="number" step="any" value={b} placeholder="to" onChange={(e) => setB(e.target.value)} aria-label="upper" />}
        <Button className="col-span-2" onClick={add}>add</Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {([['mtf_eligible', 'MTF-eligible'], ['quality_flag', 'Quality'], ['n500', 'Nifty 500']] as const).map(([k, l]) => (
          <Button key={k} size="xs" variant={flagOn(k, true) ? 'default' : 'outline'} aria-pressed={flagOn(k, true)} className="rounded-full" onClick={() => toggleFlag(k, true)}>{l}</Button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filters.map((f, i) => (
          <Badge variant="secondary" className="h-auto gap-1 py-0.5 pr-1 font-mono" key={i}>
            {f.kind === 'flag' ? `${label(f.field)} ${f.on ? '✓' : '✗'}`
              : f.kind === 'text' ? `sector: ${f.vals.join(', ')}`
              : `${label(f.field)} ${op2sym(f.op)} ${f.a}${f.op === 'between' ? '–' + (f.b ?? '') : ''}`}
            <Button variant="ghost" size="icon-xs" className="size-4" aria-label="remove" onClick={() => remove(i)}>×</Button>
          </Badge>
        ))}
        {!filters.length && <span className="font-mono text-[11px] text-muted-foreground">no filters — whole universe</span>}
      </div>
      </CardContent>
    </Card>
  );
}

function op2sym(op: string) { return op === '>=' ? '≥' : op === '<=' ? '≤' : op; }
function groupCols() {
  const g: Record<string, typeof NUM_COLS> = {};
  for (const c of NUM_COLS) (g[c.group || 'Other'] ||= []).push(c);
  return g;
}
