'use client';
import { useState, type FormEvent } from 'react';
import { api } from './api';
import { Button, field, panel } from './ui';

export type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password';
const copy: Record<AuthMode, [string, string]> = {
  login: ['Sign in to ContextOps', 'Sign in'], register: ['Create your account', 'Create account'],
  'forgot-password': ['Reset your password', 'Send reset link'], 'reset-password': ['Choose a new password', 'Update password'],
};

export default function Auth({ mode, go, signIn }: { mode: AuthMode; go: (id: string) => void; signIn: (next: string) => void }) {
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if ((mode === 'register' || mode === 'reset-password') && data.get('password') !== data.get('confirm')) return setError('Passwords do not match.');
    setBusy(true); setError('');
    const post = <T,>(path: string, body: object) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });
    try {
      if (mode === 'forgot-password') setDone((await post<{ detail: string }>('/auth/forgot', { email: data.get('email') })).detail);
      else if (mode === 'reset-password') setDone((await post<{ detail: string }>('/auth/reset', { token: new URLSearchParams(window.location.search).get('token') ?? '', password: data.get('password') })).detail);
      else {
        await post(mode === 'register' ? '/auth/register' : '/auth/login', { name: data.get('name'), email: data.get('email'), password: data.get('password') });
        signIn(mode === 'register' ? 'connect' : 'overview');
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong.'); } finally { setBusy(false); }
  }
  const input = (name: string, label: string, type: string) => <label className="grid gap-2 font-medium">{label}<input required name={name} type={type} minLength={type === 'password' ? 8 : undefined} className={field} /></label>;
  const link = (id: string, label: string) => <button type="button" className="text-brand hover:underline" onClick={() => go(id)}>{label}</button>;
  const password = mode === 'login' || mode === 'register' || mode === 'reset-password';

  return <div className="grid min-h-screen lg:grid-cols-2">
    <aside className="hidden flex-col justify-between border-r border-line bg-sidebar p-12 lg:flex">
      <p className="text-base font-semibold">ContextOps</p>
      <div><h2 className="max-w-md text-4xl leading-tight font-semibold tracking-tight">Know what a change will break before you merge it.</h2>
        <p className="mt-4 max-w-md leading-6 text-muted">Search code, decisions and incidents together, with the evidence behind every answer.</p></div>
      <p className="text-muted">Engineering knowledge and change intelligence</p>
    </aside>
    <main className="grid place-items-center p-6">
      <form key={mode} onSubmit={submit} className={`${panel} grid w-full max-w-sm gap-4 p-6`}>
        <h1 className="text-xl font-semibold">{copy[mode][0]}</h1>
        {done ? <p role="status" className="leading-6 text-muted">{done}</p> : <>
          {mode === 'register' && input('name', 'Full name', 'text')}
          {mode !== 'reset-password' && input('email', 'Work email', 'email')}
          {password && input('password', mode === 'reset-password' ? 'New password' : 'Password', 'password')}
          {(mode === 'register' || mode === 'reset-password') && input('confirm', 'Confirm password', 'password')}
          {error && <p role="alert" className="text-[#ff9caa]">{error}</p>}
          <Button primary type="submit" disabled={busy}>{busy ? 'Please wait…' : copy[mode][1]}</Button>
        </>}
        <div className="flex justify-between">{mode === 'login' ? <>{link('register', 'Create account')}{link('forgot-password', 'Forgot password?')}</> : link('login', 'Back to sign in')}</div>
      </form>
    </main>
  </div>;
}