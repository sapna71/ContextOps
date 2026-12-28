import { useMemo, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Beaker, Braces, Clock3, GitBranch, GitPullRequest, Network, Play, Plus, Search, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Background, Controls, MarkerType, ReactFlow, Position, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { entries, matchEntries, strategies, type Entry, type Source } from './context-data';
import { Badge, Button, Empty, EntryRow, Evidence, Heading, Modal, SectionHead, Status, field, panel } from './ui';
type Log = (text: string, mode: string) => void;

type GraphItem = { id: string; title: string; type: string; detail: string };
type Connection = { from: string; to: string; label: string; inferred?: boolean };
const graphItems: GraphItem[] = [
  {id:'svc', title:'Payments service', type:'Service', detail:'Processes checkout payments and delegates retries to the policy layer.'},
  {id:'fn', title:'PaymentRetryPolicy', type:'Function', detail:entries[0].snippet},
  {id:'doc', title:'ADR-014: Idempotency', type:'Document', detail:entries[1].snippet},
  {id:'api', title:'POST /v1/payments', type:'API', detail:entries[5].snippet},
  {id:'file', title:'retry.test.ts', type:'File', detail:entries[4].snippet},
  {id:'class', title:'GatewayClient', type:'Class', detail:'Adapter for upstream gateway requests, deadlines, and transient error handling.'},
];
const connections: Connection[] = [
  {from:'api',to:'svc',label:'calls'}, {from:'svc',to:'fn',label:'depends on'}, {from:'file',to:'fn',label:'imports'}, {from:'doc',to:'fn',label:'documents'}, {from:'fn',to:'class',label:'calls'},
];
const positions = [{x:230,y:30},{x:230,y:155},{x:10,y:155},{x:10,y:30},{x:450,y:30},{x:450,y:155}];
function GraphCanvas({ items, edges, onPick }: {items: GraphItem[]; edges: Connection[]; onPick: (item: GraphItem) => void}) {
  const { nodes, links } = useMemo(() => {
    const nodes: Node[] = items.map((item,i) => ({id:item.id, position:positions[i] ?? {x:230,y:280}, sourcePosition:Position.Right, targetPosition:Position.Left, data:{label:<span className="grid gap-0.5 text-left"><span className="text-xs text-brand">{item.type}</span><span className="text-sm font-medium break-words">{item.title}</span></span>}, style:{background:'#201a2b',color:'#fafafa',border:'1px solid #59447a',borderRadius:8,width:172}, ariaLabel:`${item.type}: ${item.title}`}));
    const ids = new Set(items.map(i => i.id));
    const links: Edge[] = edges.filter(e => ids.has(e.from) && ids.has(e.to)).map((e,i) => ({id:`edge-${i}`,source:e.from,target:e.to,label:e.label,labelStyle:{fill:'#e4ddf3',fontSize:12},labelBgStyle:{fill:'#17141f'},labelBgPadding:[4,3],style:{stroke:e.inferred ? '#e5b568' : '#a78bfa',strokeWidth:1.6,strokeDasharray:e.inferred ? '5 4' : undefined}, markerEnd:{type:MarkerType.ArrowClosed,color:e.inferred ? '#e5b568' : '#a78bfa'}}));
    return {nodes,links};
  }, [items, edges]);
  return <div className="h-[330px] bg-[#101013]"><ReactFlow nodes={nodes} edges={links} className="dark" fitView fitViewOptions={{padding:.18}} nodesDraggable={false} nodesConnectable={false} onNodeClick={(_,n) => { const item = items.find(i => i.id === n.id); if (item) onPick(item); }} onSelectionChange={({nodes: selectedNodes}) => {const item = items.find(i => i.id === selectedNodes[0]?.id); if (item) onPick(item);}}><Background color="#34313d" gap={21} size={1.25}/><Controls showInteractive={false}/></ReactFlow></div>;
}

export function GraphPage() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All types');
  const [selected, setSelected] = useState<GraphItem>();
  const rows = graphItems.filter(i => (type === 'All types' || i.type === type) && `${i.title} ${i.detail}`.toLowerCase().includes(query.toLowerCase()));
  const current = rows.find(i => i.id === selected?.id) ?? rows[0];
  return <><Heading title="Knowledge Graph" description="Trace relationships between services, code symbols, API endpoints, and documents." action={<Badge tone="violet">Sample graph</Badge>}/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${panel} overflow-hidden`}><SectionHead title="Engineering relationships" description={`${rows.length} visible nodes · Select a node to inspect it`}/><div className="flex flex-wrap gap-2 border-b border-line px-5 pb-4"><input aria-label="Find a node" placeholder="Find a node..." className={`${field} flex-1`} value={query} onChange={e => setQuery(e.target.value)}/><select className={field} aria-label="Node type" value={type} onChange={e => setType(e.target.value)}>{['All types',...graphItems.map(i => i.type)].map(t => <option key={t}>{t}</option>)}</select></div>{rows.length ? <GraphCanvas key={`${type}-${query}`} items={rows} edges={connections} onPick={setSelected}/> : <Empty title="No nodes found">Try a different query or node type.</Empty>}</section>
      <aside className={panel}><SectionHead title="Node inspector" description="Type, context, and relationships"/>{current ? <div className="space-y-3 px-5 pb-5"><Badge tone="violet">{current.type}</Badge><h3 className="text-base font-semibold">{current.title}</h3><p className="text-muted">{current.detail}</p>{connections.filter(e => [e.from,e.to].includes(current.id)).map(e => <button key={`${e.from}-${e.to}`} onClick={() => {setQuery('');setType('All types');setSelected(graphItems.find(i => i.id === (current.id === e.from ? e.to:e.from)));}} className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-line px-3 text-left hover:bg-white/5"><ArrowRight size={15} className="shrink-0 text-brand"/>{e.label} · {graphItems.find(i => i.id === (current.id === e.from ? e.to:e.from))?.title}</button>)}</div> : <Empty title="No node selected">Clear filters to view nodes.</Empty>}</aside>
    </div>
  </>;
}

const impactCases: Record<string, {file: string; dependent: string; risk: string; evidence: Entry[]}> = {
  'acme/payments-api': {file:'src/payments/retry.ts', dependent:'Payments service', risk:'Checkout latency under sustained timeouts', evidence:[entries[0],entries[4],entries[1],entries[5]]},
  'acme/api-gateway': {file:'routes/payments.ts', dependent:'Checkout API client', risk:'Delayed payment status in checkout UI', evidence:[entries[5],entries[2],entries[3]]},
  'acme/auth-service': {file:'docs/session-refresh.md', dependent:'Session refresh lifecycle', risk:'Client session recovery behavior', evidence:[entries[6]]},
};
export function Impact({ sources, log }: {sources: Source[]; log: Log}) {
  const repos = sources.filter(s => s.type === 'GitHub repository');
  const [repo, setRepo] = useState('acme/payments-api');
  const [branch, setBranch] = useState('main');
  const [file, setFile] = useState(impactCases['acme/payments-api'].file);
  const [result, setResult] = useState({repo,branch,file});
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Entry>();
  const resultCase = impactCases[result.repo];
  const hasEvidence = resultCase && result.file === resultCase.file;
  const items = useMemo<GraphItem[]>(() => hasEvidence ? [
    {id:'root',title:result.file.split('/').at(-1) ?? result.file,type:'Changed file',detail:result.file}, {id:'direct',title:resultCase.dependent,type:'Direct dependency',detail:resultCase.evidence[0].snippet},
    {id:'risk',title:resultCase.risk,type:'Inferred risk',detail:'Potential downstream behavior; validate before release.'},
  ] : [], [hasEvidence,result.file,resultCase]);
  const edges: Connection[] = [{from:'root',to:'direct',label:'verified'}, {from:'direct',to:'risk',label:'inferred',inferred:true}];
  const files = impactCases[repo] ? [impactCases[repo].file, 'README.md'] : ['README.md'];
  function analyze(e: FormEvent) {
    e.preventDefault(); setBusy(true); setSelected(undefined); const config = {repo,branch,file};
    window.setTimeout(() => {setResult(config);setBusy(false);log(`Analyze ${config.file} on ${config.branch}`,'Change Impact');}, 450);
  }
  return <><Heading title="Change Impact" description="See what a change could affect, and separate indexed dependencies from inferred risks." action={<Badge tone="violet">Sample analysis</Badge>}/>
    <form onSubmit={analyze} className={`${panel} mb-5 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_.65fr_1.15fr_auto] xl:items-end`}>
      <label className="grid gap-2 font-medium">Repository<select className={field} value={repo} onChange={e => {setRepo(e.target.value);setFile(impactCases[e.target.value]?.file ?? 'README.md');}}>{repos.map(s => <option key={s.id}>{s.name}</option>)}</select></label>
      <label className="grid gap-2 font-medium">Branch<select className={field} value={branch} onChange={e => setBranch(e.target.value)}><option>main</option><option>release/staging</option><option>feature/retry-v2</option></select></label>
      <label className="grid gap-2 font-medium">Changed file<select className={field} value={file} onChange={e => setFile(e.target.value)}>{files.map(f => <option key={f}>{f}</option>)}</select></label>
      <Button primary type="submit" disabled={busy}><GitPullRequest size={16}/>{busy ? 'Analyzing…' : 'Analyze change'}</Button>
    </form>
    {busy ? <div className={`${panel} p-8 text-center text-muted`} role="status">Checking the sample dependency index…</div> : !hasEvidence ? <div className={panel}><Empty title="No sample dependency evidence">This file is not in the fixture index. Try <strong>acme/payments-api → src/payments/retry.ts</strong>.</Empty></div> : <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <div className="grid gap-5"><section className={`${panel} overflow-hidden`}><SectionHead title="Dependency graph" description={`${result.repo} · ${result.branch}`} action={<Badge tone="violet"><GitBranch size={13}/> {result.branch}</Badge>}/><div className="border-t border-line"><GraphCanvas key={`${result.repo}-${result.file}`} items={items} edges={edges} onPick={item => setSelected(item.id === 'risk' ? resultCase.evidence.at(-1) : resultCase.evidence[0])}/></div></section>
      <section className={panel}><SectionHead title="Impact breakdown" description="Verified relationships are present in the sample index; risks are hypotheses."/><div className="divide-y divide-line border-t border-line">{[
        {kind:'Direct dependency',title:resultCase.dependent,status:'Verified'},{kind:'Related APIs, tests, and docs',title:resultCase.evidence.slice(1).map(e=>e.title).join(' · ') || resultCase.evidence[0].title,status:'Verified'},{kind:'Indirect risk',title:resultCase.risk,status:'Inferred'},
      ].map(i => <div className="flex items-start justify-between gap-3 px-5 py-3" key={i.kind}><div><p className="font-medium">{i.title}</p><p className="mt-1 text-muted">{i.kind}</p></div><Status value={i.status}/></div>)}</div></section></div>
      <aside className={panel}><SectionHead title="Evidence" description="Inspect supporting code and documentation"/><Evidence entry={selected ?? resultCase.evidence[0]}/><div className="border-t border-line">{resultCase.evidence.map(e => <button className="flex min-h-11 w-full items-center gap-2 border-b border-line px-5 py-2 text-left last:border-0 hover:bg-white/5" key={e.title} onClick={() => setSelected(e)}><Braces size={14} className="shrink-0 text-brand"/>{e.title}</button>)}</div></aside>
    </div>}
  </>;
}

const incidentData = [
  {id:'INC-042', title:'Checkout latency spike', severity:'SEV-2', service:'Payments', finding:'A slow upstream gateway increased retries. The absence of jitter synchronized retry attempts, driving a second wave of traffic.', events:[['09:14 UTC','Checkout p95 exceeded 2.4 seconds.'],['09:20 UTC','On-call correlated retry spikes with gateway timeouts.'],['09:32 UTC','Retry jitter restored; error rates returned to baseline.']], refs:[entries[3],entries[0],entries[1],entries[2]]},
  {id:'INC-031', title:'Session refresh failures', severity:'SEV-3', service:'Identity', finding:'A sample configuration change caused a subset of clients to reuse invalidated refresh tokens. Rolling back the configuration restored normal refresh behavior.', events:[['14:05 UTC','Refresh rejection rate rose after a rollout.'],['14:22 UTC','Identity team confirmed token reuse in affected clients.'],['14:34 UTC','Rollback completed and the rejection rate stabilized.']], refs:[entries[6]]},
];
export function Incidents({ log, initial }: {log: Log; initial: string}) {
  const [id, setId] = useState(incidentData.find(i => initial.toLowerCase().includes(i.title.toLowerCase()))?.id ?? incidentData[0].id);
  const [filter, setFilter] = useState('All severities');
  const [evidence, setEvidence] = useState<Entry>();
  const list = incidentData.filter(i => filter === 'All severities' || i.severity === filter);
  const current = list.find(i => i.id === id) ?? list[0];
  return <><Heading title="Incident Investigator" description="Follow timelines and inspect the evidence behind sample engineering incidents." action={<Badge tone="violet">Sample reports</Badge>}/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,.8fr)_minmax(0,1.65fr)]">
      <section className={panel}><SectionHead title="Incident reports"/><div className="px-5 pb-4"><select aria-label="Severity" className={`${field} w-full`} value={filter} onChange={e => {setFilter(e.target.value);setEvidence(undefined);}}>{['All severities','SEV-2','SEV-3'].map(s => <option key={s}>{s}</option>)}</select></div>{list.map(i => <button key={i.id} aria-pressed={i.id === current.id} onClick={() => {setId(i.id); setEvidence(undefined); log(i.title,'Incidents');}} className={`flex w-full items-center justify-between gap-2 border-t border-line px-5 py-4 text-left hover:bg-white/5 ${i.id === current.id ? 'bg-[#211a2f]' : ''}`}><span><strong className="block font-medium">{i.title}</strong><span className="text-muted">{i.id} · {i.service}</span></span><Badge tone={i.severity === 'SEV-2' ? 'red' : 'amber'}>{i.severity}</Badge></button>)}</section>
      <div className="grid gap-5"><section className={panel}><SectionHead title={current.title} description={`${current.id} · ${current.service}`} action={<Status value="Resolved"/>}/><div className="space-y-4 px-5 pb-5"><div className="rounded-lg border border-line bg-base p-4"><h3 className="flex items-center gap-2 font-semibold"><TriangleAlert size={16} className="text-[#f3c978]"/> Finding</h3><p className="mt-2 leading-6 text-muted">{current.finding}</p></div><h3 className="font-semibold">Incident timeline</h3><ol className="space-y-4 border-l border-[#614b8b] pl-4">{current.events.map(([time,event]) => <li key={time}><time className="font-mono text-brand">{time}</time><p className="mt-1 text-muted">{event}</p></li>)}</ol></div></section><section className={panel}><SectionHead title="Related evidence" description="Code, runbooks, and architecture decisions"/><Evidence entry={evidence ?? current.refs[0]}/><div className="border-t border-line">{current.refs.map(e => <button className="flex min-h-11 w-full items-center gap-2 px-5 py-2 text-left hover:bg-white/5" key={e.title} onClick={() => setEvidence(e)}><ArrowRight size={14} className="shrink-0 text-brand"/>{e.title}</button>)}</div></section></div>
    </div>
  </>;
}

const latency = [14,32,41,47,88];
function compare(query: string, strategy: string, top: number, rrf: number) {
  const lexical = matchEntries(query);
  const dense = [...lexical].sort((a,b) => b.score - a.score);
  const i = strategies.indexOf(strategy);
  return lexical.map((e,l) => {
    const d = dense.indexOf(e);
    const score = i === 0 ? (lexical.length-l)*1.2 : i === 1 ? e.score : i === 2 ? .5*e.score + .5*(1-l/Math.max(1,lexical.length)) : i === 3 ? 1/(rrf+l+1) + 1/(rrf+d+1) : Math.min(.999,e.score + (e.type === 'ADR' ? .059 : .005));
    return {...e, score};
  }).sort((a,b) => b.score - a.score).slice(0,top);
}
export function Lab({ log, initial }: {log: Log; initial: string}) {
  const [query, setQuery] = useState(initial || 'payment retry');
  const [top, setTop] = useState(3);
  const [rrf, setRrf] = useState(60);
  const [left, setLeft] = useState(strategies[0]);
  const [right, setRight] = useState(strategies[4]);
  const [run, setRun] = useState({query,top,rrf,left,right});
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Entry>();
  function execute(e: FormEvent) {
    e.preventDefault(); if (!query.trim()) return;
    setBusy(true); setSelected(undefined);const config = {query:query.trim(),top,rrf,left,right};
    window.setTimeout(() => {setRun(config);setBusy(false);log(config.query,'Retrieval Lab');}, 370);
  }
  return <><Heading title="Retrieval Lab" description="Compare ranking strategies on the same query and inspect why the results differ." action={<Badge tone="violet"><Beaker size={13}/> Sample experiment</Badge>}/>
    <form className={`${panel} mb-5`} onSubmit={execute}><SectionHead title="Experiment configuration" description="Select two strategies and run against the sample index."/><div className="grid gap-3 px-5 pb-5">
      <label className="grid gap-2 font-medium">Query<span className="relative flex items-center"><Search size={16} className="pointer-events-none absolute left-3 text-muted"/><input className={`${field} w-full pl-9`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Enter an engineering query..."/></span></label>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_1.3fr_.65fr_.65fr_auto] xl:items-end">
        {[{label:'Strategy A',value:left,set:setLeft},{label:'Strategy B',value:right,set:setRight}].map(s => <label key={s.label} className="grid gap-2 font-medium">{s.label}<select className={field} value={s.value} onChange={e => s.set(e.target.value)}>{strategies.map(v=><option key={v}>{v}</option>)}</select></label>)}
        <label className="grid gap-2 font-medium">Top K<select className={field} value={top} onChange={e => setTop(Number(e.target.value))}>{[1,3,5,10].map(n=><option key={n}>{n}</option>)}</select></label>
        <label className="grid gap-2 font-medium">RRF constant<select className={field} value={rrf} onChange={e => setRrf(Number(e.target.value))}>{[10,30,60,100].map(n=><option key={n}>{n}</option>)}</select></label><Button primary type="submit" disabled={busy || !query.trim()}><Play size={15}/>{busy ? 'Running…' : 'Run comparison'}</Button>
      </div>
    </div></form>
    {busy ? <div className={`${panel} p-8 text-center text-muted`} role="status">Ranking sample results…</div> : <div className="grid gap-5 lg:grid-cols-2">{[run.left,run.right].map((strategy,i) => { const rows = compare(run.query,strategy,run.top,run.rrf); return <section key={i} className={`${panel} min-w-0`}><SectionHead title={strategy} description={`${i ? 'B' : 'A'} · ${rows.length} results for “${run.query}”`} action={<Badge tone={i ? 'violet' : 'blue'}><Clock3 size={13}/>{latency[strategies.indexOf(strategy)]} ms sample</Badge>}/><div className="border-t border-line">{rows.length ? rows.map(e => <EntryRow key={e.title} entry={e} selected={selected?.title === e.title && selected.score === e.score} onClick={() => setSelected(e)}/>) : <Empty title="No results">Try a query like “payment retry” or “session”.</Empty>}</div></section>;})}</div>}
    <p className="mt-4 text-muted">Scores are strategy-specific and not directly comparable. Latencies are illustrative. RRF constant applies to Hybrid + RRF.</p>
    {selected && <section className={`${panel} mt-5`}><SectionHead title="Result inspector" description="Source snippet and selected ranking score"/><Evidence entry={selected}/></section>}
  </>;
}

const experiments = [
  {name:'Hybrid + reranking', values:[.86,.94,.81,.88,.93,.96]},
  {name:'Hybrid + RRF', values:[.81,.9,.76,.83,.89,.93]},
  {name:'Dense retrieval', values:[.75,.85,.70,.76,.84,.89]},
  {name:'BM25', values:[.66,.78,.63,.71,.81,.86]},
];
const measures = ['Recall@5','Recall@10','MRR','NDCG@10','Faithfulness','Citation accuracy'];
export function Evaluation() {
  const [run, setRun] = useState(0);
  const [metric, setMetric] = useState(2);
  return <><Heading title="Evaluation" description="Review illustrative retrieval and answer-quality metrics across sample experiments." action={<Badge tone="amber">Sample data · Not a benchmark</Badge>}/>
    <div className="mb-5 grid gap-3 sm:grid-cols-3 2xl:grid-cols-6">{measures.map((m,i) => <button key={m} aria-pressed={metric === i} onClick={() => setMetric(i)} className={`${panel} p-4 text-left hover:bg-white/5 ${metric === i ? '!border-[#7250ad]' : ''}`}><p className="text-muted">{m}</p><p className="mt-2 font-mono text-2xl font-semibold">{experiments[run].values[i].toFixed(2)}</p></button>)}</div>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><section className={panel}><SectionHead title={`${measures[metric]} by experiment`} description="Illustrative scores on a fixed sample dataset" action={<Activity size={18} className="text-brand"/>}/><div className="h-[265px] p-4"><ResponsiveContainer width="100%" height="100%"><LineChart data={[...experiments].reverse().map(e => ({name:e.name,score:e.values[metric]}))} margin={{left:-22, right:20}}><CartesianGrid vertical={false} stroke="#34343e" strokeDasharray="4 4"/><XAxis dataKey="name" tick={{fill:'#a1a1aa',fontSize:12}} minTickGap={28} tickLine={false} axisLine={false}/><YAxis domain={[0,1]} tick={{fill:'#a1a1aa',fontSize:12}} tickLine={false} axisLine={false}/><Tooltip contentStyle={{background:'#19191f',border:'1px solid #34343e',borderRadius:8,color:'#fafafa'}}/><Line dataKey="score" name={measures[metric]} stroke="#ad83ff" strokeWidth={2.5} isAnimationActive={false}/></LineChart></ResponsiveContainer></div></section>
    <section className={panel}><SectionHead title="Experiment history" description="Select a run to inspect its sample metrics"/><div className="border-t border-line">{experiments.map((e,i) => <button key={e.name} aria-pressed={run === i} onClick={() => setRun(i)} className={`flex w-full items-center justify-between gap-2 border-b border-line px-5 py-3 text-left last:border-0 hover:bg-white/5 ${run === i ? 'bg-[#211a2f]' : ''}`}><span><strong className="font-medium">{e.name}</strong><span className="block text-muted">EXP-{String(4-i).padStart(3,'0')} · Sample run</span></span><Status value="Completed"/></button>)}</div></section></div>
  </>;
}

export type Member = {name: string; email: string; role: string};
export const initialMembers: Member[] = [
  {name:'Alex Morgan',email:'alex@acme.example',role:'Owner'},
  {name:'Maya Chen',email:'maya@acme.example',role:'Admin'},
  {name:'Evan Patel',email:'evan@acme.example',role:'Member'},
];
export function SettingsPage({ team, workspace, model, strategy, sources, members, setMembers, save, connect }: {team: boolean; workspace: string; model: string; strategy: string; sources: Source[]; members: Member[]; setMembers: (members: Member[]) => void; save: (name:string, model:string, strategy:string) => void; connect: () => void}) {
  const [tab, setTab] = useState(team ? 'Team & permissions' : 'Workspace');
  const [name, setName] = useState(workspace);
  const [nextModel, setNextModel] = useState(model);
  const [nextStrategy, setNextStrategy] = useState(strategy);
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  return <><Heading title={team ? 'Team Members' : 'Settings'} description="Configure your demo workspace, integrations, and retrieval preferences." action={<Badge tone="violet">Session only</Badge>}/>
    <div className="mb-5 flex flex-wrap gap-2">{['Workspace','Team & permissions','Integrations','AI & retrieval'].map(t => <Button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={tab === t ? '!border-[#694d9a] !bg-[#251d36] !text-brand' : ''}>{t}</Button>)}</div>
    {tab === 'Workspace' || tab === 'AI & retrieval' ? <section className={panel}><SectionHead title={tab === 'Workspace' ? 'Workspace configuration' : 'AI model and retrieval'} description="Changes apply to this preview session and reset on reload."/><form className="grid max-w-lg gap-4 px-5 pb-5" onSubmit={e => {e.preventDefault(); if (name.trim()) save(name.trim(),nextModel,nextStrategy);}}>
      {tab === 'Workspace' ? <label className="grid gap-2 font-medium">Workspace name<input required maxLength={42} className={field} value={name} onChange={e=>setName(e.target.value)}/></label> : <><label className="grid gap-2 font-medium">Sample model<select className={field} value={nextModel} onChange={e=>setNextModel(e.target.value)}><option>ContextOps Demo Model</option><option>ContextOps Small Demo Model</option></select></label><label className="grid gap-2 font-medium">Default retrieval strategy<select className={field} value={nextStrategy} onChange={e=>setNextStrategy(e.target.value)}>{strategies.map(s => <option key={s}>{s}</option>)}</select></label></>}
      <Button className="justify-self-start" primary type="submit">Save settings</Button></form></section>
    : tab === 'Integrations' ? <section className={panel}><SectionHead title="GitHub integrations" description="Sample repositories only. No GitHub credentials are used." action={<Button primary onClick={connect}><Plus size={16}/> Add sample source</Button>}/><div className="divide-y divide-line border-t border-line">{sources.filter(s => s.type === 'GitHub repository').map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><span className="flex items-center gap-2"><Network size={16} className="text-brand"/>{s.name}</span><Status value={s.status}/></div>)}</div></section>
    : <section className={panel}><SectionHead title="Members and permissions" description="Manage demo roles. No real invitations or access changes are made." action={<Button primary onClick={() => {setEmail('');setError('');setInvite(true);}}><Plus size={16}/> Add sample member</Button>}/><div className="divide-y divide-line border-t border-line">{members.map((m,i) => <div key={m.email} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div className="min-w-0 break-all"><p className="font-medium">{m.name}</p><p className="text-muted">{m.email}</p></div>{i === 0 ? <Badge tone="violet"><ShieldCheck size={13}/> Owner</Badge> : <select className={field} aria-label={`Role for ${m.name}`} value={m.role} onChange={e => setMembers(members.map(x=>x.email === m.email ? {...x,role:e.target.value} : x))}><option>Admin</option><option>Member</option><option>Viewer</option></select>}</div>)}</div></section>}
    <Modal open={invite} close={() => setInvite(false)} title="Add sample member" description="Adds a preview member to this session without sending email."><form className="grid gap-3" onSubmit={e=>{e.preventDefault();const address=email.trim().toLowerCase(); if(members.some(m=>m.email === address)){setError('This member already exists.');return;} setMembers([...members,{name:address.split('@')[0],email:address,role:'Member'}]);setInvite(false);}}><label className="grid gap-2 font-medium">Email address<input required type="email" className={field} value={email} onChange={e=>setEmail(e.target.value)}/></label>{error && <p role="alert" className="text-[#ff9caa]">{error}</p>}<Button primary type="submit" className="justify-self-end">Add member</Button></form></Modal>
  </>;
}