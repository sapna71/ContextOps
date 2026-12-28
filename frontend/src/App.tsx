'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Activity, Bell, BookOpen, ChevronDown, ChevronRight, ChevronsUpDown, CircleHelp, Command, Database, FlaskConical, GitPullRequest, LayoutDashboard, Menu, Network, PanelTop, Search, Settings, ShieldAlert, Sparkles, Users, X } from 'lucide-react';
import Overview from './Overview';
import Auth from './Auth';
import { api, toSource, upload, type ApiSource, type WorkspaceSettings } from './api';
import Landing from './Landing';
import Connect from './Connect';
import { Explorer, Sources } from './Knowledge';
import { Ask } from './Ask';
import { SettingsPage, initialMembers } from './Intelligence';
import { Graph } from './Graph';
import { Impact } from './Impact';
import { Incidents } from './Incidents';
import { Lab } from './Lab';
import { Evaluation } from './Evaluation';
import { initialQueries, matchEntries, type Query, type Source } from './context-data';
import { Badge, Button, Empty, KindIcon, Modal, Status, field, subtle } from './ui';

const nav = [
  { label: 'Workspace', items: [
    { id:'overview', label:'Overview', icon:LayoutDashboard }, { id:'sources', label:'Knowledge Sources', icon:Database }, { id:'knowledge', label:'Knowledge Explorer', icon:BookOpen }, { id:'ask', label:'Ask ContextOps', icon:Sparkles }, { id:'impact', label:'Change Impact', icon:GitPullRequest }, { id:'incidents', label:'Incident Investigator', icon:ShieldAlert },
  ]},
  { label:'Intelligence', items: [
    { id:'retrieval-lab', label:'Retrieval Lab', icon:FlaskConical }, { id:'evaluation', label:'Evaluation', icon:Activity }, { id:'graph', label:'Knowledge Graph', icon:Network },
  ]},
  { label:'Management', items: [
    { id:'team', label:'Team Members', icon:Users }, { id:'settings', label:'Settings', icon:Settings },
  ]},
];
const routes = nav.flatMap(group => group.items);
const types = ['GitHub repository', 'Documentation', 'Markdown', 'Incident reports', 'PDF'];
type DialogName = 'search' | 'connect' | 'upload' | 'notifications' | 'profile' | 'workspace' | 'help' | null;

