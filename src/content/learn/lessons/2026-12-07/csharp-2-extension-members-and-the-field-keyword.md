---
title: Extension members and the field keyword
track: csharp
date: 2026-12-12
week: 2026-12-07
order: 2
goal: you can add properties, static members, operators and indexers to types you don't own, and you know the small C# 14 and 15 features that remove boilerplate.
summary: C# 14 extension blocks add properties, operators and static members to types you don't own; field removes hand-written backing fields.
minutes: 15
links:
  - title: "Tutorial: Explore extension members in C# 14 and C# 15"
    url: https://learn.microsoft.com/dotnet/csharp/whats-new/tutorials/extension-members
    note: Microsoft Learn, hands-on with Point, operators and indexers
  - title: The extension keyword
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/keywords/extension
    note: Language reference
  - title: "field: field-backed properties"
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/keywords/field
    note: Language reference
  - title: Collection expressions
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/operators/collection-expressions
    note: Including the new with(...) arguments
  - title: What's new in C# 14
    url: https://learn.microsoft.com/dotnet/csharp/whats-new/csharp-14
    note: Every C# 14 feature in one page
next:
  - Agree a team rule that new extensions use `extension` blocks and old ones migrate when touched.
  - Search your solution for `private string _` fields that only back one property, and try `field` instead.
---

## Why it matters

Classic extension methods (`this T x`) could only add instance methods. C# 14 and 15 lift that limit and add a handful of small features that remove everyday boilerplate.

## Extension blocks

C# 14 adds `extension` blocks inside a static class. A block names the receiver once and can hold methods, properties, operators and static members. C# 15 adds indexers.

```csharp
public static class EnumerableExtensions
{
    // instance-style members: called as sequence.IsEmpty
    extension<T>(IEnumerable<T> sequence)
    {
        public bool IsEmpty => !sequence.Any();
        public T this[int index] => sequence.ElementAt(index); // C# 15 extension indexer
    }

    // static-style members: called as IEnumerable<T>.None
    extension<T>(IEnumerable<T>)
    {
        public static IEnumerable<T> None => [];
    }
}

public static class PointExtensions
{
    extension(System.Drawing.Point)
    {
        public static System.Drawing.Point Origin => System.Drawing.Point.Empty;
        public static System.Drawing.Point operator +(System.Drawing.Point a, System.Drawing.Point b)
            => new(a.X + b.X, a.Y + b.Y);
    }
}
```

Both syntaxes compile to the same IL as classic extension methods, so callers can't tell the difference and you can migrate gradually. Extension members still can't add state: there are no extension fields or auto-properties.

## The `field` keyword

A field-backed property lets you add logic to one accessor without declaring the backing field yourself.

```csharp
public string Email
{
    get;
    set => field = value?.Trim().ToLowerInvariant()
                   ?? throw new ArgumentNullException(nameof(value));
}

public SqlConnection Connection => field ??= new SqlConnection(_cs); // lazy
```

Watch out in types that already have a member named `field`: inside an accessor the keyword wins. Use `@field` or `this.field` to reach the member.

## Small features worth knowing

- **Null-conditional assignment (C# 14):** `customer?.Order = GetOrder();` only assigns when `customer` isn't null; the right side isn't evaluated otherwise.
- **`nameof` on unbound generics (C# 14):** `nameof(List<>)` returns `"List"`.
- **Collection expression arguments (C# 15):** `HashSet<string> s = [with(StringComparer.OrdinalIgnoreCase), "a", "A"];` passes constructor arguments such as a comparer or capacity.
- **Labeled `break` / `continue` (C# 15):** `outer: for (…) { for (…) { if (done) break outer; } }` replaces flag variables and `goto`.

## Try it (5 minutes)

Take one of your existing `this`-style extension classes and move it into an `extension` block. Add one extension property that used to be a `GetX()` method. Then replace one hand-written backing field with `field`.
