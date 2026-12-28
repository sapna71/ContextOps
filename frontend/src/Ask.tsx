'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { api, type AskResult } from './api';
import { Badge, Button, Empty, Heading, field, panel } from './ui';

const suggestions = ['How do we prevent duplicate charges?', 'What is our retry policy?', 'Summarise the incident runbook'];
const modes: [string, string][] = [['', 'Workspace default'], ['rerank', 'Hybrid + reranking'], ['rrf', 'Hybrid + RRF'], ['hybrid', 'Hybrid'], ['dense', 'Dense'], ['bm25', 'Keyword']];

function Answer({ text, pick }: { text: string; pick: (n: number) => void }) {
  return <p className="whitespace-pre-wrap leading-6 text-[#d0cfd7]">{text.split(/(\[\d+\])/g).map((part, i) => {
    const m = /^\[(\d+)\]$/.exec(part);
    return m ? <button key={i} onClick={() => pick(Number(m[1]))} className="mx-0.5 rounded border border-[#40305c] px-1.5 text-brand hover:bg-white/5">{m[1]}</button> : part;
  })}</p>;
}

export function Ask({ initial, log, model }: { initial: string; log: (text: string, mode: string) => void; model: string }) {
  const [turns, setTurns] = useState<AskResult[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cite, setCite] = useState(1);
  const [text, setText] = useState('');
  const [mode, setMode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<AskResult[]>('/ask/history').then(h => setTurns([...h].reverse())).catch(() => undefined).finally(() => { if (initial) ask(initial); });
  }, []);

  function ask(question: string) {
    const q = question.trim();
    if (q.length < 3 || busy) return;
    setBusy(true); setError(''); setText('');
    api<AskResult>('/ask', { method: 'POST', body: JSON.stringify({ question: q, mode: mode || undefined }) })
      .then(r => { setTurns(old => [...old, r]); setActiveId(r.id); setCite(1); log(q, 'Ask ContextOps'); })
      .catch(e => setError(e instanceof Error ? e.message : 'Something went wrong.'))
      .finally(() => setBusy(false));
  }
  const current = turns.find(t => t.id === activeId) ?? turns[turns.length - 1];
  const chosen = current?.citations.find(c => c.n === cite) ?? current?.citations[0];

  return <>
    <Heading title="Ask ContextOps" description="Answers are generated from your uploaded sources, with citations." action={<Button onClick={() => { setTurns([]); setActiveId(null); }} disabled={busy}>New conversation</Button>} />
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={`${panel} flex min-h-[520px] min-w-0 flex-col`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3"><span className="flex items-center gap-2 font-medium"><Sparkles className="text-brand" size={17} />{model}</span><Badge tone="green">Live answers</Badge></div>
        <div className="max-h-[470px] flex-1 space-y-5 overflow-auto p-5" aria-live="polite">
          {!turns.length && !busy && <Empty title="Start an engineering investigation">Upload documents in Sources, then ask a question.</Empty>}
          {turns.map(t => <article key={t.id} className="space-y-3">
            <p className="ml-auto w-fit max-w-[90%] rounded-lg border border-[#40305c] bg-[#251d36] px-4 py-3 font-medium">{t.question}</p>
            <div className="rounded-lg border border-line bg-[#111114] p-4"><Answer text={t.answer} pick={n => { setActiveId(t.id); setCite(n); }} /></div>
          </article>)}
          {busy && <p role="status" className="text-brand">Retrieving evidence and writing an answer…</p>}
          {error && <p role="alert" className="text-[#ff9caa]">{error}</p>}
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <div className="flex flex-wrap gap-2">{suggestions.map(s => <button key={s} disabled={busy} onClick={() => ask(s)} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-2.5 text-muted hover:bg-white/5 hover:text-ink"><ArrowRight size={14} />{s}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); ask(text); }}>
            <input aria-label="Ask an engineering question" placeholder="Ask a question about your workspace..." value={text} onChange={e => setText(e.target.value)} className={`${field} flex-1`} />
            <select aria-label="Retrieval mode" className={field} value={mode} onChange={e => setMode(e.target.value)}>{modes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <Button primary type="submit" disabled={busy}>Ask</Button>
          </form>
        </div>
      </section>
      <aside className={`${panel} min-w-0 p-5`}>
        <h2 className="font-semibold">Evidence inspector</h2>
        {!chosen ? <p className="mt-3 text-muted">Citations for the selected answer appear here.</p> : <>
          <div className="mt-3 divide-y divide-line rounded-lg border border-line">{current.citations.map(c => <button key={c.n} aria-pressed={c.n === chosen.n} onClick={() => setCite(c.n)} className={`flex min-h-11 w-full items-center gap-2 px-3 text-left ${c.n === chosen.n ? 'bg-white/5 text-brand' : 'text-muted hover:text-ink'}`}><span>[{c.n}]</span><span className="truncate">{c.title}</span></button>)}</div>
          <p className="mt-4 font-medium">{chosen.title}</p><p className="text-muted">{chosen.source}</p>
          <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap leading-6 text-[#d0cfd7]">{chosen.text}</p>
          <p className="mt-3 text-muted">Score {chosen.score.toFixed(3)} · Keyword rank {chosen.bm25_rank ?? '–'} · Dense rank {chosen.dense_rank ?? '–'}</p>
        </>}
      </aside>
    </div>
  </>;
}