function BrandMark() {
  return <span className="grid size-8 shrink-0 place-items-center rounded-[9px] border border-[#a27af0] bg-gradient-to-br from-[#9e74f8] to-[#7043cb] shadow-[0_2px_12px_#8051dc38]">
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" aria-hidden="true"><path d="M12 3.5 20.3 8 12 12.5 3.7 8 12 3.5Z" fill="white" fillOpacity=".17"/><path d="M12 3.5 20.3 8 12 12.5 3.7 8 12 3.5ZM4 12l8 4.4 8-4.4M4 16l8 4.4 8-4.4" stroke="white" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </span>;
}
function Avatar() { return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-[#59416e] bg-[#322242] text-xs font-semibold tracking-wide text-[#e5cdff]">AM</span>; }
const authRoutes = ['login', 'register', 'forgot-password', 'reset-password'] as const;
const SESSION = 'contextops-demo-session';
const getRoute = () => window.location.pathname.split('/').filter(Boolean)[0] ?? 'landing';

export default function App({ initialRoute = 'landing' }: { initialRoute?: string }) {
  const [route, setRoute] = useState(initialRoute);
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [sources, setSources] = useState<Source[]>([]);
  const [queries, setQueries] = useState(initialQueries);
  const [workspace, setWorkspace] = useState('Acme Engineering');
  const [model, setModel] = useState('ContextOps Demo Model');
  const [strategy, setStrategy] = useState('Hybrid + reranking');
  const [members, setMembers] = useState(initialMembers);
  const [me, setMe] = useState<{ name: string; email: string } | null>(null);
  const [dialog, setDialog] = useState<DialogName>(null);
  const [menu, setMenu] = useState(false);
  const [global, setGlobal] = useState('');
  const [sourceType, setSourceType] = useState(types[0]);
  const [sourceName, setSourceName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [read, setRead] = useState(false);
  const [toast, setToast] = useState('');
  useEffect(() => {
    const update = () => { let next = getRoute(); if (next === 'signup') next = 'register'; if (next !== 'landing' && !authRoutes.some(r => r === next) && !localStorage.getItem(SESSION)) { next = 'login'; window.history.replaceState(null, '', '/login'); } setRoute(next); setQuery(new URLSearchParams(window.location.search).get('q') ?? ''); setRevision(i => i + 1); };
    update();
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  function open(next: DialogName) {
    document.querySelector('[data-dialog-return]')?.removeAttribute('data-dialog-return');
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.setAttribute('data-dialog-return', 'true');
    setDialog(next); setError(''); setSourceName(''); setFile(null); setGlobal(''); setSourceType(types[0]);
  }
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (dialog !== 'search') open('search'); }
      if (event.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [dialog]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  function go(next: string, text = '') {
    setRoute(next === 'signup' ? 'register' : next); setQuery(text); setRevision(i => i + 1); setDialog(null); setMenu(false);
    const path = `${next === 'landing' ? '/' : `/${next}`}${text ? `?q=${encodeURIComponent(text)}` : ''}`;
    if (`${window.location.pathname}${window.location.search}` !== path) window.history.pushState(null, '', path);
    window.scrollTo(0, 0);
  }
  function log(text: string, mode: string) { setQueries(old => [{text, mode, age:0}, ...old]); }
  function sync(source: Source) {
    if (source.type === 'GitHub repository') {
      api<ApiSource>(`/sources/${source.id}/sync`, { method: 'POST' })
        .then(s => setSources(old => old.map(x => x.id === s.id ? toSource(s) : x)))
        .catch(e => setToast(e instanceof Error ? e.message : 'Sync failed'));
      return;
    }
    setSources(old => old.map(s => s.id === source.id ? {...s, updated:0, status:'Syncing'} : s));
    window.setTimeout(() => {
      setSources(old => old.map(s => s.id === source.id ? {...s, count:s.count || 1, updated:0, status:'Healthy'} : s)); setToast(`Sample sync completed: ${source.name}`);
    }, 1100);
  }
  useEffect(() => {
    api<{ name: string; email: string }>('/auth/me').then(u => { setMe(u); setMembers([{ name: u.name, email: u.email, role: 'Owner' }]); loadSources(); loadSettings(); }, () => {
      localStorage.removeItem(SESSION);
      const cur = getRoute();
      if (cur !== 'landing' && !authRoutes.some(r => r === cur)) go('login');
    });
  }, []);
  useEffect(() => {
    if (!sources.some(s => s.status === 'Syncing' && s.type === 'GitHub repository')) return;
    const timer = window.setInterval(loadSources, 3000);
    return () => window.clearInterval(timer);
  }, [sources]);
  function loadSettings() { api<WorkspaceSettings>('/settings').then(s => { setWorkspace(s.workspace_name); setStrategy(s.strategy); setModel(s.answer_model); }).catch(() => undefined); }
  function loadSources() { api<ApiSource[]>('/sources').then(list => setSources(list.map(toSource))).catch(() => undefined); }
  function addSource(event: FormEvent) {
    event.preventDefault();
    const name = (dialog === 'upload' ? file?.name : sourceName)?.trim();
    if (!name) { setError(dialog === 'upload' ? 'Choose a file to continue.' : 'Enter a source name.'); return; }
    if (dialog === 'upload' && !/\.(pdf|md|txt)$/i.test(name)) { setError('Choose a PDF, Markdown or text file.'); return; }
    if (sources.some(s => s.name.toLowerCase() === name.toLowerCase())) { setError('This source already exists in the workspace.'); return; }
    if (dialog === 'upload' && file) {
      upload('/sources/upload', file).then(s => { setSources(old => [toSource(s), ...old]); setDialog(null); setToast(`Indexed ${s.name}`); }).catch(e => setError(e instanceof Error ? e.message : 'Upload failed'));
      return;
    }
    const source: Source = {id: crypto.randomUUID(), name, type: dialog === 'upload' ? (/\.pdf$/i.test(name) ? 'PDF' : 'Markdown') : sourceType, count:0, updated:0, status:'Syncing'};
    setSources(old => [source,...old]); setDialog(null); sync(source);
  }
  function signIn(next: string) { localStorage.setItem(SESSION, '1'); api<{ name: string; email: string }>('/auth/me').then(u => { setMe(u); setMembers([{ name: u.name, email: u.email, role: 'Owner' }]); }).catch(() => undefined); loadSources(); loadSettings(); go(next); }
  function signOut() { api('/auth/logout', { method: 'POST' }).catch(() => undefined).finally(() => { localStorage.removeItem(SESSION); setSources([]); go('login'); }); }
  function repoConnected(s: ApiSource) { setSources(old => [toSource(s), ...old]); }
  const authMode = authRoutes.find(r => r === route);
  if (route === 'landing') return <Landing go={go}/>;
  if (authMode) return <Auth mode={authMode} go={go} signIn={signIn}/>;
  const page = routes.find(r => r.id === route);
  const shellLink = (id: string, label: string, Icon: typeof Menu) => <a key={id} href={`/${id}`} aria-current={route === id ? 'page' : undefined} onClick={e => {if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {e.preventDefault(); go(id);}}} className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 font-medium ${route === id ? 'border-[#3b2b57] bg-[#251d36] text-[#d2bcff]' : `border-transparent ${subtle}`}`}><Icon size={17} strokeWidth={1.7}/>{label}</a>;
  const profileButton = <button aria-label="User profile" onClick={() => open('profile')} className={`flex min-h-11 items-center gap-2 rounded-lg px-1.5 ${subtle}`}><Avatar/><ChevronDown size={14} className="hidden sm:block"/></button>;
  return <div className="min-h-screen lg:pl-[236px]">
    {menu && <button className="fixed inset-0 z-30 bg-black/65 lg:hidden" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
    <aside id="workspace-navigation" className={`${menu ? 'flex' : 'hidden lg:flex'} fixed inset-y-0 left-0 z-40 w-[236px] flex-col border-r border-line bg-sidebar`}>
      <div className="flex min-h-[65px] items-center justify-between px-5"><a href="/overview" onClick={e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {e.preventDefault(); go('overview');} }} className="flex items-center gap-2.5 rounded-lg"><BrandMark/><span className="text-[19px] font-semibold tracking-[-.055em]">ContextOps</span></a><button className={`grid size-11 place-items-center rounded lg:hidden ${subtle}`} aria-label="Close navigation" onClick={() => setMenu(false)}><X size={18}/></button></div>
      <div className="px-3 pt-2 pb-3"><button onClick={() => open('workspace')} className="flex min-h-[57px] w-full items-center gap-2.5 rounded-lg border border-line bg-[#19191d] px-2.5 text-left hover:border-[#514367]"><span className="grid size-8 shrink-0 place-items-center rounded-md border border-[#364261] bg-[#232b41] text-xs font-semibold text-[#c5d4ff]">{workspace.slice(0,1)}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{workspace}</span><span className="block text-muted">Demo workspace</span></span><ChevronsUpDown size={15} className="shrink-0 text-muted"/></button></div>
      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 pb-3">{nav.map(group => <div key={group.label} className="mt-3 first:mt-1"><p className="mb-1.5 px-3 text-xs font-semibold tracking-[.09em] text-[#a3a3af] uppercase">{group.label}</p><div className="grid gap-0.5">{group.items.map(({id,label,icon}) => shellLink(id,label,icon))}</div></div>)}</nav>
      <div className="border-t border-line px-3 py-2.5"><button onClick={() => open('help')} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 ${subtle}`}><CircleHelp size={17}/> Help & shortcuts</button><div className="flex items-center gap-2 px-3 pt-1 pb-1 text-sm text-muted"><span className="size-2 rounded-full bg-[#a78bfa]"/> Sample environment</div></div>
    </aside>
    <header className="sticky top-0 z-20 flex min-h-[65px] items-center justify-between gap-3 border-b border-line bg-[#101012] px-3 sm:px-6 lg:px-7">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button aria-label="Open navigation" aria-controls="workspace-navigation" aria-expanded={menu} onClick={() => setMenu(!menu)} className={`grid size-11 shrink-0 place-items-center rounded-lg lg:hidden ${subtle}`}><Menu size={20}/></button>
        <PanelTop size={16} className="hidden shrink-0 text-muted sm:block"/><span className="hidden shrink-0 text-muted sm:block">Workspace</span><ChevronRight size={15} className="hidden shrink-0 text-[#83838e] sm:block"/><span className="min-w-0 truncate font-medium">{page?.label ?? 'Page not found'}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <button aria-label="Global search (Command or Control K)" onClick={() => open('search')} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line bg-[#19191d] px-2.5 text-muted hover:text-ink sm:min-w-[222px] sm:justify-start"><Search size={16}/><span className="hidden sm:block">Search anything...</span><kbd className="ml-auto hidden items-center gap-0.5 rounded border border-[#34343d] bg-[#212127] px-1.5 py-0.5 font-sans text-xs text-[#c9c9d0] sm:flex"><Command size={11}/> K</kbd></button>
        <button aria-label={read ? 'Notifications' : 'Notifications, unread'} onClick={() => open('notifications')} className={`relative grid size-11 place-items-center rounded-lg ${subtle}`}><Bell size={18}/>{!read && <span className="absolute top-[10px] right-[10px] size-2 rounded-full border border-[#101012] bg-brand"/>}</button><span className="hidden h-6 w-px bg-line sm:block"/>{profileButton}
      </div>
    </header>
    <main id="main" className="mx-auto max-w-[1660px] px-4 pt-6 pb-8 sm:px-6 lg:px-7 lg:pt-7">
      {route === 'connect' ? <Connect onConnected={repoConnected} other={() => open('connect')} done={() => go('sources')}/>
      : route === 'overview' ? <Overview sources={sources} queries={queries} go={go} connect={() => go('connect')}/>
      : route === 'sources' ? <Sources sources={sources} openConnect={() => go('connect')} openUpload={() => open('upload')} sync={sync}/>
      : route === 'knowledge' ? <Explorer key={revision} initial={query} log={log}/>
      : route === 'ask' ? <Ask key={revision} initial={query} log={log} model={model}/>
      : route === 'impact' ? <Impact key={revision} log={log}/>
      : route === 'incidents' ? <Incidents key={revision} log={log} initial={query}/>
      : route === 'retrieval-lab' ? <Lab key={revision} log={log} initial={query}/>
      : route === 'evaluation' ? <Evaluation/>
      : route === 'graph' ? <Graph/>
      : route === 'settings' || route === 'team' ? <SettingsPage key={route} team={route === 'team'} workspace={workspace} model={model} strategy={strategy} sources={sources} members={members} setMembers={setMembers} save={(name, nextModel, nextStrategy) => {setWorkspace(name); setStrategy(nextStrategy); api('/settings', { method: 'PUT', body: JSON.stringify({ workspace_name: name, strategy: nextStrategy }) }).then(() => setToast('Settings saved.')).catch(() => setToast('Could not save settings.'));}} connect={() => open('connect')}/>
      : <Empty title="Page not found"><Button onClick={() => go('overview')}>Back to overview</Button></Empty>}
    </main>
    <Modal open={dialog !== null} close={() => setDialog(null)} title={dialog === 'search' ? 'Search ContextOps' : dialog === 'connect' ? 'Connect a source' : dialog === 'upload' ? 'Upload documents' : dialog === 'notifications' ? 'Notifications' : dialog === 'profile' ? 'Your profile' : dialog === 'workspace' ? 'Workspaces' : 'Help & shortcuts'} description={dialog === 'search' ? 'Jump to a page or search across sample engineering knowledge.' : dialog === 'upload' || dialog === 'connect' ? 'Demo only. Nothing is uploaded or connected to an external service.' : 'ContextOps demo workspace'}>
      {dialog === 'search' ? <div className="space-y-3">
        <form className="flex gap-2" onSubmit={e => {e.preventDefault(); go('knowledge', global.trim());}}><input aria-label="Search workspace" autoFocus placeholder="Search pages, code, or documents..." value={global} onChange={e => setGlobal(e.target.value)} className={`${field} flex-1`}/><Button primary type="submit">Search</Button></form>
        <div className="max-h-72 overflow-auto">{routes.filter(r => !global || r.label.toLowerCase().includes(global.toLowerCase())).slice(0, 6).map(r => <button key={r.id} onClick={() => go(r.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left ${subtle}`}><r.icon size={17}/>{r.label}<ChevronRight size={14} className="ml-auto"/></button>)}{global.trim() && matchEntries(global).slice(0, 4).map(entry => <button key={entry.title} onClick={() => go('knowledge', entry.title)} className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left ${subtle}`}><KindIcon kind={entry.type} className="!size-7"/>{entry.title}</button>)}</div>
      </div> : dialog === 'connect' || dialog === 'upload' ? <form className="grid gap-4" onSubmit={addSource}>
        {dialog === 'connect' ? <><label className="grid gap-2 font-medium">Source type<select className={field} value={sourceType} onChange={e => setSourceType(e.target.value)}>{types.map(type => <option key={type}>{type}</option>)}</select></label><label className="grid gap-2 font-medium">Source name<input autoFocus className={field} value={sourceName} placeholder={sourceType === types[0] ? 'acme/example-repository' : 'Example source'} onChange={e => setSourceName(e.target.value)}/></label></> : <label className="grid gap-2 font-medium">Choose a PDF, Markdown or text file<input type="file" accept=".pdf,.md,.txt" className={`${field} w-full py-2 file:mr-2 file:rounded file:bg-[#24242b] file:px-2 file:py-1`} onChange={e => setFile(e.target.files?.[0] ?? null)}/></label>}
        {error && <p role="alert" className="text-[#ff9caa]">{error}</p>}
        <div className="flex justify-end gap-2"><Button onClick={() => setDialog(null)}>Cancel</Button><Button primary type="submit">{dialog === 'upload' ? 'Add to sample index' : 'Connect sample source'}</Button></div>
      </form> : dialog === 'notifications' ? <div className="grid gap-3">{sources.filter(s => s.status !== 'Healthy').length ? sources.filter(s => s.status !== 'Healthy').map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"><span>{s.name}</span><Status value={s.status}/></div>) : <Empty title="All caught up">There are no source alerts.</Empty>}<div className="flex flex-wrap gap-2"><Button onClick={() => go('sources')}>View sources</Button><Button disabled={read} onClick={() => setRead(true)}>{read ? 'All marked as read' : 'Mark all as read'}</Button></div></div>
      : dialog === 'profile' ? <div className="grid gap-4"><div className="flex items-center gap-3"><Avatar/><div><p className="font-medium">{me?.name ?? 'Your account'}</p><p className="text-muted">{me?.email ?? 'Workspace owner'}</p></div></div><Button onClick={signOut}>Sign out</Button><Button onClick={() => go('settings')}>Workspace settings</Button></div>
      : dialog === 'workspace' ? <div className="grid gap-3"><div className="flex items-center justify-between gap-2 rounded-lg border border-line p-3">{workspace}<Badge tone="violet">Current workspace</Badge></div><Button onClick={() => go('settings')}>Manage workspace</Button></div>
      : <div className="grid gap-3"><p><kbd className="rounded border border-line px-2 py-1">Cmd / Ctrl + K</kbd> opens workspace search.</p><p><kbd className="rounded border border-line px-2 py-1">Escape</kbd> closes dialogs and mobile navigation.</p><p className="text-muted">Sample data and changes are available only in this browser session until reload.</p></div>}
    </Modal>
    <div role="status" className={toast ? 'fixed right-4 bottom-4 z-50 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-panel px-4 py-3 shadow-xl' : 'sr-only'}>{toast}</div>
  </div>;
}