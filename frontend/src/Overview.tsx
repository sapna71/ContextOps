'use client';
import { useEffect, useState } from 'react';
import { Database, FileStack, MessageSquare, Plus, Target } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type JobRow, type OverviewData } from './api';
import type { Query, Source } from './context-data';
import { Badge, Button, Empty, Heading, SectionHead, field, panel } from './ui';

type Props = { sources: Source[]; queries: Query[]; go: (route: string, query?: string) => void; connect: () => void };
const jobTone = { Succeeded: 'green', Failed: 'red', Running: 'blue' } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' });

export default function Overview({ sources, go, connect }: Props) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<OverviewData | null>(null);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [error, setError] = useState('');
  const signature = sources.map(s => `${s.id}:${s.status}:${s.count}`).join('|');

  useEffect(() => {
    api<OverviewData>(`/overview?days=${days}`).then(d => { setData(d); setError(''); }).catch(e => setError(e instanceof Error ? e.message : 'Could not load the overview.'));
    api<JobRow[]>('/sources/jobs').then(setJobs).catch(() => undefined);
  }, [days, signature]);

  const metrics = data ? [
    { label: 'Connected sources', value: String(data.sources), icon: Database },
    { label: 'Indexed chunks', value: data.chunks.toLocaleString('en-US'), icon: FileStack },
    { label: `Questions (${days} days)`, value: String(data.queries), icon: MessageSquare },
    { label: 'Best MRR (reranked)', value: data.best_mrr == null ? '–' : data.best_mrr.toFixed(2), icon: Target },
  ] : [];
  const pct = (n: number) => `${data && data.sources ? (n / data.sources) * 100 : 0}%`;

  return <>
    <Heading eyebrow="WORKSPACE INTELLIGENCE" title="Workspace Overview" description="Your indexed knowledge, ingestion health and question activity." action={<>
      <select aria-label="Activity range" className={field} value={days} onChange={e => setDays(Number(e.target.value))}>{[7, 30, 90].map(d => <option key={d} value={d}>Last {d} days</option>)}</select>
      <Button primary onClick={connect}><Plus size={17} />Connect source</Button></>} />
    {error && <p role="alert" className="mb-4 text-[#ff9caa]">{error}</p>}
    {!data && !error && <p role="status" className="text-muted">Loading…</p>}
    {data && data.sources === 0 && <Empty title="Nothing indexed yet">Connect a repository or upload a document to see activity here.</Empty>}
    {data && data.sources > 0 && <>
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, icon: Icon }) =>
        <article key={label} className={`${panel} p-4`}><div className="flex items-center gap-2.5 text-muted"><Icon size={17} />{label}</div><p className="mt-3 text-[29px] leading-none font-semibold tabular-nums">{value}</p></article>)}</div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]">
        <section className={`${panel} min-w-0`}>
          <SectionHead title="Question activity" description="Questions asked in Ask ContextOps per day" />
          <div className="h-[240px] px-3 pt-1" role="img" aria-label={`Questions per day over the last ${days} days`}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}><AreaChart data={data.activity.map(a => ({ date: day(a.date), Questions: a.queries }))} margin={{ top: 10, right: 10, left: -9, bottom: 0 }}>
              <defs><linearGradient id="qFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#9765ff" stopOpacity={.39} /><stop offset="100%" stopColor="#9765ff" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="#2b2b34" strokeDasharray="4 4" />
              <XAxis dataKey="date" tick={{ fill: '#a1a1aa', fontSize: 12 }} interval="preserveStartEnd" minTickGap={26} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#1b1b22', border: '1px solid #353542', borderRadius: 8, color: '#fafafa' }} />
              <Area isAnimationActive={false} type="monotone" dataKey="Questions" stroke="#a879ff" strokeWidth={2.5} fill="url(#qFill)" />
            </AreaChart></ResponsiveContainer>
          </div>
        </section>
        <section className={`${panel} min-w-0`}>
          <SectionHead title="Ingestion health" description="Status across connected sources" action={<Badge dot tone={data.attention ? 'amber' : 'green'}>{data.attention ? 'Needs attention' : 'All healthy'}</Badge>} />
          <div className="px-5 pt-2 pb-4">
            <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-[#24242b]" aria-hidden="true">
              <span style={{ width: pct(data.healthy), background: '#4ace96' }} /><span style={{ width: pct(data.syncing), background: '#6f9ff6' }} /><span style={{ width: pct(data.attention), background: '#e4ae62' }} /></div>
            <ul className="mt-4 grid gap-2.5">{[[data.healthy, 'Healthy'], [data.syncing, 'Syncing'], [data.attention, 'Needs attention']].map(([n, label]) => <li key={label} className="flex justify-between"><span className="text-muted">{label}</span><span className="tabular-nums">{n}</span></li>)}</ul>
          </div>
        </section>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className={`${panel} min-w-0`}>
          <SectionHead title="Recent questions" description="Latest questions asked in your workspace" />
          <div className="border-t border-line">{data.recent_queries.length === 0 && <p className="px-5 py-4 text-muted">No questions yet.</p>}
            {data.recent_queries.map(q => <button key={q.created_at + q.question} onClick={() => go('ask')} className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-line px-5 py-3 text-left last:border-0 hover:bg-white/5"><span className="truncate">{q.question}</span><span className="shrink-0 text-muted">{new Date(q.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span></button>)}</div>
        </section>
        <section className={`${panel} min-w-0`}>
          <SectionHead title="Recent ingestion jobs" description="Latest repository indexing runs" />
          <div className="border-t border-line">{jobs.length === 0 && <p className="px-5 py-4 text-muted">No sync jobs yet. Uploaded files are indexed instantly.</p>}
            {jobs.slice(0, 5).map(j => <div key={j.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{j.source}</span><span className="block truncate text-muted">{j.message || 'Running…'}</span></span><Badge tone={jobTone[j.status as keyof typeof jobTone] ?? 'neutral'}>{j.status}</Badge></div>)}</div>
        </section>
      </div>
    </>}
  </>;
}