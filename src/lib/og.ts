import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

// Share cards (og:image) are drawn at build time: text on the site's dark
// background, no photo. 1200×630 is the size LinkedIn, X and Facebook expect.
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));

// Latin-ext is a separate family that the card falls back to, so "Š" and "ć" render too.
const fonts = [
  { name: 'Inter', weight: 400 as const, data: font('inter', 'inter-latin-400-normal.woff') },
  { name: 'Inter Ext', weight: 400 as const, data: font('inter', 'inter-latin-ext-400-normal.woff') },
  { name: 'Space Grotesk', weight: 700 as const, data: font('space-grotesk', 'space-grotesk-latin-700-normal.woff') },
  { name: 'Space Grotesk Ext', weight: 700 as const, data: font('space-grotesk', 'space-grotesk-latin-ext-700-normal.woff') },
];

// The homepage hero photo, cropped to the card and embedded as a data URI.
// Resolved from the project root: this file is bundled before it runs.
const PHOTO = 'src/assets/photos/header.jpg';
let photo: Promise<string> | undefined;
const background = () =>
  (photo ??= sharp(readFileSync(PHOTO))
    .resize(OG_WIDTH, OG_HEIGHT, { fit: 'cover' })
    .jpeg({ quality: 80 })
    .toBuffer()
    .then((b) => `data:image/jpeg;base64,${b.toString('base64')}`));

const INTER = 'Inter, "Inter Ext"';
const SPACE = '"Space Grotesk", "Space Grotesk Ext"';

const C = { bg: '#0b1220', text: '#f1f5f9', muted: '#a3b1c6', accent: '#2f6feb', link: '#60a5fa', line: '#24324d' };

type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

interface Card {
  /** Small line above the title, e.g. an article's tag. */
  kicker: string;
  title: string;
  /** Line at the bottom left. */
  footer: string;
}

export async function renderOgImage({ kicker, title, footer }: Card): Promise<ArrayBuffer> {
  const bg = await background();
  const size = title.length > 70 ? 56 : title.length > 40 ? 66 : 80;
  const content = h(
    'div',
    {
      position: 'absolute',
      top: 0,
      left: 0,
      // Satori sizes boxes without padding and border, so subtract them here.
      width: OG_WIDTH - 2 * 80 - 16,
      height: OG_HEIGHT - 2 * 64,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 80px',
      // Same scrim as the hero: solid on the text side, the photo showing through on the right.
      backgroundImage: 'linear-gradient(90deg, rgba(11,18,32,0.95) 0%, rgba(11,18,32,0.86) 55%, rgba(11,18,32,0.6) 100%)',
      borderLeft: `16px solid ${C.accent}`,
      fontFamily: INTER,
      color: C.text,
    },
    [
      h('div', { display: 'flex', fontFamily: SPACE, fontSize: 36, fontWeight: 700 }, [
        h('span', {}, 'marko'),
        h('span', { color: C.accent }, '.'),
        h('span', {}, 'saric'),
      ]),
      h('div', { display: 'flex', flexDirection: 'column' }, [
        h('div', { fontSize: 26, color: C.link, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 20 }, kicker),
        h('div', { fontFamily: SPACE, fontSize: size, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1 }, title),
      ]),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `2px solid ${C.line}`, paddingTop: 28, fontSize: 26, color: C.muted }, [
        h('span', {}, footer),
        h('span', { color: C.text }, 'msaric.eu'),
      ]),
    ],
  );
  const tree = h('div', { display: 'flex', position: 'relative', width: OG_WIDTH, height: OG_HEIGHT, backgroundColor: C.bg }, [
    { type: 'img', props: { src: bg, width: OG_WIDTH, height: OG_HEIGHT, style: { position: 'absolute', top: 0, left: 0 } } },
    content,
  ]);
  const svg = await satori(tree as never, { width: OG_WIDTH, height: OG_HEIGHT, fonts });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
}
