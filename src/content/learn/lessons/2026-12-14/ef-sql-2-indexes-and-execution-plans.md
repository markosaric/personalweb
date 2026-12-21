---
title: Indexes and execution plans
track: ef-sql
date: 2026-12-14
week: 2026-12-14
order: 2
goal: you can read seeks, scans and key lookups in an execution plan, write SARGable predicates, and model covering and filtered indexes from EF Core.
summary: "Seeks, key lookups and SARGable predicates: EF Core writes the SQL, but your indexes decide whether SQL Server reads 40 pages or 40,000."
minutes: 15
links:
  - title: Index architecture and design guide
    url: https://learn.microsoft.com/sql/relational-databases/sql-server-index-design-guide
    note: Covering, included and filtered indexes; SARGability
  - title: Display an actual execution plan
    url: https://learn.microsoft.com/sql/relational-databases/performance/display-an-actual-execution-plan
    note: How to capture and read the real plan
  - title: "EF Core: Indexes"
    url: https://learn.microsoft.com/ef/core/modeling/indexes
    note: HasIndex, uniqueness, filters, included columns
next:
  - Take your slowest query, capture its actual plan with `SET STATISTICS IO ON`, and note the logical reads.
  - Add one covering index with `IncludeProperties` in a migration, run the query again, and record the before and after reads.
---

## Why it matters

EF Core writes the SQL; the index design decides whether SQL Server reads 40 pages or 40,000. This lesson covers the three plan operators that matter most and how to model covering indexes from EF.

## Key ideas

- **Seek vs scan.** An Index Seek navigates the B-tree to the rows you asked for; a Scan reads the whole index or table. A scan on a small table is fine. A scan with a predicate on a large table is your first suspect.
- **Key Lookup.** The nonclustered index found the rows but lacks columns your `SELECT` needs, so SQL Server goes back to the clustered index for each row. A covering index puts filter columns in the key and the rest in `INCLUDE`.
- **SARGable predicates.** A predicate is index-friendly when the column stands alone: `WHERE Created >= @from`, not `WHERE YEAR(Created) = 2026`. Functions, implicit conversions and leading-wildcard `LIKE` push SQL Server to scan.
- **Watch EF translations.** `p.PublishedOn.Year < 2022` becomes `DATEPART(year, …)`, which is not SARGable. Rewrite it as a date range. EF Core 11 strips no-op `CAST`s that used to block index use on value-converted columns.
- **Don't over-index.** Every index slows `INSERT`, `UPDATE` and `DELETE`. Check `sys.dm_db_index_usage_stats` and drop indexes nothing reads.

## Example

```csharp
// EF Core model: covering, filtered index on SQL Server
modelBuilder.Entity<Order>()
    .HasIndex(o => new { o.CustomerId, o.CreatedAt })
    .IncludeProperties(o => new { o.Total, o.Status })
    .HasFilter("[DeletedAt] IS NULL");

// Non-SARGable: DATEPART on the column forces a scan
var slow = db.Orders.Where(o => o.CreatedAt.Year == 2026);

// SARGable: a range on the bare column can seek
var fast = db.Orders.Where(o => o.CreatedAt >= new DateTime(2026, 1, 1)
                             && o.CreatedAt <  new DateTime(2027, 1, 1));
```

In SSMS, press Ctrl+M to include the actual plan, then compare logical reads before and after a change:

```sql
SET STATISTICS IO ON;
```

## Try it (5 minutes)

Run one query with `WHERE YEAR(CreatedAt) = 2026` and the same query as a date range, both with the actual plan on and `SET STATISTICS IO ON`. Compare the operators (Scan or Seek) and the logical reads.
