export interface NewsItem {
  id: string;
  title: string;
  source: string;
  url: string;
  /** ISO timestamp */
  publishedAt: string;
}

export interface NewsFeed {
  updatedAt: string;
  items: NewsItem[];
}
