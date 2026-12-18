import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import type { ChannelKey } from '../site.config';

export type TgPost = CollectionEntry<'daily'>['data'] & {
  slug: string;                 // URL part for /daily/<slug>
  source: 'telegram' | 'site';  // where it was written
};

/** Rendered HTML → plain text (for titles, excerpts and search). */
const plain = (html: string) =>
  html.replace(/<\/(p|li|h\d|blockquote)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim();

const tagsIn = (text: string) => [...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase());

/** Posts written on the site (in /admin) that belong in a channel's feed. */
// Folders that may be empty until the first post is made in /admin (avoids empty-collection warnings)
const hasNotes = Object.keys(import.meta.glob('/src/content/notes/**/*.md')).length > 0;
const hasShots = Object.keys(import.meta.glob('/src/data/shots/*.{yaml,yml}')).length > 0;

async function sitePosts(key: ChannelKey): Promise<TgPost[]> {
  if (key === 'daily' && hasNotes) {
    return (await getCollection('notes')).map((n) => ({
      id: `note-${n.id}`, msgId: 0, channel: 'daily', date: n.data.date,
      text: plain(n.rendered?.html ?? n.body ?? ''), html: n.rendered?.html ?? '', photos: n.data.photos,
      hashtags: [...new Set([...n.data.tags.map((t) => t.toLowerCase()), ...tagsIn(n.body ?? '')])],
      slug: `n-${n.id}`, source: 'site',
    }));
  }
  if (key === 'photos' && hasShots) {
    return (await getCollection('shots')).map((s) => ({
      id: `shot-${s.id}`, msgId: 0, channel: 'photos', date: s.data.date,
      text: s.data.caption, html: s.data.caption.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
      photos: [s.data.image], hashtags: s.data.tags.map((t) => t.toLowerCase()),
      slug: `s-${s.id}`, source: 'site',
    }));
  }
  return [];
}

/**
 * Everything in one channel's feed, newest first: Telegram posts plus posts
 * made on the site. Sample posts disappear as soon as one real post exists.
 */
export async function channelPosts(key: ChannelKey): Promise<TgPost[]> {
  const tg: TgPost[] = (await getCollection(key)).map((e) => ({ ...e.data, slug: String(e.data.msgId), source: 'telegram' as const }));
  let all = [...tg, ...(await sitePosts(key))];
  if (all.some((p) => !p.sample)) all = all.filter((p) => !p.sample);
  return all.sort((a, b) => b.date.valueOf() - a.date.valueOf());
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
  const books = (await getCollection('books')).map((b) => ({ id: b.id, ...b.data }));
  const rank = { reading: 0, read: 1, want: 2 } as const;
  return books.sort(
    (a, b) => rank[a.status] - rank[b.status] || (b.finished?.valueOf() ?? 0) - (a.finished?.valueOf() ?? 0),
  );
}

export const isSample = (posts: { sample?: boolean }[]) => posts.length > 0 && posts.every((p) => p.sample);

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

/** Split a quote post into text + author ("… — Author"). */
export function splitQuote(text: string) {
  const clean = text.replace(/#[\p{L}\p{N}_]+/gu, '').trim();
  const m = clean.match(/^([\s\S]+?)\s*(?:\n|\s)[—–-]{1,2}\s*([^\n]{2,80})$/);
  if (m) return { text: m[1].trim().replace(/^["“«]|["”»]$/g, ''), author: m[2].trim() };
  return { text: clean.replace(/^["“«]|["”»]$/g, ''), author: '' };
}

/** A Writes-channel post is a quote when it ends with "— Author" and is short. */
export const isQuote = (text: string) => text.length < 400 && splitQuote(text).author !== '';

/** Deterministic pleasant color from a string (for book spines, game cards…). */
export function hueColor(seed: string, s = 45, l = 32) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} ${s}% ${l}%)`;
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');
