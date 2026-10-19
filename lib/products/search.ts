export function sanitizeSearchTerm(q: string): string {
  if (!q) return '';
  return q
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

export function buildSearchOr(term: string): string {
  // Escape \ and " then wrap in double quotes to prevent PostgREST injection
  const safe = term.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return [
    `name_fr.ilike."%${safe}%"`,
    `name_ar.ilike."%${safe}%"`,
    `description_fr.ilike."%${safe}%"`,
    `description_ar.ilike."%${safe}%"`,
  ].join(',');
}
