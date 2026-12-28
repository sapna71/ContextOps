'use client';
import { useState, type FormEvent } from 'react';
import { api, type Investigation } from './api';
import { Badge, Button, Empty, Heading, field, panel } from './ui';

const tone = { 'SEV-1': 'red', 'SEV-2': 'amber', 'SEV-3': 'blue' } as const;

export function Incidents({ log, initial }: { log: (text: string, mode: string) => void; initial: string }) {
  const [description, setDescription] = useState(initial);
  const [severity, setSeverity] = useState<keyof typeof tone>('SEV-2');
  const [result, setResult] = useState<Investigation | null>(null);
  const [cite, setCite] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function run(e: FormEvent) {
    e.preventDefault();
    if (busy || description.trim().length < 10) return;
    setBusy(true); setError('');
    api<Investigation>('/incidents/investigate', { method: 'POST', body: JSON.stringify({ description: description.trim(), severity }) })
      .then(r => { setResult(r); setCite(1); log(description.trim(), 'Incident Investigator'); })
      .catch(err => setError(err instanceof Error ? err.message : 'Investigation failed.'))
      .finally(() => setBusy(false));
  }
  const chip = (n: number) => <button key={n} onClick={() => setCite(n)} className="mx-0.5 rounded border border-[#40305c] px-1.5 text-brand hover:bg-white/5">{n}</button>;
  const evidence = result?.evidence.find(c => c.n === cite);

  return <>
    <Heading title="Incident Investigator" description="Describe an incident. ContextOps searches your runbooks, postmortems and code for evidence." />
    <form onSubmit={run} className={`${panel} mb-5 grid gap-3 p-5 md:grid-cols-[1fr_auto]`}>
      <label className="grid gap-2 font-medium md:col-span-2">What happened?<textarea className={`${field} py-2`} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Customers were charged twice after the retry limit change" /></label>
      <select aria-label="Severity" className={field} value={severity} onChange={e => setSeverity(e.target.value as keyof typeof tone)}>{Object.keys(tone).map(s => <option key={s}>{s}</option>)}</select>
      <Button primary type="submit" disabled={busy || description.trim().length < 10}>{busy ? 'Investigating…' : 'Investigate'}</Button>
    </form>
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    {!result && !busy && !error && <Empty title="No investigation yet">Findings are generated only from the evidence found in your sources.</Empty>}
    {result && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 space-y-4 p-5`}>
        <div className="flex items-center gap-3"><h2 className="font-semibold">Findings</h2><Badge tone={tone[result.severity as keyof typeof tone] ?? 'neutral'}>{result.severity}</Badge></div>
        <p className="leading-6 text-[#d0cfd7]">{result.summary}</p>
        <div><h3 className="font-medium">Likely cause</h3><p className="text-[#d0cfd7]">{result.likely_cause || 'Unknown'}</p></div>
        {result.timeline.length > 0 && <div><h3 className="font-medium">Timeline</h3><ol className="mt-2 space-y-2 border-l border-line pl-4">{result.timeline.map((t, i) => <li key={i}><span className="text-muted">{t.when}</span> {t.event} {t.citation && chip(t.citation)}</li>)}</ol></div>}
        {result.findings.length > 0 && <div><h3 className="font-medium">Evidence-backed findings</h3><ul className="mt-2 space-y-2">{result.findings.map((f, i) => <li key={i}>{f.text} {f.citations.map(chip)}</li>)}</ul></div>}
        {result.actions.length > 0 && <div><h3 className="font-medium">Recommended actions</h3><ul className="mt-2 list-disc space-y-1 pl-5">{result.actions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
      </section>
      <aside className={`${panel} min-w-0 p-5`}>
        <h2 className="font-semibold">Evidence</h2>
        {!result.evidence.length ? <p className="mt-3 text-muted">No evidence found.</p> : <>
          <div className="mt-3 divide-y divide-line rounded-lg border border-line">{result.evidence.map(c => <button key={c.n} aria-pressed={c.n === cite} onClick={() => setCite(c.n)} className={`flex min-h-11 w-full items-center gap-2 px-3 text-left ${c.n === cite ? 'bg-white/5 text-brand' : 'text-muted hover:text-ink'}`}><span>[{c.n}]</span><span className="truncate">{c.title}</span></button>)}</div>
          {evidence && <><p className="mt-4 text-muted">{evidence.source}</p><p className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap leading-6 text-[#d0cfd7]">{evidence.text}</p></>}
        </>}
      </aside>
    </div>}
  </>;
}