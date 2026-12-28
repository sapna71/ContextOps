'use client';
import { useState, type FormEvent } from 'react';
import { api, type ApiSource } from './api';
import { Button, Heading, KindIcon, field, panel } from './ui';

const PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export default function Connect({ onConnected, other, done }: { onConnected: (source: ApiSource) => void; other: () => void; done: () => void }) {
  const [repo, setRepo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const name = repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
    if (!PATTERN.test(name)) return setError('Enter a repository as owner/name, for example pallets/flask.');
    setBusy(true); setError('');
    api<ApiSource>('/sources/github', { method: 'POST', body: JSON.stringify({ repo: name }) })
      .then(s => { onConnected(s); done(); })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not connect this repository.'))
      .finally(() => setBusy(false));
  }
  return <div className="mx-auto max-w-2xl">
    <Heading title="Connect a repository" description="ContextOps downloads the default branch and indexes docs and code in the background." action={<Button onClick={other}>Add another source type</Button>} />
    <form onSubmit={submit} className={`${panel} grid gap-4 p-6`}>
      <div className="flex items-center gap-3"><KindIcon kind="GitHub repository" /><p className="font-semibold">GitHub repository</p></div>
      <label className="grid gap-2 font-medium">Repository<input name="repo" placeholder="owner/repository or a github.com URL" className={field} value={repo} onChange={e => setRepo(e.target.value)} /></label>
      <p className="text-muted">Public repositories work out of the box. Private repositories need a GitHub token on the server. Up to 150 files are indexed.</p>
      {error && <p role="alert" className="text-[#ff9caa]">{error}</p>}
      <Button primary type="submit" disabled={busy || !repo.trim()}>{busy ? 'Connecting…' : 'Connect and sync'}</Button>
    </form>
  </div>;
}