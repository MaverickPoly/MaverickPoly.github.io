---
title: How this site mirrors my Telegram channels
description: A static site, no backend, and a nightly robot that turns Telegram posts into a permanent archive.
date: 2026-12-16
tags: [dev, astro, telegram]
stage: evergreen
featured: true
---

I write first in Telegram. It's where I'm fast, and where the people who follow me already are. But a channel is a stream — things flow past and disappear. I wanted a place where everything stays.

## The idea

Every public Telegram channel has a web preview at `t.me/s/<channel>`. That page is plain HTML. So once a night, a GitHub Action:

1. Opens each of my channels' preview pages.
2. Reads the new posts — text, photos, hashtags, dates.
3. Saves them as JSON files in the site's repository, and downloads the photos.
4. Rebuilds the site and deploys it.

No servers. No database. If GitHub disappeared tomorrow, I'd still have every post as a plain file.

## Hashtags are the glue

A post tagged `#orbit` in my IT channel shows up on the Orbit project page as a dev-log entry. Quotes from the quotes channel rotate in the footer. Photos become a gallery.

```js
// the whole idea, in one line
const devlog = posts.filter((p) => p.hashtags.includes(project.tag));
```

## The stack

- **Astro** for the site — fast, content-first, almost no JavaScript.
- **Pagefind** for search — an index built at deploy time, searched in the browser.
- **GitHub Actions** for the nightly sync.

The whole thing costs nothing to run.
