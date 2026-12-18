// ─────────────────────────────────────────────────────────────
//  The one file to edit first. Everything personal lives here.
// ─────────────────────────────────────────────────────────────

export const site = {
  brand: 'Altair',                      // Logo, tab titles, footer signature
  name: 'Axmadjon',                     // Shown in the hero: "Hi, I'm Axmadjon."
  fullName: 'Axmadjon Axmedov',
  handle: 'Maverick',                   // Also known as…
  role: 'Student · developer · polymath in progress',
  motto: 'Perspicacity & indefatigability.',
  tagline:
    'A student who can’t pick just one thing. I write code, read papers, play chess, take pictures and write it all down, every day, in public.',
  location: 'Tashkent, Uzbekistan',
  email: 'axmadjon2808@gmail.com',
  avatar: '/avatar.jpg',
  url: 'https://maverickpoly.github.io',
  description: 'Axmadjon Axmedov (Maverick) writes here about code, math, physics, chess, books, games and everyday life.',

  // "Currently reading / building / …" now lives in src/content/pages/now.md (editable in /admin)
};

// Social links. Leave a url empty ('') to hide it.
export const socials = [
  { id: 'github', label: 'GitHub', url: 'https://github.com/MaverickPoly' },
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@AltaireDev' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/axmadjon-axmedov-41a24a397/' },
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/polymath_iss/' },
  { id: 'devto', label: 'Dev.to', url: 'https://dev.to/altair_dev' },
  { id: 'chess', label: 'Chess.com', url: 'https://www.chess.com/member/polymath_iss' },
  { id: 'duolingo', label: 'Duolingo', url: 'https://www.duolingo.com/profile/MaverickPoly' },
  { id: 'email', label: 'Email', url: 'mailto:axmadjon2808@gmail.com' },
] as const;

// Your Telegram channels.
//  - `invite`   the link people click to join (works for private channels).
//  - `chatId`   for PRIVATE channels: the channel's ID (like -1001234567890).
//               Your bot reads new posts with it. Find all IDs at once with
//               `npm run sync:bot -- --discover`. (If left empty, posts are
//               matched by the channel's exact title.)
//  - `username` for PUBLIC channels only: the name after t.me/. Public channels
//               are read from https://t.me/s/<username> with no bot needed.
// A channel with no synced posts yet shows sample posts.
export const channels = {
  daily:    { username: '', chatId: '', invite: 'https://t.me/+-Vhw44mKvIphNTJi', title: 'Altair Daily',      blurb: 'Everyday life, one note at a time.' },
  dev:      { username: '', chatId: '', invite: 'https://t.me/+vEsN6rnxzKplNzEy', title: 'Altair Lab',        blurb: 'Code, tech, AI, projects and experiments.' },
  edu:      { username: '', chatId: '', invite: 'https://t.me/+sazgLaJJzMdkYmUy', title: 'Polymath Hub',      blurb: 'Math, physics, computer science and chess.' },
  quotes:   { username: '', chatId: '', invite: 'https://t.me/+8h7m8uneUM8xMzNi', title: 'Polymath Writes',   blurb: 'Thoughts, quotes and essays.' },
  library:  { username: '', chatId: '', invite: 'https://t.me/+rE8XBo4RDNw0MTAy', title: 'Polymath Library',  blurb: 'Books and papers.' },
  gaming:   { username: '', chatId: '', invite: 'https://t.me/+4cjER7bkxKc0ZjYy', title: 'Polymath Plays',    blurb: 'Games and distractions.' },
  photos:   { username: '', chatId: '', invite: 'https://t.me/+HD00GMAcvN9kMjli', title: 'Polymath Captures', blurb: 'Pictures and photography.' },
} as const;

/** Where a "follow this channel" button should point. */
export const channelUrl = (c: { username: string; invite: string }) =>
  c.username ? `https://t.me/${c.username}` : c.invite || '';

export type ChannelKey = keyof typeof channels;

export const nav = [
  { href: '/writing', label: 'Writing' },
  { href: '/daily', label: 'Daily' },
  { href: '/projects', label: 'Projects' },
  { href: '/books', label: 'Books' },
  { href: '/photos', label: 'Photos' },
];

export const moreNav = [
  { href: '/about', label: 'About', hint: 'Story & timeline' },
  { href: '/achievements', label: 'Achievements', hint: 'Awards & certificates' },
  { href: '/quotes', label: 'Quotes', hint: 'Lines worth keeping' },
  { href: '/play', label: 'Play', hint: 'Games I play' },
  { href: '/learning', label: 'Learning', hint: 'What I study' },
  { href: '/now', label: 'Now', hint: 'What I’m focused on' },
  { href: '/uses', label: 'Uses', hint: 'Gear & tools' },
  { href: '/links', label: 'Links', hint: 'Every channel & social' },
  { href: '/colophon', label: 'Colophon', hint: 'How this site is made' },
];
