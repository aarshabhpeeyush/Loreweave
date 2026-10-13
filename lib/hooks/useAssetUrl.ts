'use client';
import { useEffect, useState } from 'react';
import { getAssetUrl } from '@/lib/persistence/localStore';

/** Resolve a locally stored image id to a data URL. */
export function useAssetUrl(worldId: string | null, imageId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!worldId || !imageId) {
      setUrl(null);
      return;
    }
    getAssetUrl(worldId, imageId).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [worldId, imageId]);
  return url;
}
