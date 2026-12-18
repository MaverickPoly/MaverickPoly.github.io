// Generates placeholder Telegram posts + procedural landscape "photos" so the
// site looks complete before your real channels are connected.
// Real syncs replace sample posts automatically. Run: node scripts/make-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const out = 'src/data/telegram';
const pics = 'public/tg/photos';
mkdirSync(out, { recursive: true });
mkdirSync(pics, { recursive: true });

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const daysAgo = (d, h = 9) => new Date(Date.UTC(2026, 11, 18 - d, h, Math.floor(rnd() * 60))).toISOString();
const tags = (t) => [...t.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase());
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (t) => esc(t).replace(/#([\p{L}\p{N}_]+)/gu, '<a href="#" class="tag">#$1</a>').replace(/\n/g, '<br>');

function make(channel, list) {
  const posts = list.map((p, i) => ({
    id: `${channel}-${1000 - i}`,
    msgId: 1000 - i,
    channel,
    date: daysAgo(p.d, p.h ?? 9),
    text: p.t,
    html: toHtml(p.t),
    photos: p.photos ?? [],
    hashtags: tags(p.t),
    views: `${(0.4 + rnd() * 3).toFixed(1)}K`,
    sample: true,
  }));
  writeFileSync(`${out}/${channel}.json`, JSON.stringify(posts, null, 2));
}

// ── Landscapes ──────────────────────────────────────────────────────────
const palettes = [
  { name: 'dusk', sky: ['#1b1040', '#6b2f6b', '#f08a5d'], hills: ['#3a1d4a', '#28143a', '#170c26', '#0b0614'], sun: '#ffd38a' },
  { name: 'night', sky: ['#02030a', '#0b1a3a', '#1f3a6b'], hills: ['#0d1830', '#0a1226', '#070c1b', '#03060e'], moon: true, stars: true },
  { name: 'dawn', sky: ['#a9c6e8', '#f3c3b5', '#ffe3c2'], hills: ['#8b93b8', '#6a7299', '#4b5277', '#2e3352'], sun: '#fff1d6' },
  { name: 'desert', sky: ['#2c1b3d', '#c4553a', '#f6b26b'], hills: ['#9c4a2f', '#7a3424', '#55241a', '#2f140e'], sun: '#ffe2a8' },
  { name: 'mist', sky: ['#c9d3d6', '#dfe5e3', '#eef0ea'], hills: ['#a6b4b4', '#869898', '#5f7474', '#3c4f4f'], fog: true },
  { name: 'aurora', sky: ['#020812', '#06263a', '#0b4a4a'], hills: ['#06131c', '#041017', '#030b10', '#010508'], aurora: true, stars: true },
];
function ridge(w, h, base, amp, rough) {
  let y = base, pts = [`M0 ${h}`, `L0 ${base}`];
  const step = w / 60;
  for (let x = 0; x <= w + step; x += step) {
    y += (rnd() - 0.5) * rough; y += (base - y) * 0.08;
    pts.push(`L${x.toFixed(1)} ${(y - Math.sin(x / w * Math.PI * (1 + rnd())) * amp * 0.3).toFixed(1)}`);
  }
  pts.push(`L${w} ${h} Z`);
  return pts.join(' ');
}
function landscape(p, w, h) {
  const s = [];
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`);
  s.push(`<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset=".6" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/></linearGradient>`);
  s.push(`<radialGradient id="g"><stop offset="0" stop-color="${p.sun || '#fff'}" stop-opacity=".9"/><stop offset="1" stop-color="${p.sun || '#fff'}" stop-opacity="0"/></radialGradient>`);
  s.push(`<linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3cffb0" stop-opacity="0"/><stop offset=".5" stop-color="#3cffb0" stop-opacity=".45"/><stop offset="1" stop-color="#7a6bff" stop-opacity="0"/></linearGradient></defs>`);
  s.push(`<rect width="${w}" height="${h}" fill="url(#s)"/>`);
  if (p.stars) for (let i = 0; i < 160; i++) s.push(`<circle cx="${(rnd() * w).toFixed(0)}" cy="${(rnd() * h * 0.6).toFixed(0)}" r="${(rnd() * 1.4 + 0.2).toFixed(2)}" fill="#fff" opacity="${(rnd() * 0.8 + 0.2).toFixed(2)}"/>`);
  if (p.aurora) for (let i = 0; i < 3; i++) s.push(`<path d="M0 ${h * (0.25 + i * 0.07)} C ${w * 0.3} ${h * (0.05 + i * 0.05)}, ${w * 0.6} ${h * (0.45 + i * 0.03)}, ${w} ${h * (0.15 + i * 0.06)}" stroke="url(#a)" stroke-width="${60 - i * 15}" fill="none" opacity=".7"/>`);
  const cx = w * (0.25 + rnd() * 0.5), cy = h * (0.35 + rnd() * 0.15);
  if (p.sun) s.push(`<circle cx="${cx}" cy="${cy}" r="${w * 0.22}" fill="url(#g)"/><circle cx="${cx}" cy="${cy}" r="${w * 0.045}" fill="${p.sun}"/>`);
  if (p.moon) s.push(`<circle cx="${cx}" cy="${cy * 0.6}" r="${w * 0.16}" fill="url(#g)" opacity=".35"/><circle cx="${cx}" cy="${cy * 0.6}" r="${w * 0.03}" fill="#f2f4ff"/>`);
  p.hills.forEach((c, i) => {
    const base = h * (0.5 + i * 0.12);
    s.push(`<path d="${ridge(w, h, base, h * 0.25, h * (0.05 - i * 0.008))}" fill="${c}"/>`);
    if (p.fog && i < 3) s.push(`<rect y="${base - h * 0.02}" width="${w}" height="${h * 0.12}" fill="#fff" opacity=".22"/>`);
  });
  s.push('</svg>');
  return s.join('');
}

const shots = [
  ['dusk', 1200, 800, 'Last light over the Chimgan ridge. Ten minutes of pure gold, then nothing. #landscape #mountains'],
  ['night', 900, 1200, 'Forty-second exposure, no moon, no wind. You can almost hear the stars. #astro'],
  ['dawn', 1200, 900, 'Woke up at 4:40 for this. Worth every minute. #sunrise'],
  ['aurora', 1200, 800, 'Not my photo-luck usually, but this night the sky decided to dance. #astro #travel'],
  ['mist', 1000, 1250, 'Fog layers in the valley — like the mountains were drawn in pencil. #mountains'],
  ['desert', 1200, 800, 'Kyzylkum at sunset. The silence there is a sound of its own. #travel #desert'],
  ['night', 1200, 1200, 'Testing a new wide lens under a clear sky. #astro #gear'],
  ['dawn', 900, 1200, 'Soft morning, quiet lake. #landscape'],
  ['dusk', 1200, 900, 'Somewhere between day and night. #landscape'],
  ['mist', 1200, 800, 'Rainy season. Everything gets quieter. #mood'],
];
const photoPosts = shots.map(([pal, w, h, t], i) => {
  const p = palettes.find((x) => x.name === pal);
  const f = `sample-${i + 1}.svg`;
  writeFileSync(`${pics}/${f}`, landscape(p, w, h));
  return { d: i * 3 + 1, t, photos: [`/tg/photos/${f}`] };
});
make('photos', photoPosts);

// ── Text channels ───────────────────────────────────────────────────────
make('daily', [
  { d: 0, t: 'Small rule I started this month: no phone for the first hour after waking up.\n\nTwo weeks in, mornings feel twice as long — in a good way. #habits' },
  { d: 1, t: 'Reading tip that changed everything for me: write three sentences after every chapter. Not a summary — what *you* think. #books #reading' },
  { d: 2, t: 'Shipped a small feature today that nobody will notice. Those are my favourite kind. Good software is mostly invisible. #dev' },
  { d: 4, t: 'Altair is 16.7 light-years away. The light I saw from it tonight left the star when I was still in school.\n\nPerspective, delivered free every clear night. #thoughts' },
  { d: 5, t: 'Finished "Deep Work" again. Second read hits different when you actually have a job full of Slack pings. #books #read' },
  { d: 7, t: 'Three things that made today good:\n1. A long walk with no podcast\n2. Plov at my grandmother’s\n3. A bug that turned out to be a typo #gratitude' },
  { d: 9, t: 'Hot take: the best productivity system is the one you stop thinking about. #productivity' },
  { d: 11, t: 'Started learning Rust for real. The borrow checker and I are not friends yet, but we are on speaking terms. #learning #rust' },
  { d: 14, t: 'Wrote my first long post on the new site. It is easier to think in paragraphs than in tweets. #writing' },
  { d: 17, t: 'Note to self: when you are stuck, go outside. The answer is usually not on the screen. #thoughts' },
  { d: 21, t: 'Week recap: 2 books, 1 side project shipped, 0 hours of doom-scrolling. Proud of that last one. #weekly' },
  { d: 25, t: 'Every year I pick one word. 2026 was “depth”. Thinking about next year’s already. #reflection' },
]);

make('dev', [
  { d: 1, t: 'Altair site: the Telegram sync now downloads photos locally so links never break. Nightly GitHub Action, zero servers. #altair #astro' },
  { d: 3, t: 'Orbit v0.4 — added offline mode with a local SQLite cache. Startup is now under 200ms. #orbit #rust' },
  { d: 6, t: 'Rewrote the Lexicon parser from regex soup to a proper tokenizer. 3× faster, and I finally understand it. #lexicon' },
  { d: 9, t: 'Altair site: built a ⌘K command palette with full-text search, all static. Pagefind is magic. #altair' },
  { d: 13, t: 'Shelf bot hit 1,000 users this week. Didn’t expect a book-tracking bot to be this loved. #shelfbot #telegram' },
  { d: 18, t: 'Orbit: decided to drop Electron and go with Tauri. Binary went from 140MB to 9MB. #orbit' },
  { d: 24, t: 'Started a tiny side project: Lexicon — a vocabulary trainer that uses spaced repetition on words you actually read. #lexicon #idea' },
]);

make('gaming', [
  { d: 2, t: 'Outer Wilds: just had the moment where everything clicked. No spoilers — just play it knowing nothing. 10/10. #outerwilds' },
  { d: 8, t: 'Hollow Knight finally done. 47 hours, countless deaths, zero regrets. #hollowknight' },
  { d: 15, t: 'Unpopular opinion: the best games respect your time. Short and memorable beats long and forgettable. #thoughts' },
  { d: 22, t: 'Back to chess.com for the winter. Rating goal: 1600 by March. #chess' },
]);

make('edu', [
  { d: 1, t: 'Finished chapter 8 of the Rust Book — lifetimes. Wrote notes in my own words, which is the only way it sticks. #rust' },
  { d: 6, t: 'Free resource I keep recommending: CS50 by Harvard. Still the best intro to computer science out there. #cs50 #resources' },
  { d: 12, t: 'Learning method that works for me: learn → build something tiny → explain it to someone. #learning' },
  { d: 19, t: 'Started “Designing Data-Intensive Applications” study group. Chapter 1 discussion on Sunday. #ddia' },
  { d: 28, t: 'Passed the AWS Cloud Practitioner exam today. On to Solutions Architect next. #aws #certificate' },
]);

make('quotes', [
  { d: 1, h: 22, t: 'On being a beginner at many things\n\nPeople say “jack of all trades, master of none”. They forget how the line ends: “but oftentimes better than a master of one.” Learning chess made me a more patient programmer. Physics made me a better writer. Interests don’t compete, they compound. #essay #polymath' },
  { d: 6, h: 23, t: 'Late-night thought: the hardest part of learning anything is the week where you know enough to see how much you don’t know. Most people quit there. That week is the door. #thoughts' },
  { d: 15, h: 21, t: 'Why I write every day\n\nNot because I have something to say every day, but because writing is how I find out what I think. The days with nothing to say are the most useful. #essay' },
  { d: 0, t: 'What I cannot create, I do not understand.\n— Richard Feynman' },
  { d: 2, t: 'We suffer more often in imagination than in reality.\n— Seneca' },
  { d: 3, t: 'Simplicity is prerequisite for reliability.\n— Edsger W. Dijkstra' },
  { d: 5, t: 'The best way to predict the future is to invent it.\n— Alan Kay' },
  { d: 7, t: 'He who has a why to live can bear almost any how.\n— Friedrich Nietzsche' },
  { d: 9, t: 'Make it work, make it right, make it fast.\n— Kent Beck' },
  { d: 12, t: 'The impediment to action advances action. What stands in the way becomes the way.\n— Marcus Aurelius' },
  { d: 14, t: 'Talk is cheap. Show me the code.\n— Linus Torvalds' },
  { d: 17, t: 'The unexamined life is not worth living.\n— Socrates' },
  { d: 20, t: 'Not all those who wander are lost.\n— J.R.R. Tolkien' },
  { d: 23, t: 'Seek knowledge from the cradle to the grave.\n— Proverb' },
  { d: 26, t: 'Stay hungry. Stay foolish.\n— Stewart Brand' },
]);

make('library', [
  { d: 1, t: 'Finished “Gödel, Escher, Bach” part one. Strange loops are everywhere once you start looking: in music, in drawings, in my own code. #book #geb' },
  { d: 5, t: 'Paper of the week: “Attention Is All You Need” (Vaswani et al., 2017). Fifteen pages that changed a whole field. My notes are in the replies. #paper #ai' },
  { d: 10, t: 'Started “The Feynman Lectures on Physics”, volume 1. It’s free online, and it’s the best physics teaching I’ve read. #book #physics' },
  { d: 16, t: 'Paper: “A Mathematical Theory of Communication” by Shannon. Information theory began here, and it’s surprisingly readable. #paper #math' },
  { d: 24, t: 'Re-read “Meditations”. Short book, long shelf life. #book #philosophy' },
]);

console.log('Sample data written.');
