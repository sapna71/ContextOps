import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../index.css';

export const metadata: Metadata = {
  title: 'ContextOps — Engineering Knowledge & Change Intelligence',
  description: 'A sample workspace for searching engineering knowledge and understanding code changes.',
};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}