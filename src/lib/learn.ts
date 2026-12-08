import { getCollection, type CollectionEntry } from 'astro:content';

export type Track = CollectionEntry<'learnTracks'>;
export type Lesson = CollectionEntry<'lessons'>;

export interface Week {
  /** Monday of the release week. */
  week: Date;
  lessons: Lesson[];
}

const DAY = { timeZone: 'UTC' } as const;

/** "7 Dec 2026" */
export const formatWeek = (d: Date) => d.toLocaleDateString('en-GB', { ...DAY, day: 'numeric', month: 'short', year: 'numeric' });

/** "Mon 7 Dec" */
export const formatDay = (d: Date) => d.toLocaleDateString('en-GB', { ...DAY, weekday: 'short', day: 'numeric', month: 'short' });

/** Escapes plain front matter text and turns `backticks` into <code>, for set:html. */
export const inlineCode = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/`([^`]+)`/g, '<code>$1</code>');

export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Inline style that gives an element its track colour as --c, in both colour schemes. */
export const trackStyle = (track: Track) => `--c-light:${track.data.color.light};--c-dark:${track.data.color.dark}`;

/**
 * The lesson's URL segment: its file name without the "<track>-<n>-" prefix,
 * e.g. lessons/2026-12-07/csharp-1-union-types.md → "union-types".
 */
export function lessonSlug(lesson: Lesson): string {
  const file = lesson.id.split('/').pop() ?? lesson.id;
  return file.replace(new RegExp(`^${lesson.data.track.id}-\\d+-`), '');
}

export const lessonUrl = (lesson: Lesson) => `/learn/${lesson.data.track.id}/${lessonSlug(lesson)}/`;
export const trackUrl = (track: Track | string) => `/learn/${typeof track === 'string' ? track : track.id}/`;

const byDate = (a: Lesson, b: Lesson) => a.data.date.valueOf() - b.data.date.valueOf() || a.id.localeCompare(b.id);

/** Tracks in card order. */
export async function getTracks(): Promise<Track[]> {
  return (await getCollection('learnTracks')).sort((a, b) => a.data.order - b.data.order);
}

/** Published lessons, oldest first. */
export async function getLessons(): Promise<Lesson[]> {
  return (await getCollection('lessons', ({ data }) => !data.draft)).sort(byDate);
}

/** Lessons grouped by release week, newest week first; lessons inside a week oldest first. */
export function groupByWeek(lessons: Lesson[]): Week[] {
  const weeks = new Map<number, Lesson[]>();
  for (const l of lessons) {
    const key = l.data.week.valueOf();
    weeks.set(key, [...(weeks.get(key) ?? []), l]);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => b - a)
    .map(([key, ls]) => ({ week: new Date(key), lessons: ls.sort(byDate) }));
}

/** Everything the Deep Dives pages and the homepage band need, in one call. */
export async function getLearn() {
  const [tracks, lessons] = await Promise.all([getTracks(), getLessons()]);
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const lessonsByTrack = new Map(tracks.map((t) => [t.id, lessons.filter((l) => l.data.track.id === t.id)]));
  const weeks = groupByWeek(lessons);
  return { tracks, lessons, trackById, lessonsByTrack, weeks, latest: weeks[0] };
}
