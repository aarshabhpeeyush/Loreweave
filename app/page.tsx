'use client';
import dynamic from 'next/dynamic';

const Home = dynamic(() => import('@/components/workspace/Home'), {
  ssr: false,
  loading: () => <div className="flex h-screen items-center justify-center text-ink-400">Loading…</div>,
});

export default function Page() {
  return <Home />;
}
