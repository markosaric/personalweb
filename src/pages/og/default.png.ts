import type { APIRoute } from 'astro';
import { renderOgImage } from '../../lib/og';
import { profile } from '../../data/profile';

export const GET: APIRoute = async () =>
  new Response(
    await renderOgImage({
      kicker: 'Software Developer · Conference Speaker',
      title: profile.name,
      footer: 'Azure · DevOps · .NET · AI',
    }),
    { headers: { 'Content-Type': 'image/png' } },
  );
