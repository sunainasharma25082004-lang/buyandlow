// Opens the search tab showing results for `keyword`.
// `ts` makes repeated taps on the same card re-apply the keyword.
export const keywordSearchHref = (keyword: string) => ({
  pathname: '/(tabs)/search' as const,
  params: { keyword, ts: String(Date.now()) },
});
