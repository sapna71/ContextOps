'use client';
import { useEffect, useMemo, useState } from 'react';
import { Background, ReactFlow, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { api, type GraphData } from './api';
import { Badge, Empty, Heading, field, panel } from './ui';

type GNode = GraphData['nodes'][number];
const node = (n: GNode, x: number, y: number, q: string): Node => ({
  id: n.id, position: { x, y }, data: { label: n.label },
  style: { background: '#111114', color: '#f4f4f5', border: `1px solid ${n.kind === 'source' ? '#8b5cf6' : '#3b82f6'}`, borderRadius: 8, padding: 8, width: 200, fontSize: 12, opacity: !q || n.label.toLowerCase().includes(q) ? 1 : 0.25 },
});

function layout(data: GraphData, query: string): { nodes: Node[]; edges: Edge[] } {
  const q = query.trim().toLowerCase();
  const nodes: Node[] = [];
  let y = 0;
  for (const src of data.nodes.filter(n => n.kind === 'source')) {
    const docs = data.nodes.filter(n => n.kind === 'document' && n.source === src.label);
    const rows = Math.max(1, Math.ceil(docs.length / 3));
    nodes.push(node(src, 0, y + ((rows - 1) * 64) / 2, q));
    docs.forEach((d, i) => nodes.push(node(d, 300 + (i % 3) * 230, y + Math.floor(i / 3) * 64, q)));
    y += rows * 64 + 50;
  }
  const edges: Edge[] = data.edges.map(e => ({ id: e.id, source: e.source, target: e.target, style: e.kind === 'similar' ? { stroke: '#34d399', strokeDasharray: '4 4' } : { stroke: '#3f3f46' } }));
  return { nodes, edges };
}

export function Graph() {
  const [data, setData] = useState<GraphData | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { api<GraphData>('/graph').then(setData).catch(e => setError(e instanceof Error ? e.message : 'Could not load the graph.')); }, []);
  const flow = useMemo(() => (data ? layout(data, query) : null), [data, query]);
  const current = data?.nodes.find(n => n.id === selected);
  const links = data && current ? data.edges.filter(e => e.source === current.id || e.target === current.id).map(e => {
    const other = data.nodes.find(n => n.id === (e.source === current.id ? e.target : e.source));
    return { id: e.id, label: other?.label ?? '', kind: e.kind, weight: e.weight };
  }).sort((a, b) => b.weight - a.weight) : [];

  return <>
    <Heading title="Knowledge Graph" description="Sources, their documents, and documents that cover similar topics." action={<Badge tone="green">Live data</Badge>} />
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    {!data && !error && <p role="status" className="text-muted">Loading…</p>}
    {data && data.nodes.length === 0 && <Empty title="No graph yet">Upload documents or connect a repository to see how they relate.</Empty>}
    {data && flow && data.nodes.length > 0 && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 p-4`}>
        <input aria-label="Highlight nodes" placeholder="Highlight a source or document" className={`${field} mb-3`} value={query} onChange={e => setQuery(e.target.value)} />
        <div className="h-[520px] rounded-lg border border-line"><ReactFlow nodes={flow.nodes} edges={flow.edges} fitView style={{ background: '#09090B' }} nodesDraggable={false} nodesConnectable={false} onNodeClick={(_, n) => setSelected(n.id)}><Background color="#242429" /></ReactFlow></div>
        <p className="mt-3 text-muted">Dashed green lines link documents with similar content (average embedding similarity). Up to 60 documents are shown.</p>
      </section>
      <aside className={`${panel} min-w-0 p-5`}>
        <h2 className="font-semibold">Node inspector</h2>
        {!current ? <p className="mt-3 text-muted">Select a node to see its connections.</p> : <>
          <div className="mt-3 flex items-center gap-2"><Badge tone={current.kind === 'source' ? 'violet' : 'blue'}>{current.kind}</Badge><span className="truncate font-medium">{current.label}</span></div>
          <p className="mt-2 text-muted">{current.chunks} chunks{current.kind === 'document' && ` · in ${current.source}`}</p>
          <ul className="mt-3 divide-y divide-line">{links.map(l => <li key={l.id} className="flex justify-between gap-3 py-2"><span className="truncate">{l.label}</span><span className="shrink-0 text-muted">{l.kind === 'similar' ? `similar ${l.weight.toFixed(2)}` : 'contains'}</span></li>)}</ul>
        </>}
      </aside>
    </div>}
  </>;
}