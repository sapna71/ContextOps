'use client';
import { useState, type FormEvent } from 'react';
import { Background, ReactFlow, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { api, type ImpactItem, type ImpactResult } from './api';
import { Badge, Button, Empty, Heading, field, panel } from './ui';

const color = { High: '#f87171', Medium: '#fbbf24', Low: '#3b82f6' } as const;
const tone = { High: 'red', Medium: 'amber', Low: 'blue' } as const;
const order: ImpactItem['risk'][] = ['High', 'Medium', 'Low'];
const box = { background: '#111114', color: '#f4f4f5', borderRadius: 8, padding: 8 };

function buildGraph(items: ImpactItem[], change: string): { nodes: Node[]; edges: Edge[] } {
  const worst = new Map<string, ImpactItem['risk']>();
  for (const i of items) {
    const cur = worst.get(i.source);
    if (!cur || order.indexOf(i.risk) < order.indexOf(cur)) worst.set(i.source, i.risk);
  }
  const sources = [...worst.entries()];
  const nodes: Node[] = [
    { id: 'change', position: { x: 0, y: ((sources.length - 1) * 90) / 2 }, data: { label: change.slice(0, 40) }, style: { ...box, border: '1px solid #8b5cf6' } },
    ...sources.map(([s, r], i): Node => ({ id: s, position: { x: 320, y: i * 90 }, data: { label: s }, style: { ...box, border: `1px solid ${color[r]}` } })),
  ];
  const edges: Edge[] = sources.map(([s, r]) => ({ id: `e-${s}`, source: 'change', target: s, animated: r === 'High', style: { stroke: color[r] } }));
  return { nodes, edges };
}

export function Impact({ log }: { log: (text: string, mode: string) => void }) {
  const [change, setChange] = useState('');
  const [path, setPath] = useState('');
  const [result, setResult] = useState<ImpactResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function run(e: FormEvent) {
    e.preventDefault();
    if (busy || change.trim().length < 5) return;
    setBusy(true); setError('');
    api<ImpactResult>('/impact', { method: 'POST', body: JSON.stringify({ change: change.trim(), path: path.trim() }) })
      .then(r => { setResult(r); log(change.trim(), 'Change Impact'); })
      .catch(err => setError(err instanceof Error ? err.message : 'Analysis failed.'))
      .finally(() => setBusy(false));
  }
  const graph = result && result.items.length ? buildGraph(result.items, change) : null;

  return <>
    <Heading title="Change Impact" description="Describe a change and see which indexed docs, decisions and code it may affect." />
    <form onSubmit={run} className={`${panel} mb-5 grid gap-3 p-5`}>
      <label className="grid gap-2 font-medium">Proposed change<textarea className={`${field} py-2`} rows={3} value={change} onChange={e => setChange(e.target.value)} placeholder="Raise the payment retry limit from 3 to 5" /></label>
      <label className="grid gap-2 font-medium">Changed file (optional)<input className={field} value={path} onChange={e => setPath(e.target.value)} placeholder="src/payments/retry.ts" /></label>
      <Button primary type="submit" disabled={busy || change.trim().length < 5}>{busy ? 'Analysing…' : 'Analyse impact'}</Button>
    </form>
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    {!result && !busy && !error && <Empty title="No analysis yet">Risk is based on how strongly your indexed content matches the change.</Empty>}
    {result && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 p-5`}>
        <div className="mb-3 flex items-center gap-3"><h2 className="font-semibold">Dependency graph</h2><Badge tone={tone[result.risk]}>{result.risk} risk</Badge></div>
        {graph ? <div className="h-80 rounded-lg border border-line"><ReactFlow nodes={graph.nodes} edges={graph.edges} fitView style={{ background: '#09090B' }} nodesDraggable={false} nodesConnectable={false}><Background color="#242429" /></ReactFlow></div> : <p className="text-muted">Nothing in your sources relates to this change.</p>}
        <p className="mt-4 whitespace-pre-wrap leading-6 text-[#d0cfd7]">{result.summary}</p>
      </section>
      <section className={`${panel} min-w-0 p-5`}>
        <h2 className="font-semibold">Related content</h2>
        <ul className="mt-3 divide-y divide-line">{result.items.map(i => <li key={i.title + i.source} className="py-3">
          <div className="flex items-center gap-2"><Badge tone={tone[i.risk]}>{i.risk}</Badge><span className="truncate font-medium">{i.title}</span></div>
          <p className="mt-1 line-clamp-3 text-muted">{i.snippet}</p></li>)}</ul>
      </section>
    </div>}
  </>;
}