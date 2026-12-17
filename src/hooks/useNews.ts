import { useQuery } from '@tanstack/react-query';
import { STALE_TIME_MS } from '../config';
import { getNewsFeed } from '../services/newsApi';

export function useNews() {
  const query = useQuery({ queryKey: ['news-feed'], queryFn: getNewsFeed, staleTime: STALE_TIME_MS });
  return { ...query, items: query.data?.items ?? [], updatedAt: query.data?.updatedAt };
}
