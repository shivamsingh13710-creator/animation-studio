/** Tiny unique-id helper. Good enough for local, offline projects. */
export function uid(prefix = ''): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  const rand2 = Math.floor(Math.random() * 1e6).toString(36);
  return prefix ? `${prefix}_${time}${rand}${rand2}` : `${time}${rand}${rand2}`;
}

/** Sanitise a user-typed project name for use inside file names. */
export function safeFileName(name: string, fallback = 'project'): string {
  const cleaned = name
    .trim()
    .replace(/[^\w\-. ]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 48);
  return cleaned.length > 0 ? cleaned : fallback;
}
