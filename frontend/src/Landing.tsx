'use client';

import { ArrowRight, BookOpen, GitBranch, Network, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react';

const features = [
  { icon: Search, title: 'Unified Knowledge Search', text: 'Find answers across repositories, documentation, APIs and incident history.' },
  { icon: GitBranch, title: 'Change Impact Analysis', text: 'Trace dependencies and understand what a code change could affect.' },
  { icon: ShieldCheck, title: 'Incident Investigation', text: 'Connect incidents with relevant services, decisions and historical evidence.' },
  { icon: Network, title: 'Knowledge Graph', text: 'Explore relationships across services, code symbols and technical documents.' },
];

export default function Landing({ go }: { go: (route: string) => void }) {
  return <div className="min-h-screen overflow-hidden bg-[#09090d] text-white">
    <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_75%_22%,#542b8b35,transparent_38%),radial-gradient(ellipse_at_12%_65%,#38206b20,transparent_35%)]" />
    <header className="relative z-10 mx-auto flex min-h-[82px] max-w-[1440px] items-center justify-between border-b border-white/[.08] px-5 sm:px-8 lg:px-12">
      <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-3 text-left">
        <span className="grid size-10 place-items-center rounded-xl border border-violet-400/50 bg-gradient-to-br from-violet-500 to-purple-800 shadow-[0_0_28px_#8b5cf633]"><LayersIcon /></span>
        <span className="text-[22px] font-semibold tracking-[-.06em]">Context<span className="text-violet-300">Ops</span></span>
      </button>
      <nav className="hidden items-center gap-8 text-sm text-zinc-400 md:flex">
        <a href="#features" className="transition hover:text-white">Features</a><a href="#platform" className="transition hover:text-white">Platform</a><a href="#about" className="transition hover:text-white">About</a>
      </nav>
      <div className="flex items-center gap-2 sm:gap-3"><button onClick={() => go('login')} className="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/5">Login</button><button onClick={() => go('signup')} className="rounded-lg border border-violet-400/50 bg-violet-600 px-4 py-2.5 text-sm font-semibold shadow-[0_5px_25px_#7c3aed35] transition hover:bg-violet-500">Sign Up</button></div>
    </header>

    <main className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
      <section id="platform" className="grid min-h-[650px] items-center gap-14 py-16 lg:grid-cols-[1.08fr_.92fr] lg:py-24">
        <div className="max-w-[720px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-400/[.07] px-4 py-2 font-mono text-[11px] font-semibold tracking-[.16em] text-violet-200"><span className="size-1.5 rounded-full bg-violet-300 shadow-[0_0_10px_#c4b5fd]"/> ENGINEERING KNOWLEDGE INTELLIGENCE PLATFORM</div>
          <h1 className="text-[clamp(3.2rem,6.4vw,6.3rem)] leading-[.99] font-semibold tracking-[-.075em]">Understand your engineering ecosystem<span className="text-violet-300">. One context at a time.</span></h1>
          <p className="mt-8 max-w-[620px] text-base leading-8 text-zinc-400 sm:text-lg">ContextOps brings your code repositories, technical documentation, architecture decisions and incident reports into one searchable knowledge platform. Find reliable answers, trace dependencies and investigate engineering issues with evidence from your workspace.</p>
          <div className="mt-9 flex flex-wrap items-center gap-3"><button onClick={() => go('login')} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-violet-400/50 bg-gradient-to-r from-violet-600 to-purple-600 px-6 text-sm font-semibold shadow-[0_8px_30px_#7c3aed40] transition hover:brightness-110">Sign In <ArrowRight size={17}/></button><button onClick={() => go('signup')} className="min-h-12 rounded-xl border border-white/15 bg-white/[.04] px-6 text-sm font-semibold text-zinc-100 transition hover:bg-white/[.08]">Create an account</button></div>
          <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium tracking-wide text-zinc-400"><span className="inline-flex items-center gap-2"><Zap size={15} className="text-violet-300"/> Search. Analyze. Resolve.</span><span className="inline-flex items-center gap-2"><BookOpen size={15} className="text-violet-300"/> Built for engineering teams</span><span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-violet-300"/> Evidence-led insights</span></div>
        </div>

        <div className="relative mx-auto w-full max-w-[540px]">
          <div className="absolute -inset-8 rounded-[40px] bg-violet-600/15 blur-3xl" />
          <div className="relative rounded-[26px] border border-violet-300/20 bg-[#14121c]/95 p-6 shadow-[0_25px_100px_#0009,0_0_55px_#8b5cf61a] backdrop-blur-xl sm:p-8">
            <div className="mb-7 flex items-center justify-between"><div><p className="text-xs font-semibold tracking-[.16em] text-violet-300">YOUR ENGINEERING WORKSPACE</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">Get started with ContextOps</h2></div><span className="grid size-11 place-items-center rounded-xl border border-violet-300/20 bg-violet-400/10 text-violet-200"><Sparkles size={21}/></span></div>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/20 p-1"><button onClick={() => go('login')} className="rounded-lg bg-violet-600 py-3 text-sm font-semibold shadow-lg">Login</button><button onClick={() => go('signup')} className="rounded-lg py-3 text-sm font-semibold text-zinc-400 transition hover:bg-white/5 hover:text-white">Sign Up</button></div>
            <p className="mt-7 text-sm leading-6 text-zinc-400">Access a connected view of your engineering knowledge. Sign in to continue to your workspace, or create an account to get started.</p>
            <div className="mt-7 grid gap-3"><button onClick={() => go('login')} className="flex min-h-12 items-center justify-between rounded-xl border border-violet-400/35 bg-violet-500/10 px-4 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/20">Continue to Login <ArrowRight size={17}/></button><button onClick={() => go('signup')} className="flex min-h-12 items-center justify-between rounded-xl border border-white/10 bg-white/[.035] px-4 text-sm font-semibold text-zinc-200 transition hover:bg-white/[.07]">Create your ContextOps account <ArrowRight size={17}/></button></div>
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/[.08] pt-6 text-center"><div><p className="text-xl font-semibold text-white">01</p><p className="mt-1 text-[11px] text-zinc-500">Connect</p></div><div><p className="text-xl font-semibold text-white">02</p><p className="mt-1 text-[11px] text-zinc-500">Understand</p></div><div><p className="text-xl font-semibold text-white">03</p><p className="mt-1 text-[11px] text-zinc-500">Act</p></div></div>
          </div>
          <div className="absolute -bottom-7 -left-8 hidden rounded-xl border border-violet-300/20 bg-[#1a1724] p-4 shadow-2xl sm:block"><div className="flex items-center gap-2 text-xs font-medium text-zinc-300"><span className="size-2 rounded-full bg-emerald-400"/> Knowledge graph ready</div><div className="mt-2 font-mono text-[11px] text-zinc-500">services ↔ APIs ↔ documents</div></div>
        </div>
      </section>

      <section id="features" className="border-t border-white/[.08] py-20"><div className="mb-10 max-w-2xl"><p className="font-mono text-xs font-semibold tracking-[.18em] text-violet-300">THE CONTEXTOPS PLATFORM</p><h2 className="mt-4 text-4xl font-semibold tracking-[-.055em] sm:text-5xl">Engineering knowledge, connected.</h2><p className="mt-4 leading-7 text-zinc-400">Move from scattered technical information to a connected understanding of your systems.</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{features.map(({icon:Icon,title,text})=><article key={title} className="group rounded-2xl border border-white/[.09] bg-white/[.025] p-6 transition hover:-translate-y-1 hover:border-violet-300/30 hover:bg-violet-400/[.045]"><span className="grid size-11 place-items-center rounded-xl border border-violet-300/20 bg-violet-400/10 text-violet-200"><Icon size={21}/></span><h3 className="mt-6 text-lg font-semibold tracking-tight">{title}</h3><p className="mt-3 text-sm leading-6 text-zinc-400">{text}</p></article>)}</div></section>
      <section id="about" className="mb-12 rounded-2xl border border-violet-300/15 bg-gradient-to-r from-violet-500/[.11] via-[#171321] to-[#111018] px-6 py-10 sm:px-10"><p className="font-mono text-xs font-semibold tracking-[.16em] text-violet-300">ONE CONNECTED WORKSPACE</p><h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-[-.05em] sm:text-4xl">Less time searching for context. More confidence in every engineering decision.</h2><p className="mt-4 max-w-2xl leading-7 text-zinc-400">Bring repositories, documentation, architecture knowledge and incident history together—then explore them through one consistent workspace.</p><button onClick={() => go('signup')} className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 text-sm font-semibold hover:bg-violet-500">Sign Up <ArrowRight size={16}/></button></section>
    </main>
    <footer className="relative z-10 border-t border-white/[.08] px-5 py-7 text-center text-xs text-zinc-500">ContextOps · Engineering Knowledge Intelligence Platform</footer>
  </div>;
}

function LayersIcon() { return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
