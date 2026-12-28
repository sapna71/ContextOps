'use client';
import { useState, type FormEvent } from 'react';
import { Beaker } from 'lucide-react';
import { api, type Hit } from './api';
import { Badge, Button, Empty, Heading, field, panel } from './ui';

const labels = { bm25: 'Keyword (BM25)', dense: 'Dense (bge-small)', hybrid: 'Hybrid (50/50)', rrf: 'Hybrid + RRF', rerank: 'Hybrid + reranking' } as const;
type Mode = keyof typeof labels;
const modes = Object.keys(labels) as Mode[];
type Compare = Record<Mode, Hit[]>;

export function Lab({ log, initial }: { log: (text: string, mode: string) => void; initial: string }) {
  const [query, setQuery] = useState(initial);
  const [left, setLeft] = useState<Mode>('bm25');
  const [right, setRight] = useState<Mode>('rerank');
  const [data, setData] = useState<Compare | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ms, setMs] = useState(0);
  const [picked, setPicked] = useState<Hit | null>(null);

  function run(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2 || busy) return;
    setBusy(true); setError(''); setPicked(null);
    const start = performance.now();
    api<Compare>(`/search/compare?q=${encodeURIComponent(q)}&limit=5`)
      .then(r => { setData(r); setMs(Math.round(performance.now() - start)); log(q, 'Retrieval Lab'); })
      .catch(err => setError(err instanceof Error ? err.message : 'Search failed.'))
      .finally(() => setBusy(false));
  }
  const overlap = data ? data[left].filter(a => data[right].some(b => b.title === a.title)).length : 0;
  const select = (label: string, value: Mode, set: (m: Mode) => void) => <label className="grid gap-2 font-medium">{label}
    <select className={field} value={value} onChange={e => set(e.target.value as Mode)}>{modes.map(m => <option key={m} value={m}>{labels[m]}</option>)}</select></label>;

  return <>
    <Heading title="Retrieval Lab" description="Compare ranking strategies on your own documents and see why the results differ." action={<Badge tone="green"><Beaker size={13} /> Live data</Badge>} />
    <form className={`${panel} mb-5 grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto] xl:items-end`} onSubmit={run}>
      <label className="grid gap-2 font-medium sm:col-span-2 xl:col-span-1">Query<input className={field} value={query} onChange={e => setQuery(e.target.value)} placeholder="How do we retry failed payments?" /></label>
      {select('Strategy A', left, setLeft)}{select('Strategy B', right, setRight)}
      <Button primary type="submit" disabled={busy || query.trim().length < 2}>{busy ? 'Running…' : 'Run comparison'}</Button>
    </form>
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    {!data && !busy && !error && <Empty title="Run an experiment">Enter a query to compare two strategies on your uploaded sources.</Empty>}
    {data && <>
      <div className="grid gap-5 lg:grid-cols-2">{([left, right] as Mode[]).map((m, side) => <section key={side} className={`${panel} min-w-0 p-5`}>
        <h2 className="font-semibold">{labels[m]}</h2>
        {data[m].length === 0 ? <p className="mt-3 text-muted">No results for this strategy.</p> : <ol className="mt-3 divide-y divide-line">{data[m].map((h, i) =>
          <li key={h.title}><button onClick={() => setPicked(h)} className="flex min-h-11 w-full items-center gap-3 py-2 text-left hover:text-brand">
            <span className="text-muted">{i + 1}</span><span className="min-w-0 flex-1 truncate">{h.title}<span className="block truncate text-muted">{h.source} · Keyword #{h.bm25_rank ?? '–'} · Dense #{h.dense_rank ?? '–'}</span></span>
            <span className="tabular-nums">{h.score.toFixed(m === 'rrf' ? 4 : 2)}</span></button></li>)}</ol>}
      </section>)}</div>
      <p className="mt-4 text-muted">{overlap} of {data[left].length} top results appear in both lists · all strategies fetched in {ms} ms. Scores are strategy-specific and not comparable across columns.</p>
      {picked && <section className={`${panel} mt-5 p-5`}><h2 className="font-semibold">{picked.title}</h2><p className="text-muted">{picked.source}</p><p className="mt-2 whitespace-pre-wrap leading-6 text-[#d0cfd7]">{picked.snippet.replace(/<\/?b>/g, '')}</p></section>}
    </>}
  </>;
}