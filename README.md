# Altair: a personal site

A static personal website: writing, daily notes, projects, books, photos, quotes, games, learning
and achievements. Everything is edited from a small admin panel at `/admin/` and saved as plain
files in this repo. There's no backend and no database.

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
| Social links and Telegram contact | `src/site.config.ts` → `socials` |
| Your photo | `public/avatar.jpg` |
| About text, /now page, "Currently" box | the admin panel → Pages (or `src/content/pages/`) |
| Domain | `astro.config.mjs` → `site`, and `site_url` in `public/admin/config.yml` |

## Adding content: two ways in

1. **The admin panel at `/admin/`**: forms for everything below, from your phone or laptop.
2. **Editing files directly**: in VS Code, or on github.com (press `.` in your repo to open the editor).

Both end up as files in this repo, so you can mix them however you like.

| Content | Folder (one file per entry) | Notes |
|---|---|---|
| Daily notes | `src/content/notes/` | Markdown; #hashtags become filters on /daily |
| Photos | `src/data/shots/` | The gallery on /photos |
| Quotes | `src/data/quotes/` | /quotes, plus a random one in the footer of every page |
| Long articles | `src/content/articles/` | title, date, tags, stage (`seedling`/`growing`/`evergreen`), draft |
| Books | `src/data/books/` | status `read`/`reading`/`want`, rating 1–5, review, favourite quote, optional cover |
| Projects | `src/data/projects/` | |
| Achievements | `src/data/achievements/` | |
| Games | `src/data/games/` | |
| Courses | `src/data/learning/` | |
| Life timeline | `src/data/timeline/` | |
| Gear | `src/data/uses/` | |
| /now and About | `src/content/pages/` | `now.md` also holds the home page's "Currently" box |
| Uploaded images | `public/uploads/` | |

Any section can be empty: its page says so, and the home page hides it.

## The admin panel (`/admin/`)

It's [Sveltia CMS](https://sveltiacms.app): a page that runs in your browser and saves straight to
your GitHub repo. Every save is a commit, and GitHub Actions redeploys the site in about a minute.

**Signing in:** open `https://maverickpoly.github.io/admin/` and click **Sign In Using Access
Token**. The dialog links to GitHub's token page with the right permissions already ticked. Create
the token, paste it, done. It's kept in that browser only, so do this once per device.

Don't use the **Sign In with GitHub** button: it needs an extra login helper deployed to Cloudflare
(see "Authorization code flow" in Sveltia's GitHub backend docs). Add that later only if you want it.

**Trying it on your computer:** run `npm run dev`, open `http://localhost:4321/admin/index.html`
in Chrome or Edge, and choose **Work with Local Repository** (select this project folder). Saves go
to your local files, so you can preview them at `http://localhost:4321/` before pushing.

**Adding a field** to a form means editing two places: `public/admin/config.yml` (the form)
and `src/content.config.ts` (what the site accepts). Keep field names identical.

## Deploy (free, GitHub Pages)

The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`,
including every save from the admin panel. To redeploy by hand: **Actions → Deploy → Run workflow**.

Always `git pull` before editing on your computer: the admin panel commits to GitHub, so your
local copy falls behind.

For a custom domain, add it under **Settings → Pages** and set `site` in `astro.config.mjs`.

## Keyboard

`⌘K` / `Ctrl K` or `/` opens the command palette, which searches every page and jumps anywhere.
