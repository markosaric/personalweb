import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Articles are Markdown files in src/content/articles/. The homepage shows the
// three newest; the section and its menu link stay hidden until one exists.
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    tag: z.string(),
    date: z.coerce.date(),
    /** Set when an article is meaningfully revised; shown and used for search engines. */
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

// Talks live in src/content/talks/: one Markdown file per talk.

// Sessions offered to conferences and meetups, shown as cards.
const talkOffers = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/talks/offers' }),
  schema: z.object({
    title: z.string(),
    tag: z.string(),
    blurb: z.string(),
    /** Card position, lowest first. */
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

// Talks already given. Sorted newest year first; within a year, lower `order`
// comes first. Files are named <year>-<event>.md.
const pastTalks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/talks/past' }),
  schema: z.object({
    title: z.string(),
    event: z.string(),
    year: z.number().int(),
    order: z.number().default(0),
    /** How many sessions this entry stands for, when one entry covers several events. */
    sessions: z.number().int().positive().default(1),
    slides: z.url().optional(),
    video: z.url().optional(),
  }),
});

// Booked talks. Shown under "Upcoming talks" until their date passes; after
// that the next build lists them under past talks. Files are named
// <year>-<event>.md, the same as past talks.
const upcomingTalks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/talks/upcoming' }),
  schema: z.object({
    title: z.string(),
    event: z.string(),
    date: z.coerce.date(),
    city: z.string().optional(),
    url: z.url().optional(),
  }),
});

// Deep Dives (/learn/). Five permanent tracks, one file each in
// src/content/learn/tracks/ (the file name is the track's URL segment).
const learnTracks = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/learn/tracks' }),
  schema: z.object({
    title: z.string(),
    /** Short label for tags and chips, e.g. "C#". */
    short: z.string(),
    blurb: z.string(),
    /** Track colour for stripes and tags, one value per colour scheme. */
    color: z.object({ light: z.string(), dark: z.string() }),
    /** Card position, lowest first. */
    order: z.number().int(),
  }),
});

// One lesson per file: src/content/learn/lessons/<week>/<track>-<n>-<slug>.md.
// The page lives at /learn/<track>/<slug>/, so the week and number never
// reach the URL. Lessons go public in weekly batches; `week` is the Monday of
// the week a lesson is released in (it can be later than `date` when a lesson
// was finished late).
const lessons = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/learn/lessons' }),
  schema: z.object({
    title: z.string(),
    track: reference('learnTracks'),
    /** The lesson's day in the study plan. */
    date: z.coerce.date(),
    /** Monday of the release week. */
    week: z.coerce.date(),
    /** Lesson number within its track's monthly cycle (1 to 6). */
    order: z.number().int().optional(),
    /** The "By the end, you can ..." line, without "By the end". */
    goal: z.string(),
    /** One or two sentences for cards and the meta description. */
    summary: z.string(),
    minutes: z.number().int().default(15),
    /** "Read more" links, rendered as a list under the lesson. */
    links: z.array(z.object({ title: z.string(), url: z.url(), note: z.string().optional() })).default([]),
    /** "Try this in your codebase" steps, rendered as a box at the end. */
    next: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { articles, talkOffers, pastTalks, upcomingTalks, learnTracks, lessons };
