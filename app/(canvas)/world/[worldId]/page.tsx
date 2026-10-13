'use client';
import dynamic from 'next/dynamic';

// The workspace touches IndexedDB and the DOM, so it renders client-side only.
const Workspace = dynamic(() => import('@/components/workspace/Workspace'), {
  ssr: false,
  loading: () => <div className="flex h-screen items-center justify-center text-ink-400">Opening world…</div>,
});

export default function WorldPage({ params }: { params: { worldId: string } }) {
  return <Workspace worldId={decodeURIComponent(params.worldId)} />;
}
