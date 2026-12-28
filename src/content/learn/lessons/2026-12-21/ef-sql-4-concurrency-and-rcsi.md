---
title: Concurrency and RCSI
track: ef-sql
date: 2026-12-24
week: 2026-12-21
order: 4
goal: you can stop lost updates with optimistic concurrency in EF Core, resolve conflicts deliberately, and know which SQL Server isolation settings decide whether readers block writers.
summary: Stop "last write wins" with rowversion tokens in EF Core, and learn how RCSI and SNAPSHOT keep readers from blocking writers.
minutes: 15
links:
  - title: Handling Concurrency Conflicts
    url: https://learn.microsoft.com/ef/core/saving/concurrency
    note: Tokens, rowversion and resolution strategies
  - title: Using Transactions
    url: https://learn.microsoft.com/ef/core/saving/transactions
    note: BeginTransaction, savepoints, isolation
  - title: Transaction locking and row versioning guide
    url: https://learn.microsoft.com/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide
    note: RCSI, SNAPSHOT and optimized locking
next:
  - Run the `sys.databases` query from this lesson against your dev and production databases.
  - Add a `[Timestamp]` column to one frequently edited entity.
  - In a test, open two `DbContext`s, update the same row from both, and assert that the second throws `DbUpdateConcurrencyException`.
---

## Why it matters

Two users edit the same order; the last write silently wins. This lesson covers optimistic concurrency in EF Core and the SQL Server isolation settings that decide whether readers block writers.

## Key ideas

- **Optimistic concurrency.** Mark a `byte[]` property with `[Timestamp]` or `IsRowVersion()`. EF adds `AND [Version] = @p` to every `UPDATE` and `DELETE`; zero rows affected throws `DbUpdateConcurrencyException`.
- **Resolve, don't just retry.** In the catch, `entry.GetDatabaseValuesAsync()` gives the current row. Decide: client wins, store wins, or merge and show the user.
- **RCSI.** With `READ_COMMITTED_SNAPSHOT ON`, reads use row versions and take no shared locks, so readers don't block writers. It's on by default in Azure SQL Database and off by default in SQL Server and Managed Instance.
- **SNAPSHOT vs RCSI.** RCSI gives statement-level consistency; `SNAPSHOT` gives transaction-level consistency and raises an update conflict if another transaction changed your row.
- **Version store.** Row versions live in `tempdb` (or in the user database with Accelerated Database Recovery). Long-running transactions keep versions alive, so watch its size.

## Example

```csharp
public class Order
{
    public int Id { get; set; }
    public decimal Total { get; set; }
    [Timestamp] public byte[] Version { get; set; } = default!;
}

try { await db.SaveChangesAsync(); }
catch (DbUpdateConcurrencyException ex)
{
    var entry = ex.Entries.Single();
    var dbValues = await entry.GetDatabaseValuesAsync();
    if (dbValues is null) { /* row was deleted */ return; }
    // store wins + reapply user intent, or surface a merge UI
    entry.OriginalValues.SetValues(dbValues);
}
```

Check the database setting:

```sql
SELECT name, is_read_committed_snapshot_on, snapshot_isolation_state_desc
FROM sys.databases WHERE name = DB_NAME();
```

## Try it (5 minutes)

Run the `sys.databases` query above against your dev database. Then add a `[Timestamp]` property to one entity, load the same row in two `DbContext` instances, change it in both, and call `SaveChangesAsync` on each. Watch the second one throw.
