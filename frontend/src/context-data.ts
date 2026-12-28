export type Source = { id: string; name: string; type: string; count: number; status: 'Healthy' | 'Syncing' | 'Needs attention'; updated: number };
export type Entry = { title: string; path: string; type: string; score: number; snippet: string };
export type Query = { text: string; mode: string; age: number };
export const initialSources: Source[] = [
  { id: 'payments', name: 'acme/payments-api', type: 'GitHub repository', count: 4820, status: 'Healthy', updated: 4 },
  { id: 'gateway', name: 'acme/api-gateway', type: 'GitHub repository', count: 3216, status: 'Healthy', updated: 18 },
  { id: 'handbook', name: 'Engineering Handbook', type: 'Documentation', count: 284, status: 'Healthy', updated: 60 },
  { id: 'incidents', name: 'Incident Archive', type: 'Incident reports', count: 36, status: 'Syncing', updated: 8 },
  { id: 'adrs', name: 'Architecture Decisions', type: 'Markdown', count: 146, status: 'Healthy', updated: 120 },
  { id: 'runbooks', name: 'Platform Runbooks.pdf', type: 'PDF', count: 62, status: 'Needs attention', updated: 240 },
  ...['auth-service', 'ledger', 'billing-worker', 'webhooks', 'observability', 'terraform', 'checkout-ui', 'platform-sdk', 'release-tools', 'event-router', 'risk-engine', 'developer-portal'].map((name, i): Source => ({ id: name, name: `acme/${name}`, type: 'GitHub repository', count: [620, 558, 420, 388, 340, 294, 280, 246, 210, 190, 169, 61][i], status: 'Healthy', updated: 80 + i * 10 })),
];
export const entries: Entry[] = [
  { title: 'PaymentRetryPolicy', path: 'payments-api / src/payments/retry.ts', type: 'Code', score: .98, snippet: 'Retries transient gateway failures with exponential backoff and jitter. The same idempotency key is retained across all attempts.' },
  { title: 'ADR-014 · Idempotent payment processing', path: 'architecture / decisions/014-idempotency.md', type: 'ADR', score: .94, snippet: 'A stable idempotency key prevents duplicate charges when a gateway accepts a request but the response times out.' },
  { title: 'Payment gateway runbook', path: 'engineering-handbook / runbooks/payments.md', type: 'Documentation', score: .90, snippet: 'Check gateway latency and retry volume before restarting payment workers. Escalate sustained timeouts to Payments On-call.' },
  { title: 'INC-042 · Checkout latency spike', path: 'incident-archive / inc-042.md', type: 'Incident', score: .88, snippet: 'Gateway response times increased and synchronized retries amplified load. Jitter was restored to stagger retry attempts.' },
  { title: 'payments.retry.integration.test.ts', path: 'payments-api / tests/integration/retry.test.ts', type: 'Code', score: .86, snippet: 'Verifies maximum retry attempts and consistent idempotency keys after a simulated upstream timeout.' },
  { title: 'POST /v1/payments', path: 'api-gateway / routes/payments.ts', type: 'API', score: .82, snippet: 'Validates payment requests and forwards them to the payments service. Exposes request IDs for tracing.' },
  { title: 'Session refresh lifecycle', path: 'auth-service / docs/session-refresh.md', type: 'Documentation', score: .79, snippet: 'Refresh tokens rotate after successful verification, and the previous token is invalidated.' },
  { title: 'AuthMiddleware', path: 'api-gateway / middleware/auth.ts', type: 'Code', score: .78, snippet: 'Verifies caller identity and passes scoped permissions to protected route handlers.' },
];
export const initialQueries: Query[] = [
  { text: 'How does payment retry logic work?', mode: 'Ask ContextOps', age: 12 },
  { text: 'Find references to AuthMiddleware', mode: 'Knowledge Explorer', age: 34 },
  { text: 'What depends on the payments service?', mode: 'Change Impact', age: 60 },
  { text: 'What caused the checkout latency spike?', mode: 'Incidents', age: 98 },
];
export const strategies = ['BM25', 'Dense retrieval', 'Hybrid retrieval', 'Hybrid + RRF', 'Hybrid + reranking'];
export const recentJobs = [
  { name: 'acme/payments-api', type: 'GitHub repository', status: 'Completed', age: 4 },
  { name: 'Incident Archive', type: 'Incident reports', status: 'Processing', age: 8 },
  { name: 'acme/api-gateway', type: 'GitHub repository', status: 'Completed', age: 18 },
  { name: 'Engineering Handbook', type: 'Documentation', status: 'Completed', age: 60 },
];
export const relative = (min: number) => min < 1 ? 'Just now' : min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} hr ago`;
export const matchEntries = (q: string) => {
  const words = q.toLowerCase().match(/[a-z0-9]{3,}/g)?.filter(w => !['how', 'does', 'the', 'what', 'and', 'for', 'can', 'with', 'work'].includes(w)) ?? [];
  return words.length ? entries.flatMap(entry => {
    const blob = `${entry.title} ${entry.path} ${entry.snippet}`.toLowerCase();
    const matches = words.filter(w => blob.includes(w)).length;
    return matches ? [{ entry, matches }] : [];
  }).sort((a, b) => b.matches - a.matches).map(({ entry }) => entry) : entries;
};