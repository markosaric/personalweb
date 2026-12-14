---
title: Query shape
track: ef-sql
date: 2026-12-09
week: 2026-12-07
order: 1
goal: you can read a LINQ query and predict the SQL it sends and the memory it costs, then fix it with no-tracking, projections or split queries.
summary: "Tracking, projections and the cartesian explosion: most EF Core performance problems are decided before SQL Server sees the query."
minutes: 15
links:
  - title: Efficient Querying
    url: https://learn.microsoft.com/ef/core/performance/efficient-querying
    note: Projection, cartesian explosion, buffering vs streaming, tracking benchmark
  - title: Single vs. Split Queries
    url: https://learn.microsoft.com/ef/core/querying/single-split-queries
    note: When to split and the ordering warning
  - title: Tracking vs. No-Tracking Queries
    url: https://learn.microsoft.com/ef/core/querying/tracking
    note: Identity resolution and tracking in projections
  - title: What's New in EF Core 11
    url: https://learn.microsoft.com/ef/core/what-is-new/ef-core-11.0/whatsnew
    note: Better SQL for to-one joins
next:
  - Turn on `LogTo(Console.WriteLine, LogLevel.Information)`, run your heaviest list endpoint, and count the rows SQL Server returns against the rows you display.
  - If the ratio is above 10:1, rewrite the query as a projection or a split query and compare the time.
---

## Why it matters

Most EF Core performance problems are decided before SQL Server sees the query: by what you load, how much of it, and whether EF has to track it. This lesson is about reading a LINQ query and predicting the SQL and the memory it will cost.

## Key ideas

- **Tracking costs real time.** A tracked query snapshots every entity so `SaveChanges` can diff it later. Microsoft's own benchmark (10 blogs × 20 posts) shows `AsNoTracking` about 30% faster with about 40% less allocation. For read-only endpoints, make no-tracking the default with `UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking)` and opt in with `AsTracking()`.
- **Projections beat Includes.** `Select(b => new { b.Id, b.Url })` loads only two columns and tracks nothing, because no entity instance is materialized. Returning an entity inside an anonymous type still tracks it.
- **Cartesian explosion.** `Include(b => b.Posts).Include(b => b.Tags)` is a single JOINed query, so each blog row repeats for every post × tag combination. `AsSplitQuery()` sends one query per collection instead.
- **Split queries have trade-offs.** Extra round trips, no consistency guarantee across them, and results are buffered unless MARS is on. With `Skip`/`Take` on EF before 10, ordering must be fully unique or split queries can return wrong data.
- **EF Core 11 bonus.** Split queries no longer add needless joins to reference navigations, and redundant keys are removed from `ORDER BY`. Microsoft measured 29% (split) and 22% (single) improvements in simple scenarios.

## Example

```csharp
// 1. Read-only list: project, don't track
var rows = await db.Blogs
    .Where(b => b.Rating >= 4)
    .Select(b => new BlogRow(b.Id, b.Url, b.Posts.Count))
    .ToListAsync();

// 2. Two collections: avoid the cartesian product
var blogs = await db.Blogs
    .Include(b => b.Posts)
    .Include(b => b.Tags)
    .AsSplitQuery()
    .OrderBy(b => b.Id)          // unique ordering
    .ToListAsync();

// 3. Make no-tracking the default for a read-model context
options.UseSqlServer(cs)
       .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking);
```

## Try it (5 minutes)

Add `LogTo(Console.WriteLine, LogLevel.Information)` to a `DbContext` you own and run one query with two `Include` calls. Read the SQL it logs, then add `AsSplitQuery()` and compare the statements and the row counts.
