import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { renderOgImage } from '../../../lib/og';
import { profile } from '../../../data/profile';

export const getStaticPaths = (async () => {
  const articles = await getCollection('articles', ({ data }) => !data.draft);
  return articles.map((article) => ({ params: { slug: article.id }, props: { article } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ article: CollectionEntry<'articles'> }> = async ({ props }) => {
  const { title, tag } = props.article.data;
  return new Response(await renderOgImage({ kicker: tag, title, footer: `Article by ${profile.name}` }), {
    headers: { 'Content-Type': 'image/png' },
  });
};
