import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { channelPosts } from '../lib/content';
import { site } from '../site.config';

export async function GET(context) {
  const articles = await getCollection('articles', ({ data }) => !data.draft);
  const daily = await channelPosts('daily');
  const items = [
    ...articles.map((a) => ({ title: a.data.title, description: a.data.description ?? '', pubDate: a.data.date, link: `/writing/${a.id}/` })),
    ...daily.map((d) => ({
      title: d.text.split('\n')[0].replace(/^#+\s*/, '').slice(0, 90),
      description: d.html,
      pubDate: d.date,
      link: `/daily/${d.slug}/`,
    })),
  ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf()).slice(0, 60);
  return rss({ title: `${site.brand} — ${site.fullName}`, description: site.description, site: context.site, items });
}
