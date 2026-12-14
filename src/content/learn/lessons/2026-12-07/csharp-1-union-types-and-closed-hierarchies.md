---
title: Union types and closed hierarchies
track: csharp
date: 2026-12-07
week: 2026-12-07
order: 1
goal: 'you can model "exactly one of these" values so the compiler proves every `switch` handles every case.'
summary: C# 15 unions and the closed modifier let the compiler check that every switch handles every case, with no defensive default arm.
minutes: 15
links:
  - title: Union types (C# reference)
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/builtin-types/union
    note: Microsoft Learn, the full rules for conversions, patterns, nullability and custom unions
  - title: The closed modifier
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/keywords/closed
    note: Microsoft Learn reference
  - title: "Pattern matching: patterns reference"
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/operators/patterns
    note: Includes closed hierarchy patterns
  - title: What's new in C# 15
    url: https://learn.microsoft.com/dotnet/csharp/whats-new/csharp-15
    note: Overview of every C# 15 feature
  - title: Unions feature specification
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/proposals/csharp-15.0/unions
    note: For the deep details
next:
  - Find one place that returns a status enum plus nullable payloads, and sketch it as a `union`.
  - Look for abstract base classes used only for pattern matching, and note which could become `closed`.
---

## Why it matters

Most business code has closed sets of outcomes: a payment is authorised, declined or pending; a parse returns a value or an error. Before C# 15 you modelled that with an abstract base class or a marker interface, and every `switch` needed a defensive `_ => throw` arm. Add a new case later and nothing warns you. C# 15 gives you two tools that close the set so the compiler can check exhaustiveness.

## Union types

A `union` composes existing types into a closed list of *case types*. Each case type converts implicitly to the union, and a `switch` that handles every case needs no discard arm.

```csharp
public record class Approved(string AuthCode);
public record class Declined(string Reason);
public record class Pending(DateTimeOffset RetryAt);

public union PaymentResult(Approved, Declined, Pending);

PaymentResult result = new Declined("Insufficient funds"); // implicit conversion

string message = result switch
{
    Approved a => $"Paid ({a.AuthCode})",
    Declined d => $"Declined: {d.Reason}",
    Pending p  => $"Retry at {p.RetryAt:t}",
    null       => "No result",   // default(PaymentResult) holds null
};
```

Under the hood the compiler turns a `union` declaration into a `struct` marked `[Union]` that implements `IUnion`, with one constructor per case type and a `Value` property of type `object?`. Type patterns test the *contents* (`Value`), not the union itself. Value-type cases such as `int` are boxed in the generated form; if that matters, you can write a custom union with the non-boxing `HasValue` / `TryGetValue` pattern.

## Closed hierarchies

When the cases share data or behaviour, inheritance still fits. The new `closed` modifier says a class can only be derived from inside its own assembly, so the compiler knows every direct descendant.

```csharp
public closed record class Shape;
public record class Circle(double R) : Shape;
public record class Rect(double W, double H) : Shape;

double Area(Shape s) => s switch
{
    Circle c => Math.PI * c.R * c.R,
    Rect r   => r.W * r.H,
    // no default arm: every direct descendant is handled
};
```

A `closed` class is implicitly abstract and can't be `sealed` or `static`. Exhaustiveness is not transitive: mark intermediate classes `closed` too if you want the check to reach deeper levels.

## Union or closed hierarchy?

- **Union** when the cases are unrelated types you already have (for example `union IntOrString(int, string)`, or a `Result` of a value and an `Exception`).
- **Closed hierarchy** when the cases share members, need reference semantics, or are naturally one family.
- Prefer a `null` arm over a `_` arm. A discard silently swallows any case you add later, which defeats the point.

## Try it (5 minutes)

Create a console app with `dotnet new console -f net11.0`. Model `union LoadResult(Loaded, NotFound, Forbidden)`, write a `switch` over it, then add a fourth case type and watch the compiler warn you at the `switch`.
