---
title: Span and ref structs
track: csharp
date: 2026-12-17
week: 2026-12-14
order: 3
goal: you know when to reach for `Span<T>` versus `Memory<T>`, why a `ref struct` can't live on the heap, and what C# 14 and 15 changed.
summary: Span<T> slices memory with no copies or allocations. Why it is a ref struct, when to use Memory<T>, and what C# 14 and 15 changed.
minutes: 15
links:
  - title: Memory- and span-related types
    url: https://learn.microsoft.com/dotnet/standard/memory-and-spans/
    note: Microsoft Learn overview
  - title: Memory<T> and Span<T> usage guidelines
    url: https://learn.microsoft.com/dotnet/standard/memory-and-spans/memory-t-usage-guidelines
    note: Ownership and lifetime rules
  - title: ref structure types
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/builtin-types/ref-struct
    note: The compiler rules behind spans
  - title: stackalloc expression
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/operators/stackalloc
    note: Language reference
  - title: "C# 14: implicit span conversions"
    url: https://learn.microsoft.com/dotnet/csharp/whats-new/csharp-14#implicit-span-conversions
    note: What changed in overload resolution
  - title: Unsafe code and the updated memory safety model
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/unsafe-code
    note: C# 15 preview rules
next:
  - Profile one hot endpoint or parser and list its top three allocation sites.
  - Replace one `Substring` chain with span slicing and measure the difference.
---

## Why it matters

`Span<T>` is a typed window over contiguous memory: an array, a slice of a string, a `stackalloc` buffer or native memory. Slicing a span creates no copy and no allocation. That is why parsers, serializers and ASP.NET Core's hot paths are built on spans.

## The idea

```csharp
static int SumCsv(ReadOnlySpan<char> line)
{
    int total = 0;
    foreach (Range r in line.Split(','))          // span-based split, no string[] allocated
        total += int.Parse(line[r]);              // parse straight from the slice
    return total;
}

Span<byte> buffer = stackalloc byte[256];         // stack memory, no GC
int written = Encoding.UTF8.GetBytes("hello", buffer);
ReadOnlySpan<byte> payload = buffer[..written];
```

## Why spans are ref structs

`Span<T>` is a `ref struct`, which means it can only live on the stack. It can't be a field of a class, be boxed, be captured by a lambda, or cross an `await`. The compiler enforces these rules so a span can never outlive the memory it points to. The `scoped` keyword narrows a parameter's lifetime further, and since C# 13 generics can accept ref structs with `where T : allows ref struct`.

When you need to keep a buffer across an `await` or store it in a field, use `Memory<T>` or `ReadOnlyMemory<T>` and call `.Span` at the point of use.

## What C# 14 and 15 changed

- **Implicit span conversions (C# 14):** arrays convert implicitly to `Span<T>` and `ReadOnlySpan<T>`, and `Span<T>` to `ReadOnlySpan<T>`, including as the receiver of extension methods and in generic inference. Span overloads now get picked more often, so APIs "just work" faster.
- **Lambda parameter modifiers (C# 14):** `(scoped ref x) => …` without spelling out types.
- **Memory safety preview (C# 15):** a multi-release effort ties `unsafe` to operations that actually dereference memory. With `LangVersion` set to `preview`, taking an address or using `fixed` no longer needs an `unsafe` block, but `*p` still does.

## Pitfalls

- Large `stackalloc` can overflow the stack. Keep it small (a few hundred bytes) and fall back to `ArrayPool<T>.Shared.Rent` for bigger buffers.
- Always return rented arrays in a `finally`, and never use them after returning.
- Measure before and after with BenchmarkDotNet and `[MemoryDiagnoser]`; not every allocation matters.

## Try it (5 minutes)

Write a method that counts words in a `string` using `Split`, then rewrite it with `ReadOnlySpan<char>` and `IndexOfAny`. If you have BenchmarkDotNet handy, compare allocated bytes.
