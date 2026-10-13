'use client';
import dynamic from 'next/dynamic';

const WikiIndex = dynamic(() => import('@/components/workspace/Wiki').then((m) => m.WikiIndex), { ssr: false });

export default function WikiIndexPage({ params }: { params: { worldId: string } }) {
  return <WikiIndex worldId={decodeURIComponent(params.worldId)} />;
}
