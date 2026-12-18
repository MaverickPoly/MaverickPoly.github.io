import { getCollection, getEntry } from 'astro:content';

/** A daily note or a photo post, as the feed pages show it. */
export type Post = {
  id: string;
  slug: string;       // URL part for /daily/<slug>
  date: Date;
  text: string;       // plain text (titles, excerpts, search)
  html: string;
  photos: string[];
  hashtags: string[];
};

/** Rendered HTML → plain text. */
const plain = (html: string) =>
  html.replace(/<\/(p|li|h\d|blockquote)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim();

const tagsIn = (text: string) => [...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase());
const newestFirst = (a: Post, b: Post) => b.date.valueOf() - a.date.valueOf();

// Folders that may be empty (no entries yet): skip them to avoid build warnings
const has = {
  notes: Object.keys(import.meta.glob('/src/content/notes/**/*.md')).length > 0,
  shots: Object.keys(import.meta.glob('/src/data/shots/*.{yaml,yml}')).length > 0,
  quotes: Object.keys(import.meta.glob('/src/data/quotes/*.{yaml,yml}')).length > 0,
  books: Object.keys(import.meta.glob('/src/data/books/*.{yaml,yml}')).length > 0,
  projects: Object.keys(import.meta.glob('/src/data/projects/*.{yaml,yml}')).length > 0,
};

/** Daily notes (src/content/notes, written in /admin), newest first. */
export async function dailyNotes(): Promise<Post[]> {
  if (!has.notes) return [];
  return (await getCollection('notes')).map((n) => ({
    id: n.id, slug: n.id, date: n.data.date,
    text: plain(n.rendered?.html ?? n.body ?? ''), html: n.rendered?.html ?? '', photos: n.data.photos,
    hashtags: [...new Set([...n.data.tags.map((t) => t.toLowerCase()), ...tagsIn(n.body ?? '')])],
  })).sort(newestFirst);
}

/** Photos (src/data/shots, added in /admin), newest first. */
export async function photoPosts(): Promise<Post[]> {
  if (!has.shots) return [];
  return (await getCollection('shots')).map((s) => ({
    id: s.id, slug: s.id, date: s.data.date,
    text: s.data.caption, html: s.data.caption.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    photos: [s.data.image], hashtags: s.data.tags.map((t) => t.toLowerCase()),
  })).sort(newestFirst);
}

/** Quotes (src/data/quotes), in a stable order. */
export async function allQuotes() {
  if (!has.quotes) return [];
  return (await getCollection('quotes')).map((q) => ({ id: q.id, ...q.data })).sort((a, b) => a.id.localeCompare(b.id));
}

/** Projects (src/data/projects). */
export async function allProjects() {
  if (!has.projects) return [];
  return (await getCollection('projects')).map((p) => ({ id: p.id, ...p.data }));
}

/** The "Currently" fields and body of the /now page (src/content/pages/now.md). */
export async function getNow() {
  const entry = await getEntry('pages', 'now');
  const d = entry?.data ?? {};
  return {
    entry,
    reading: d.reading ?? '', building: d.building ?? '', playing: d.playing ?? '', learning: d.learning ?? '',
    updated: d.updated ?? new Date(),
  };
}

export async function allArticles() {
  const list = await getCollection('articles', ({ data }) => import.meta.env.DEV || !data.draft);
  return list.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function sortedBooks() {
  if (!has.books) return [];
  const books = (await getCollection('books')).map((b) => ({ id: b.id, ...b.data }));
  const rank = { reading: 0, read: 1, want: 2 } as const;
  return books.sort(
    (a, b) => rank[a.status] - rank[b.status] || (b.finished?.valueOf() ?? 0) - (a.finished?.valueOf() ?? 0),
  );
}

/** First line of a post, used as its title. */
export function postTitle(text: string, max = 80) {
  const first = text.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  const clean = first.replace(/#[\p{L}\p{N}_]+/gu, '').trim();
  return clean.length > max ? clean.slice(0, max).replace(/\s+\S*$/, '') + '…' : clean;
}

export function excerpt(text: string, max = 180) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '…' : t;
}

export const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  d.toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });

export function relative(d: Date, now = new Date()) {
  const days = Math.round((now.valueOf() - d.valueOf()) / 86400000);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return fmtDate(d);
}

export function readingTime(text: string) {
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 230));
}

/** Deterministic pleasant color from a string (for book spines, game cards…). */
export function hueColor(seed: string, s = 45, l = 32) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} ${s}% ${l}%)`;
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');
