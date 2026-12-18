// ─────────────────────────────────────────────────────────────────────────
//  Import a channel's full history from a Telegram Desktop export.
//
//  In Telegram Desktop: open the channel → ⋮ → Export chat history →
//  tick "Photos", set Format to "Machine-readable JSON" → Export.
//  You get a folder with result.json and a photos/ folder. Then:
//
//    npm run tg:import -- daily  ~/Downloads/Telegram\ Desktop/ChatExport_2026-12-18
//
//  The first argument is the channel key from src/site.config.ts
//  (daily, dev, edu, quotes, library, gaming, photos). Re-running is safe:
//  posts are matched by message id, nothing gets duplicated.
// ─────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync, copyFileSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { readChannels, loadPosts, savePosts, exportEntitiesToHtml, exportPlainText, hashtagsOf, privateLink } from './lib/tg.mjs';

const [key, folder] = process.argv.slice(2);
const channels = readChannels();
if (!key || !folder || !channels[key]) {
  console.log(`Usage: npm run tg:import -- <channel> <export folder>\nChannels: ${Object.keys(channels).join(', ')}`);
  process.exit(1);
}
const jsonPath = join(folder, 'result.json');
if (!existsSync(jsonPath)) {
  console.error(`No result.json in ${folder}. Export with Format: "Machine-readable JSON".`);
  process.exit(1);
}

const data = JSON.parse(readFileSync(jsonPath, 'utf8'));
if (channels[key].title !== data.name) console.log(`  note: export is "${data.name}", importing into "${key}" (${channels[key].title})`);

const posts = loadPosts(key);
const before = posts.size;
mkdirSync(`public/tg/${key}`, { recursive: true });

let last = null, photosCopied = 0;
for (const m of data.messages ?? []) {
  if (m.type !== 'message') continue;
  const text = exportPlainText(m.text_entities ?? m.text);
  const image = m.photo || (m.mime_type?.startsWith('image/') ? m.file : null) || m.thumbnail;
  const imgPath = image && !/not included/i.test(image) ? join(folder, image) : null;

  // Albums are exported as one message per photo with the same timestamp: fold them together.
  const isAlbumPart = last && imgPath && last.photos.length && m.date_unixtime === last._ts && (!text || !last.text);
  const post = isAlbumPart ? last : (posts.get(m.id) ?? {
    id: `${key}-${m.id}`, msgId: m.id, channel: key, photos: [],
  });

  if (!isAlbumPart) {
    Object.assign(post, {
      date: new Date(Number(m.date_unixtime) * 1000).toISOString(),
      text, html: exportEntitiesToHtml(m.text_entities ?? m.text), hashtags: hashtagsOf(text),
      link: privateLink(data.id, m.id),
    });
  } else if (text) {
    Object.assign(post, { text, html: exportEntitiesToHtml(m.text_entities ?? m.text), hashtags: hashtagsOf(text) });
  }

  if (imgPath && existsSync(imgPath)) {
    const rel = `/tg/${key}/${m.id}-0${extname(imgPath).toLowerCase() || '.jpg'}`;
    if (!post.photos.includes(rel)) {
      copyFileSync(imgPath, `public${rel}`);
      post.photos.push(rel);
      photosCopied++;
    }
  }

  // Skip empty service-like messages (e.g. stickers, polls) that have nothing to show.
  if (!post.text && post.photos.length === 0) continue;
  Object.defineProperty(post, '_ts', { value: m.date_unixtime, enumerable: false, configurable: true });
  posts.set(post.msgId, post);
  last = post;
}

const total = savePosts(key, posts);
console.log(`✓ ${key}: ${total - before} new posts, ${photosCopied} photos copied, ${total} total.`);
