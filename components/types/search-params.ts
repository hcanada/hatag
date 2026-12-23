export type SearchParams = Promise<{
  q?: string;
  category?: string;
  province?: string;
  city?: string;
  page?: string;
}>;
