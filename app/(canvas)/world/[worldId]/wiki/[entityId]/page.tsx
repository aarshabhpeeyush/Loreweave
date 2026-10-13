'use client';
import dynamic from 'next/dynamic';

const WikiArticle = dynamic(() => import('@/components/workspace/Wiki').then((m) => m.WikiArticle), { ssr: false });

export default function WikiArticlePage({ params }: { params: { worldId: string; entityId: string } }) {
  return <WikiArticle worldId={decodeURIComponent(params.worldId)} entityId={decodeURIComponent(params.entityId)} />;
}
