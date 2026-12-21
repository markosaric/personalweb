---
title: ExecuteUpdate and ExecuteDelete
track: ef-sql
date: 2026-12-19
week: 2026-12-14
order: 3
goal: you can replace load-and-save loops with single set-based UPDATE and DELETE statements, and you know what those APIs skip, such as tracking, concurrency tokens and transactions.
summary: "Set-based writes in EF Core: ExecuteUpdate and ExecuteDelete send one statement instead of loading thousands of rows to change one column."
minutes: 15
links:
  - title: ExecuteUpdate and ExecuteDelete
    url: https://learn.microsoft.com/ef/core/saving/execute-insert-update-delete
    note: Full reference with limitations
  - title: Efficient Updating
    url: https://learn.microsoft.com/ef/core/performance/efficient-updating
    note: Batching and the salary-raise example
  - title: What's New in EF Core 10
    url: https://learn.microsoft.com/ef/core/what-is-new/ef-core-10.0/whatsnew
    note: ExecuteUpdate for JSON columns
next:
  - Find one loop-and-save in your code (a cleanup job, a status flip, a soft delete).
  - Rewrite it with `ExecuteUpdateAsync` or `ExecuteDeleteAsync`, and wrap it in a transaction if it touches two tables.
  - Measure the duration on realistic row counts before and after.
---

## Why it matters

Loading 50,000 rows to change one column is the most expensive way to write. EF Core's bulk APIs translate LINQ into a single `UPDATE` or `DELETE`, skipping materialization and change tracking entirely.

## Key ideas

- **The classic anti-pattern.** `foreach (var e in db.Employees) e.Salary += 1000; SaveChanges()` loads every row, snapshots it, then sends one `UPDATE` per row (batched, but still per row).
- **The set-based version.** `ExecuteUpdateAsync(s => s.SetProperty(e => e.Salary, e => e.Salary + 1000))` sends one statement and moves no data to the client.
- **Know the limits.** They execute immediately (not on `SaveChanges`), don't update tracked entities, don't apply concurrency tokens for you, and target a single table. That means TPT hierarchies fail, and several calls are not in one transaction unless you open one.
- **JSON columns (EF 10).** With complex types mapped via `ToJson()`, `ExecuteUpdate` can set properties inside the JSON. On SQL Server 2025 this uses the native `json` type's `modify` method.
- **Inserts.** There is no `ExecuteInsert`. For large loads, use `SaveChanges` batching or drop to `SqlBulkCopy`.

## Example

```csharp
await using var tx = await db.Database.BeginTransactionAsync();

// Delete dependents first (FK order), tagged for diagnostics
await db.Posts
    .Where(p => p.Blog.IsArchived)
    .TagWith("Archive cleanup: posts")
    .ExecuteDeleteAsync();

// Update with your own concurrency guard
var n = await db.Accounts
    .Where(a => a.Id == id && a.Version == expectedVersion)
    .ExecuteUpdateAsync(s => s
        .SetProperty(a => a.Balance, a => a.Balance - amount)
        .SetProperty(a => a.UpdatedAt, DateTime.UtcNow));
if (n == 0) throw new DbUpdateConcurrencyException("Stale");

await tx.CommitAsync();
```

## Try it (5 minutes)

With `LogTo(Console.WriteLine, LogLevel.Information)` on, raise a column for every row in a small test table twice: once with a `foreach` and `SaveChanges`, once with `ExecuteUpdateAsync`. Compare the SQL each sends and the number of statements.
