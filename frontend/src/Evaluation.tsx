'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type ApiSource, type EvalCase, type EvalRun } from './api';
import { Badge, Button, Empty, Heading, field, panel } from './ui';

const names: Record<string, string> = { bm25: 'Keyword', dense: 'Dense', hybrid: 'Hybrid', rrf: 'Hybrid + RRF', rerank: 'Reranked' };
const pct = (n: number) => n.toFixed(2);

export function Evaluation() {
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [form, setForm] = useState({ question: '', source: '', contains: '' });
  const [busy, setBusy] = useState(false);
  const [faith, setFaith] = useState(false);
  const [error, setError] = useState('');

  const loadCases = () => api<EvalCase[]>('/eval/cases').then(setCases).catch(() => undefined);
  const loadRuns = () => api<EvalRun[]>('/eval/runs').then(setRuns).catch(() => undefined);
  useEffect(() => {
    loadCases(); loadRuns();
    api<ApiSource[]>('/sources').then(s => { setSources(s.map(x => x.name)); setForm(f => ({ ...f, source: s[0]?.name ?? '' })); }).catch(() => undefined);
  }, []);

  function fail(e: unknown) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
  function addCase(e: FormEvent) {
    e.preventDefault(); setError('');
    api('/eval/cases', { method: 'POST', body: JSON.stringify(form) }).then(() => { setForm(f => ({ ...f, question: '', contains: '' })); return loadCases(); }).catch(fail);
  }
  function runEval() {
    setBusy(true); setError('');
    api('/eval/run', { method: 'POST', body: JSON.stringify({ k: 5, faithfulness: faith }) }).then(loadRuns).catch(fail).finally(() => setBusy(false));
  }
  const latestBatch = runs[0]?.batch;
  const latest = runs.filter(r => r.batch === latestBatch);
  const chart = latest.map(r => ({ mode: names[r.mode] ?? r.mode, Recall: r.recall, MRR: r.mrr, NDCG: r.ndcg }));
  const history = [...new Map(runs.map(r => [r.batch, r])).values()];

  return <>
    <Heading title="Evaluation" description="Measure each retrieval strategy on your own test questions." action={<Button primary onClick={runEval} disabled={busy || !cases.length}>{busy ? 'Running…' : 'Run evaluation (K=5)'}</Button>} />
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <section className={`${panel} p-5`}>
        <h2 className="font-semibold">Test questions</h2>
        {sources.length === 0 ? <p className="mt-3 text-muted">Connect or upload a source first.</p> : <form onSubmit={addCase} className="mt-3 grid gap-3">
          <input aria-label="Question" required minLength={3} placeholder="Question, e.g. How do we retry payments?" className={field} value={form.question} onChange={e => setForm({ ...form, question: e.target.value })} />
          <select aria-label="Expected source" className={field} value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}>{sources.map(s => <option key={s}>{s}</option>)}</select>
          <input aria-label="Text the answer must contain" placeholder="Must contain (optional)" className={field} value={form.contains} onChange={e => setForm({ ...form, contains: e.target.value })} />
          <Button type="submit">Add question</Button>
        </form>}
        <ul className="mt-4 divide-y divide-line">{cases.map(c => <li key={c.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1">{c.question}<span className="block truncate text-muted">{c.source}{c.contains && ` · contains “${c.contains}”`}</span></span>
          <button className="text-muted hover:text-[#ff9caa]" onClick={() => api(`/eval/cases/${c.id}`, { method: 'DELETE' }).then(loadCases).catch(fail)}>Delete</button></li>)}</ul>
        {!cases.length && <p className="mt-3 text-muted">Add questions with the document that should answer them.</p>}
      </section>
      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between"><h2 className="font-semibold">Latest results</h2><label className="flex items-center gap-2 text-muted"><input type="checkbox" checked={faith} onChange={e => setFaith(e.target.checked)} />Include faithfulness (uses Gemini)</label></div>
        {!latest.length ? <Empty title="No runs yet">Add test questions, then run an evaluation.</Empty> : <>
          <div className="mt-3 h-64"><ResponsiveContainer><BarChart data={chart}><CartesianGrid stroke="#242429" vertical={false} /><XAxis dataKey="mode" stroke="#8b8b96" /><YAxis domain={[0, 1]} stroke="#8b8b96" /><Tooltip contentStyle={{ background: '#111114', border: '1px solid #242429' }} /><Legend />
            <Bar dataKey="Recall" fill="#8b5cf6" /><Bar dataKey="MRR" fill="#3b82f6" /><Bar dataKey="NDCG" fill="#34d399" /></BarChart></ResponsiveContainer></div>
          <div className="overflow-x-auto"><table className="mt-3 w-full text-left"><thead className="text-muted"><tr><th className="py-2">Strategy</th><th>Recall@{latest[0].k}</th><th>MRR</th><th>NDCG@{latest[0].k}</th><th>Faithfulness</th></tr></thead>
            <tbody>{latest.map(r => <tr key={r.id} className="border-t border-line"><td className="py-2">{names[r.mode] ?? r.mode}</td><td>{pct(r.recall)}</td><td>{pct(r.mrr)}</td><td>{pct(r.ndcg)}</td><td>{r.faithfulness == null ? '–' : pct(r.faithfulness)}</td></tr>)}</tbody></table></div>
          <p className="mt-3 text-muted">Based on {latest[0].cases} test question{latest[0].cases === 1 ? '' : 's'}. Small sets give noisy scores.</p>
        </>}
      </section>
    </div>
    {history.length > 1 && <section className={`${panel} mt-5 p-5`}><h2 className="font-semibold">Experiment history</h2><ul className="mt-3 divide-y divide-line">{history.map(h => {
      const best = runs.filter(r => r.batch === h.batch).reduce((a, b) => (b.mrr > a.mrr ? b : a));
      return <li key={h.batch} className="flex justify-between gap-3 py-2"><span>{new Date(h.created_at).toLocaleString()}</span><span className="text-muted">{h.cases} questions · best MRR {pct(best.mrr)} ({names[best.mode]})</span></li>; })}</ul></section>}
  </>;
}