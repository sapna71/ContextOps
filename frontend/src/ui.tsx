import * as Dialog from '@radix-ui/react-dialog';
import { BookOpen, Code2, FileText, GitFork, Inbox, Layers3, X } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Entry } from './context-data';

export const panel = 'rounded-[11px] border border-line bg-panel';
export const field = 'min-h-11 min-w-0 rounded-lg border border-line bg-base px-3 text-ink placeholder:text-muted focus:border-brand';
export const subtle = 'text-muted hover:bg-white/5 hover:text-ink';
export const buttonClass = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-line bg-[#18181c] px-3.5 font-medium text-ink hover:bg-[#23232a] disabled:cursor-not-allowed disabled:opacity-50';
export function Button({ primary, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type="button" className={`${buttonClass} ${primary ? '!border-[#8254e2] !bg-[#7446cf] hover:!bg-[#8051d9] shadow-[inset_0_1px_0_#ffffff26,0_2px_8px_#0004]' : ''} ${className}`} {...props} />;
}
export function Badge({ children, tone = 'neutral', dot = false }: {children: ReactNode; tone?: 'neutral' | 'green' | 'blue' | 'violet' | 'amber' | 'red'; dot?: boolean}) {
  const colors = { neutral: 'text-[#c4c4cc] bg-[#222228] border-[#303039]', green: 'text-[#68dfa9] bg-[#142820] border-[#254235]', blue: 'text-[#8cb8ff] bg-[#172238] border-[#263957]', violet: 'text-[#c4adff] bg-[#261e39] border-[#3d2e60]', amber: 'text-[#f3c978] bg-[#2b2318] border-[#4e3920]', red: 'text-[#ff9caa] bg-[#321c24] border-[#542a36]' };
  return <span className={`inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${colors[tone]}`}>{dot && <span className="size-1.5 rounded-full bg-current" />}{children}</span>;
}
export function Status({ value }: {value: string}) {
  return <Badge dot tone={['Healthy', 'Completed', 'Resolved', 'Verified'].includes(value) ? 'green' : ['Syncing', 'Processing'].includes(value) ? 'blue' : value === 'Needs attention' || value === 'Inferred' ? 'amber' : 'neutral'}>{value}</Badge>;
}
export function Heading({ title, description, action, eyebrow }: {title: string; description: string; action?: ReactNode; eyebrow?: string}) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>{eyebrow && <div className="mb-2 flex items-center gap-2 font-mono text-sm font-medium text-brand"><span className="size-1.5 rounded-full bg-brand" />{eyebrow}</div>}<h1 className="text-[30px] leading-tight font-semibold tracking-[-.04em]">{title}</h1><p className="mt-2 leading-6 text-muted">{description}</p></div>
    {action && <div className="flex max-w-full flex-wrap items-center gap-2">{action}</div>}
  </div>;
}
export function SectionHead({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-5 pb-3"><div><h2 className="text-base font-semibold tracking-tight">{title}</h2>{description && <p className="mt-1 text-muted">{description}</p>}</div>{action}</header>;
}
export function KindIcon({ kind, className = '' }: {kind: string; className?: string}) {
  const Icon = kind.includes('GitHub') ? GitFork : kind === 'Code' || kind === 'API' ? Code2 : kind === 'Documentation' ? BookOpen : kind === 'Markdown' ? Layers3 : FileText;
  return <span className={`grid size-9 shrink-0 place-items-center rounded-lg border border-[#303037] bg-[#1e1e23] text-[#c1c1ca] ${className}`}><Icon size={17} strokeWidth={1.7} /></span>;
}
export function Empty({ title, children }: {title: string; children: ReactNode}) {
  return <div className="grid min-h-40 place-content-center justify-items-center gap-2 p-6 text-center"><Inbox size={22} className="text-brand" /><p className="font-medium">{title}</p><p className="text-muted">{children}</p></div>;
}
export function Modal({ open, close, title, description, children }: {open: boolean; close: () => void; title: string; description: string; children: ReactNode}) {
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) close(); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
    <Dialog.Content onCloseAutoFocus={event => { event.preventDefault(); const target = document.querySelector<HTMLElement>('[data-dialog-return="true"]'); target?.focus(); target?.removeAttribute('data-dialog-return'); }} className={`${panel} fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[min(94vw,540px)] -translate-1/2 overflow-auto p-5 shadow-2xl`}>
      <div className="pr-10"><Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title><Dialog.Description className="mt-1 text-muted">{description}</Dialog.Description></div>
      <Dialog.Close aria-label="Close dialog" className={`absolute top-2 right-2 grid size-11 place-items-center rounded-lg ${subtle}`}><X size={18}/></Dialog.Close>
      <div className="mt-5">{children}</div>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
export function EntryRow({ entry, onClick, selected }: {entry: Entry; onClick: () => void; selected?: boolean}) {
  return <button type="button" onClick={onClick} aria-pressed={selected} className={`flex w-full items-start gap-3 border-b border-line px-4 py-4 text-left last:border-b-0 hover:bg-white/5 ${selected ? 'bg-[#211b2e]' : ''}`}><KindIcon kind={entry.type}/><span className="min-w-0 flex-1"><span className="block font-medium">{entry.title}</span><span className="mt-1 block break-all font-mono text-sm text-muted">{entry.path}</span><span className="mt-2 block leading-6 text-muted">{entry.snippet}</span></span><Badge tone="violet">{entry.score.toFixed(2)}</Badge></button>;
}
export function Evidence({ entry }: {entry: Entry | undefined}) {
  return <>{entry ? <div className="space-y-3 px-5 pb-5"><Badge tone="violet">{entry.type} · {entry.score.toFixed(2)}</Badge><h3 className="text-base font-semibold">{entry.title}</h3><p className="break-all font-mono text-muted">{entry.path}</p><blockquote className="rounded-lg border border-line bg-base p-3 leading-6 text-[#d0cfd7]">{entry.snippet}</blockquote></div> : <Empty title="No evidence selected">Select a result to inspect its source.</Empty>}</>;
}