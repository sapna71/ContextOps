import type { Entry, Source } from './context-data';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
export type ApiSource = { id: string; name: string; type: string; status: string; count: number };
export type Hit = { title: string; source: string; score: number; snippet: string; bm25_rank?: number | null; dense_rank?: number | null };

async function read<T>(res: Response): Promise<T> {
  if (res.ok) return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  const body: { detail?: unknown } = await res.json().catch(() => ({}));
  throw new Error(typeof body.detail === 'string' ? body.detail : 'Request failed. Check your input and try again.');
}
export const api = <T,>(path: string, init: RequestInit = {}) =>
  fetch(BASE + path, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init.headers } }).then(r => read<T>(r));
export function upload(path: string, file: File) {
  const form = new FormData(); form.append('file', file);
  return fetch(BASE + path, { method: 'POST', body: form, credentials: 'include' }).then(r => read<ApiSource>(r));
}
export const toSource = (s: ApiSource): Source => ({ ...s, status: s.status === 'Syncing' || s.status === 'Needs attention' ? s.status : 'Healthy', updated: 0 });
export const toEntry = (h: Hit): Entry => ({ title: h.title, path: h.source, type: 'Documentation', score: Math.min(1, h.score), snippet: h.snippet.replace(/<\/?b>/g, '') });

export type Citation = { n: number; title: string; source: string; text: string; score: number; bm25_rank: number | null; dense_rank: number | null };
export type AskResult = { id: string; question: string; answer: string; citations: Citation[]; created_at: string };

export type EvalCase = { id: string; question: string; source: string; contains: string };
export type EvalRun = { id: string; batch: string; mode: string; k: number; cases: number; recall: number; mrr: number; ndcg: number; faithfulness: number | null; created_at: string };

export type ImpactItem = { source: string; title: string; score: number; snippet: string; risk: 'High' | 'Medium' | 'Low' };
export type ImpactResult = { risk: ImpactItem['risk']; summary: string; items: ImpactItem[] };
export type Investigation = { severity: string; summary: string; likely_cause: string; timeline: { when: string; event: string; citation: number | null }[]; findings: { text: string; citations: number[] }[]; actions: string[]; evidence: Citation[] };

export type OverviewData = { sources: number; healthy: number; syncing: number; attention: number; chunks: number; queries: number; best_mrr: number | null; activity: { date: string; queries: number }[]; recent_queries: { question: string; created_at: string }[] };
export type JobRow = { id: string; source: string; status: string; message: string; files: number; started_at: string; finished_at: string | null };
export type GraphData = { nodes: { id: string; label: string; kind: 'source' | 'document'; source: string; chunks: number }[]; edges: { id: string; source: string; target: string; kind: 'contains' | 'similar'; weight: number }[] };
export type WorkspaceSettings = { workspace_name: string; strategy: string; answer_model: string };