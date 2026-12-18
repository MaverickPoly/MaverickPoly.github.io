# Altair: a personal site that mirrors Telegram

A static personal website: writing, daily notes, projects, books, photos, quotes, games, learning and achievements. You write first in Telegram. Every night a GitHub Action copies new posts into this repo and redeploys the site. There's no backend.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # builds to dist/ and creates the search index
npm run preview    # serves the built site (search works here)
```

## Make it yours: edit these first

| What | Where |
|---|---|
| Name, tagline, location | `src/site.config.ts` |
| Social links (YouTube, GitHub, LinkedIn, Instagram…) | `src/site.config.ts` → `socials` |
| Telegram channels | `src/site.config.ts` → `channels` |
| Your photo | `public/avatar.jpg` |
| About text, /now page, "Currently" box | the admin panel → Pages (or `src/content/pages/`) |
| Domain | `astro.config.mjs` → `site`, and `site_url` in `public/admin/config.yml` |

## Adding content: three ways in

1. **Telegram**: post freely in your channels. The site picks it up automatically.
2. **The admin panel at `/admin/`**: forms for everything below, from your phone or laptop.
3. **Editing files directly**: in VS Code, or on github.com (press `.` in your repo to open the editor).

All three end up as files in this repo, so you can mix them however you like.

| Content | Folder (one file per entry) | Notes |
|---|---|---|
| Daily notes written on the site | `src/content/notes/` | Mixed into Altair Daily by date. Markdown, #hashtags work |
| Photos added on the site | `src/data/shots/` | Mixed into the Photos gallery by date |
| Long articles | `src/content/articles/` | title, date, tags, stage (`seedling`/`growing`/`evergreen`), draft |
| Books | `src/data/books/` | status `read`/`reading`/`want`, rating 1–5, review, favourite quote, optional cover |
| Projects | `src/data/projects/` | `tag` links the project to its dev log in Altair Lab |
| Achievements | `src/data/achievements/` | |
| Games | `src/data/games/` | |
| Courses | `src/data/learning/` | |
| Life timeline | `src/data/timeline/` | |
| Gear | `src/data/uses/` | |
| /now and About | `src/content/pages/` | `now.md` also holds the home page's "Currently" box |
| Uploaded images | `public/uploads/` | |

The sample posts in Daily and Photos disappear by themselves once your first real post appears.

## The admin panel (`/admin/`)

It's [Sveltia CMS](https://sveltiacms.app): a page that runs in your browser and saves straight to
your GitHub repo. There's no server and no database: every save is a commit, and GitHub Actions
redeploys the site in about a minute.

**One-time setup** (after the site is on GitHub):

1. In `public/admin/config.yml`, set `repo:` to your repo, e.g. `MaverickPoly/altair`, and
   `site_url` / `display_url` to your domain.
2. Open `https://<your-site>/admin/` and click **Sign In Using Access Token**. The dialog links to
   GitHub's token page with the right permissions already ticked. Create the token, paste it, done.
   It's kept in that browser only. Do this once per device.

Don't use the **Sign In with GitHub** button: it needs an extra login helper deployed to Cloudflare
(see "Authorization code flow" in Sveltia's GitHub backend docs). Add that later only if you want it.

**Trying it on your computer:** run `npm run dev`, open `http://localhost:4321/admin/index.html`
in Chrome or Edge, and choose **Work with Local Repository** (select this project folder). Saves go
to your local files, so you can preview them at `http://localhost:4321/` before pushing.

**Adding a field** to a form means editing two places: `public/admin/config.yml` (the form)
and `src/content.config.ts` (what the site accepts). Keep field names identical.

## How Telegram connects

| Channel (key in config) | Shows up on |
|---|---|
| Altair Daily (`daily`) | Home page, `/daily`, and the RSS feed. Telegraph links become full articles under `/writing`. |
| Altair Lab (`dev`) | `/projects`. A post tagged `#orbit` appears in the Orbit project's dev log. |
| Polymath Hub (`edu`) | `/learning` |
| Polymath Writes (`quotes`) | Posts ending in `— Author` go to `/quotes` and the footer. Other posts appear as short pieces on `/writing`. |
| Polymath Library (`library`) | `/books` |
| Polymath Plays (`gaming`) | `/play` |
| Polymath Captures (`photos`) | `/photos` and the photo strip on the home page |

### Connecting private channels (your setup)

Your channels are private, so a bot of your own reads them. You do this once:

1. **Create the bot.** In Telegram, message **@BotFather** → `/newbot` → pick any name. It replies with a **token**. Keep it secret: anyone who has it controls the bot.
2. **Add the bot to each of the 7 channels** as an administrator (Channel → Administrators → Add admin). It needs no permissions; turn them all off.
3. **Save the token locally.** Create a file named `.env` in this folder containing:
   ```
   TELEGRAM_BOT_TOKEN=123456:ABC-your-token
   ```
   `.env` is in `.gitignore`, so it never gets committed.
4. **Find your channel IDs.** Run:
   ```bash
   npm run sync:bot -- --discover
   ```
   Copy each `chatId` it prints into `src/site.config.ts`. (If a channel isn't listed, post anything in it and run the command again.)
5. **Import your history.** The bot only sees posts made *after* it joined. For everything before that, in **Telegram Desktop** open each channel → ⋮ → **Export chat history**, tick **Photos**, set Format to **Machine-readable JSON**, then run:
   ```bash
   npm run tg:import -- daily "/path/to/ChatExport_2026-12-18"
   ```
   Use the matching key for each channel: `daily`, `dev`, `edu`, `quotes`, `library`, `gaming`, `photos`. Running an import twice is safe.
6. **On GitHub**, add the token under the repo's **Settings → Secrets and variables → Actions → New repository secret**, named `TELEGRAM_BOT_TOKEN`.

From then on, the workflow collects new posts **every 6 hours**. Telegram holds a bot's new posts for 24 hours, so even a delayed run won't lose anything. Post edits are picked up too.

`npm run sync` runs both readers: public channels (if any have a `username`) and the bot. Each channel keeps showing sample posts until its first real post arrives.

Notes:
- Telegram doesn't give bots view counts, so private-channel posts show none.
- "Open in Telegram" links on private posts only work for people who have joined the channel.
- GitHub pauses scheduled workflows in repositories with no activity for 60 days. The sync commits count as activity, so this only matters if you stop posting for two months. If it happens, re-enable the workflow from the Actions tab.

## Deploy (free, GitHub Pages)

1. Push this folder to a new GitHub repo (branch `main`).
2. In the repo, open **Settings → Pages → Source** and choose **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` deploys on every push (including every save from the admin panel) and syncs Telegram every 6 hours. To sync right now, open **Actions → Sync & deploy → Run workflow**.
4. Set up the admin panel (see above).

For a custom domain, add it under Settings → Pages and set `site` in `astro.config.mjs`.
Cloudflare Pages and Netlify work too: build command `npm run sync && npm run build`, output folder `dist`.

## Keyboard

`⌘K` / `Ctrl K` or `/` opens the command palette, which searches every page and jumps anywhere.
