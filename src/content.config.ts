import { defineCollection, z } from 'astro:content';
import { glob, file } from 'astro/loaders';

// ── Telegram posts (written by scripts/sync-telegram.mjs) ──────────────
const tgPost = z.object({
  id: z.string(),            // "<channelKey>-<messageId>"
  msgId: z.number(),
  channel: z.string(),
  date: z.coerce.date(),
  text: z.string().default(''),
  html: z.string().default(''),
  photos: z.array(z.string()).default([]),
  hashtags: z.array(z.string()).default([]),
  views: z.string().optional(),
  link: z.string().optional(),
  sample: z.boolean().optional(),
});
// One YAML file per entry (src/data/<name>/<id>.yaml): easy to edit by hand or in /admin
const yamlDir = (name: string) => glob({ pattern: '*.{yaml,yml}', base: `./src/data/${name}` });

const tg = (key: string) =>
  defineCollection({ loader: file(`src/data/telegram/${key}.json`), schema: tgPost });

// ── Long-form writing (Markdown / MDX, or imported from Telegraph) ────
const articles = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    stage: z.enum(['seedling', 'growing', 'evergreen']).default('evergreen'),
    featured: z.boolean().default(false),
    source: z.string().optional(),   // e.g. original Telegraph URL
    draft: z.boolean().default(false),
  }),
});

// ── Hand-edited YAML data ─────────────────────────────────────────────
const books = defineCollection({
  loader: yamlDir('books'),
  schema: z.object({
    title: z.string(),
    author: z.string(),
    finished: z.coerce.date().optional(),
    rating: z.number().min(0).max(5).optional(),
    status: z.enum(['read', 'reading', 'want']).default('read'),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    color: z.string().optional(),
    pages: z.number().optional(),
    review: z.string().optional(),
    quote: z.string().optional(),
  }),
});

const projects = defineCollection({
  loader: yamlDir('projects'),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    description: z.string().optional(),
    year: z.number(),
    status: z.enum(['live', 'building', 'archived', 'idea']).default('live'),
    stack: z.array(z.string()).default([]),
    tag: z.string().optional(),        // Telegram hashtag that feeds this project's dev log
    repo: z.string().optional(),
    url: z.string().optional(),
    featured: z.boolean().default(false),
    accent: z.string().optional(),
    highlights: z.array(z.string()).default([]),
  }),
});

const achievements = defineCollection({
  loader: yamlDir('achievements'),
  schema: z.object({
    title: z.string(),
    org: z.string(),
    date: z.coerce.date(),
    kind: z.enum(['award', 'certificate', 'competition', 'milestone', 'publication']),
    description: z.string().optional(),
    url: z.string().optional(),
  }),
});

const games = defineCollection({
  loader: yamlDir('games'),
  schema: z.object({
    title: z.string(),
    platform: z.string(),
    year: z.number().optional(),
    hours: z.number().optional(),
    rating: z.number().min(0).max(5).optional(),
    status: z.enum(['finished', 'playing', 'backlog', 'forever']).default('finished'),
    note: z.string().optional(),
    color: z.string().optional(),
  }),
});

const learning = defineCollection({
  loader: yamlDir('learning'),
  schema: z.object({
    title: z.string(),
    provider: z.string(),
    status: z.enum(['done', 'in-progress', 'planned']).default('done'),
    date: z.coerce.date().optional(),
    progress: z.number().min(0).max(100).optional(),
    url: z.string().optional(),
    note: z.string().optional(),
  }),
});

const timeline = defineCollection({
  loader: yamlDir('timeline'),
  schema: z.object({
    year: z.string(),
    title: z.string(),
    text: z.string(),
    kind: z.enum(['life', 'education', 'work', 'project']).default('life'),
  }),
});

const uses = defineCollection({
  loader: yamlDir('uses'),
  schema: z.object({
    group: z.string(),
    name: z.string(),
    note: z.string().optional(),
    url: z.string().optional(),
  }),
});

// ── Posts made on the site (in /admin), mixed into the Telegram feeds ──
const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    photos: z.array(z.string()).default([]),
  }),
});

const shots = defineCollection({
  loader: yamlDir('shots'),
  schema: z.object({
    image: z.string(),
    caption: z.string().default(''),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
  }),
});

// ── Editable pages: /now (with the "Currently" fields) and /about ──────
const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string().optional(),
    reading: z.string().optional(),
    building: z.string().optional(),
    playing: z.string().optional(),
    learning: z.string().optional(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = {
  notes, shots, pages,
  articles, books, projects, achievements, games, learning, timeline, uses,
  daily: tg('daily'),
  photos: tg('photos'),
  dev: tg('dev'),
  gaming: tg('gaming'),
  edu: tg('edu'),
  quotes: tg('quotes'),
  library: tg('library'),
};
