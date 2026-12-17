import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { STALE_TIME_MS } from '../config';
import { getIpoFeed } from '../services/ipoApi';
import type { Ipo } from '../types/ipo';

export function useIpoFeed() {
  return useQuery({
    queryKey: ['ipo-feed'],
    queryFn: getIpoFeed,
    staleTime: STALE_TIME_MS,
  });
}

export function useIpos() {
  const query = useIpoFeed();
  const ipos = useMemo<Ipo[]>(() => query.data?.feed.ipos ?? [], [query.data]);
  return { ...query, ipos, source: query.data?.source, updatedAt: query.data?.feed.updatedAt };
}

export function useIpo(id: string) {
  const { ipos, ...rest } = useIpos();
  const ipo = useMemo(() => ipos.find((i) => i.id === id), [ipos, id]);
  return { ipo, ...rest };
}
