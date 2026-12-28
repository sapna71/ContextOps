import { api, toEntry, type Hit } from './api';
import { useEffect } from 'react';
import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUp, ChevronRight, Database, FileUp, Filter, ListFilter, Plus, RefreshCw, Search, Sparkles, SquareCode } from 'lucide-react';
import { entries, matchEntries, relative, type Entry, type Source } from './context-data';
import { Badge, Button, Empty, EntryRow, Evidence, Heading, KindIcon, SectionHead, Status, field, panel } from './ui';
type Log = (text: string, mode: string) => void;

export function Sources({ sources, openConnect, openUpload, sync }: { sources: Source[]; openConnect: () => void; openUpload: () => void; sync: (source: Source) => void }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('All sources');
  const [status, setStatus] = useState('All statuses');
  const sourceTypes = ['All sources', 'GitHub repository', 'Documentation', 'Markdown', 'PDF', 'Incident reports'];
  const rows = sources.filter(s => s.name.toLowerCase().includes(search.toLowerCase()) && (type === 'All sources' || type === s.type) && (status === 'All statuses' || status === s.status));
  return <>
    <Heading title="Knowledge Sources" description="Manage the repositories and documents that power your engineering index." action={<><Button onClick={openUpload}><FileUp size={16}/>Upload file</Button><Button primary onClick={openConnect}><Plus size={17}/>Connect source</Button></>}/>
    <div className="mb-5 grid gap-4 sm:grid-cols-3">{[{ label:'Connected sources', value:sources.length, icon:Database },{ label:'Indexed documents', value:sources.reduce((a,s) => a + s.count, 0), icon:SquareCode },{ label:'Needs attention', value:sources.filter(s => s.status === 'Needs attention').length, icon:Filter }].map(({label,value,icon:Icon}) => <div key={label} className={`${panel} flex items-center gap-3 p-4`}><span className="grid size-10 place-items-center rounded-lg bg-[#281f3b] text-brand"><Icon size={18}/></span><div><p className="text-muted">{label}</p><p className="text-xl font-semibold">{value.toLocaleString('en-US')}</p></div></div>)}</div>
    <section className={panel}>
      <SectionHead title="Connected sources" description="Sample index · Source changes reset on reload" action={<Badge>{rows.length} sources</Badge>}/>
      <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
        <label className="relative flex min-w-[170px] flex-1 items-center"><Search size={16} className="pointer-events-none absolute left-3 text-muted"/><input aria-label="Filter by source name" value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter sources..." className={`${field} w-full pl-9`}/></label>
        <select aria-label="Source type" value={type} onChange={e => setType(e.target.value)} className={field}>{sourceTypes.map(t => <option key={t}>{t}</option>)}</select>
        <select aria-label="Sync status" value={status} onChange={e => setStatus(e.target.value)} className={field}>{['All statuses','Healthy','Syncing','Needs attention'].map(s => <option key={s}>{s}</option>)}</select>
      </div>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full text-left"><thead className="border-b border-line bg-[#121215] text-muted"><tr>{['Source','Status','Indexed docs','Last sync','Action'].map(t => <th key={t} scope="col" className="px-5 py-3 font-medium whitespace-nowrap">{t}</th>)}</tr></thead><tbody>{rows.map(s => <tr key={s.id} className="border-b border-line last:border-0 hover:bg-white/[.025]"><th scope="row" className="px-5 py-3 font-normal"><div className="flex items-center gap-3"><KindIcon kind={s.type}/><div><p className="font-medium">{s.name}</p><p className="text-muted">{s.type}</p></div></div></th><td className="px-5 py-3"><Status value={s.status}/></td><td className="px-5 py-3 font-mono">{s.count.toLocaleString('en-US')}</td><td className="px-5 py-3 whitespace-nowrap text-muted">{relative(s.updated)}</td><td className="px-5 py-3"><Button className="whitespace-nowrap" disabled={s.status === 'Syncing' && s.updated === 0} onClick={() => sync(s)} aria-label={`Sync ${s.name}`}><RefreshCw size={15} className={s.status === 'Syncing' && s.updated === 0 ? 'animate-spin' : ''}/>{s.status === 'Needs attention' ? 'Retry sync' : s.status === 'Syncing' && s.updated === 0 ? 'Syncing' : 'Sync'}</Button></td></tr>)}</tbody></table></div> : <Empty title="No matching sources">Try a different source name, type, or status.</Empty>}
    </section>
  </>;
}

export function Explorer({ initial, log }: {initial: string; log: Log}) {
  const [text, setText] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [type, setType] = useState('All results');
  const [selected, setSelected] = useState<Entry>();
  const [mode, setMode] = useState('rrf');
  const [found, setFound] = useState<Entry[]>([]);
  useEffect(() => {
    let live = true;
    api<Hit[]>(query.length >= 2 ? `/search?q=${encodeURIComponent(query)}&mode=${mode}` : '/chunks?limit=50').then(h => live && setFound(h.map(toEntry))).catch(() => live && setFound([]));
    return () => { live = false; };
  }, [query, mode]);
  const rows = found.filter(e => type === 'All results' || (type === 'Code & APIs' ? ['Code','API'].includes(e.type) : !['Code','API'].includes(e.type)));
  const current = selected && rows.includes(selected) ? selected : rows[0];
  return <>
    <Heading title="Knowledge Explorer" description="Search across code, technical documentation, architecture decisions, and incident reports."/>
    <form className={`${panel} mb-5 flex gap-2 p-3`} onSubmit={e => { e.preventDefault(); setQuery(text.trim()); setSelected(undefined); if (text.trim()) log(text.trim(), 'Knowledge Explorer'); }}>
      <label className="relative flex flex-1 items-center"><Search size={17} className="pointer-events-none absolute left-3 text-muted"/><input aria-label="Search engineering knowledge" value={text} onChange={e => setText(e.target.value)} placeholder="Search code and docs..." className={`${field} w-full pl-9`}/></label><select aria-label="Retrieval mode" className={field} value={mode} onChange={e => setMode(e.target.value)}>{[['rerank','Hybrid + reranking'],['rrf','Hybrid + RRF'],['hybrid','Hybrid'],['dense','Dense'],['bm25','Keyword']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><Button primary type="submit">Search</Button>
    </form>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={panel}><SectionHead title={`${rows.length} search results`} description={query ? `Showing matches for “${query}”` : 'Search the documents you have uploaded'} action={<select className={field} aria-label="Result type" value={type} onChange={e => setType(e.target.value)}>{['All results','Code & APIs','Documents'].map(t => <option key={t}>{t}</option>)}</select>}/>
      <div className="border-t border-line">{rows.length ? rows.map(entry => <EntryRow key={entry.title} entry={entry} onClick={() => setSelected(entry)} selected={entry === current}/>) : <Empty title="No matching results">Upload a document in Sources, then search for its content.</Empty>}</div></section>
      <aside className={panel}><SectionHead title="Detail inspector" description="Preview the indexed chunk and score"/><Evidence entry={current}/></aside>
    </div>
  </>;
}

const suggestions = ['How does payment retry logic work?', 'What caused the checkout latency spike?', 'How do session refresh tokens rotate?'];
type Turn = {question: string; evidence: Entry[]};
export function Ask({ initial, log, strategy, model }: {initial: string; log: Log; strategy: string; model: string}) {
  const startingQuestion = initial || suggestions[0];
  const [turns, setTurns] = useState<Turn[]>([{question:startingQuestion, evidence: matchEntries(startingQuestion).slice(0, 3)}]);
  const [text, setText] = useState('');
  const [selection, setSelection] = useState(0);
  const [activeTurn, setActiveTurn] = useState(0);
  const [tab, setTab] = useState<'Chunks'|'Retrieval trace'>('Chunks');
  const [busy, setBusy] = useState(false);
  const evidence = turns[activeTurn]?.evidence ?? [];
  function ask(question: string) {
    if (!question.trim() || busy) return;
    const q = question.trim(); setBusy(true); setText('');
    window.setTimeout(() => {
      setTurns(old => [...old, {question:q, evidence:matchEntries(q).slice(0,3)}]); setActiveTurn(turns.length); setSelection(0); setBusy(false); log(q,'Ask ContextOps');
    }, 380);
  }
  return <>
    <Heading title="Ask ContextOps" description="Explore sample answers grounded in code and engineering documents." action={<Button onClick={() => {setTurns([]); setActiveTurn(0); setSelection(0); setText('');}} disabled={busy}><Plus size={16}/>New conversation</Button>}/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={`${panel} flex min-h-[520px] min-w-0 flex-col`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3"><div className="flex items-center gap-2 font-medium"><Sparkles className="text-brand" size={17}/>{model}</div><Badge tone="violet">Simulated answers</Badge></div>
        <div className="max-h-[470px] flex-1 space-y-5 overflow-auto p-5">{!turns.length && !busy ? <Empty title="Start an engineering investigation">Ask a question or choose a suggestion below.</Empty> : turns.map((turn,i) => <article key={`${i}-${turn.question}`} className="space-y-3">
          <p className="ml-auto w-fit max-w-[90%] rounded-lg border border-[#40305c] bg-[#251d36] px-4 py-3 font-medium">{turn.question}</p>
          <div className="rounded-lg border border-line bg-[#111114] p-4"><p className="mb-2 flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-brand"/> Sample answer</p>{turn.evidence.length ? <><p className="leading-6 text-[#d0cfd7]">The sample index contains these relevant findings:</p><ol className="mt-2 space-y-2">{turn.evidence.map((e,j) => <li key={e.title} className="flex items-start gap-2 leading-6 text-[#d0cfd7]"><button aria-label={`Inspect citation ${j+1}: ${e.title}`} onClick={() => {setActiveTurn(i);setSelection(j);setTab('Chunks');}} className="grid size-11 shrink-0 place-items-center rounded-md border border-[#3e3058] bg-[#261d38] font-mono text-brand hover:bg-[#32264a]">{j+1}</button><span><strong className="font-medium text-ink">{e.title}.</strong> {e.snippet}</span></li>)}</ol></> : <p className="text-muted">No matching evidence was found in the sample index. Try a term like “payment,” “checkout,” or “session refresh.”</p>}</div>
        </article>)}{busy && <p role="status" className="text-brand">Looking up sample evidence…</p>}</div>
        <div className="space-y-3 border-t border-line p-4"><div className="flex flex-wrap gap-2">{suggestions.map(s => <button key={s} disabled={busy} onClick={() => ask(s)} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-2.5 text-left text-muted hover:bg-white/5 hover:text-ink"><ArrowRight size={14} className="shrink-0 text-brand"/>{s}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e: FormEvent) => {e.preventDefault();ask(text);}}><input aria-label="Ask an engineering question" placeholder="Ask a question about your workspace..." value={text} onChange={e => setText(e.target.value)} className={`${field} flex-1`}/><Button primary type="submit" aria-label="Send message" disabled={!text.trim() || busy}><ArrowUp size={17}/></Button></form>
        </div>
      </section>
      <aside className={`${panel} min-w-0`}>
        <SectionHead title="Evidence inspector" description="Retrieved chunks and ranking signals" action={<ListFilter size={17} className="mt-1 text-muted"/>}/>
        <div className="flex gap-2 border-b border-line px-5">{(['Chunks','Retrieval trace'] as const).map(k => <button key={k} aria-pressed={k === tab} onClick={() => setTab(k)} className={`min-h-11 rounded-t border-b-2 px-2 font-medium ${tab === k ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}>{k}</button>)}</div>
        {tab === 'Chunks' ? <div className="pt-3">{evidence.length > 0 && <div className="mx-5 mb-4 divide-y divide-line rounded-lg border border-line">{evidence.map((e,i) => <button key={e.title} aria-pressed={selection === i} onClick={() => setSelection(i)} className={`flex min-h-11 w-full items-center gap-2 px-3 text-left hover:bg-white/5 ${selection === i ? 'text-brand' : 'text-muted'}`}><span className="font-mono">{i+1}.</span><span className="flex-1">{e.title}</span><ChevronRight size={15} className="shrink-0"/></button>)}</div>}<Evidence entry={evidence[selection]}/></div> : <div className="space-y-3 p-5"><Badge tone="violet">{strategy}</Badge><p className="text-muted">Illustrative stage scores for the selected chunk, not live model outputs.</p>{evidence[selection] ? ['BM25','Dense','RRF','Reranking'].map((stage,i) => <div className="flex items-center justify-between rounded-lg border border-line bg-base p-3" key={stage}><span>{stage}</span><span className="font-mono text-brand">{(evidence[selection].score * [8.2,.95,.033,1][i]).toFixed(i === 2 ? 3 : 2)}</span></div>) : <Empty title="No ranking signals">Select or ask a question that has sample evidence.</Empty>}</div>}
      </aside>
    </div>
  </>;
}