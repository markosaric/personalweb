---
title: Async internals
track: csharp
date: 2026-12-22
week: 2026-12-21
order: 4
goal: you can explain what the compiler generates for `async`, choose between `Task` and `ValueTask`, and write cancellable async streams.
summary: What the compiler builds from async, when ValueTask is worth it, and how to write async streams that honour cancellation.
minutes: 15
links:
  - title: How Async/Await Really Works in C#
    url: https://devblogs.microsoft.com/dotnet/how-async-await-really-works/
    note: Stephen Toub, .NET Blog (long, the definitive deep dive)
  - title: Understanding the whys, whats and whens of ValueTask
    url: https://devblogs.microsoft.com/dotnet/understanding-the-whys-whats-and-whens-of-valuetask/
    note: Stephen Toub, .NET Blog
  - title: ConfigureAwait FAQ
    url: https://devblogs.microsoft.com/dotnet/configureawait-faq/
    note: .NET Blog
  - title: "Tutorial: Generate and consume async streams"
    url: https://learn.microsoft.com/dotnet/csharp/asynchronous-programming/generate-consume-asynchronous-stream
    note: Microsoft Learn
  - title: Cancellation in managed threads
    url: https://learn.microsoft.com/dotnet/standard/threading/cancellation-in-managed-threads
    note: Microsoft Learn
next:
  - Search your code for `.Result`, `.Wait()` and `async void`, and list each with a fix.
  - Check that every public async method accepts and forwards a `CancellationToken`.
---

## Why it matters

`async` looks like ordinary sequential code, but the compiler turns it into something quite different. Knowing what it generates explains when async is cheap, why blocking on it deadlocks, and when `ValueTask` is worth the extra rules.

## What `async` compiles to

The compiler rewrites an `async` method into a state machine struct. Each `await` becomes a checkpoint: if the awaited operation is already complete, execution continues synchronously; otherwise the state machine is boxed to the heap, a continuation is registered, and the thread is released. When the operation finishes, the continuation resumes at the saved state, on the captured `SynchronizationContext` if there is one.

Two consequences: an `async` method that usually completes synchronously is cheap, and blocking on async code (`.Result`, `.Wait()`) can deadlock where a single-threaded context is captured, and wastes a thread everywhere else.

## Task or ValueTask?

```csharp
// Hot path that is usually synchronous (cache hit): ValueTask avoids a Task allocation
public ValueTask<Product?> GetAsync(int id, CancellationToken ct = default)
{
    if (_cache.TryGetValue(id, out var p)) return ValueTask.FromResult<Product?>(p);
    return new ValueTask<Product?>(LoadAsync(id, ct));
}
```

- Default to `Task`. Use `ValueTask` only on hot paths that measurably complete synchronously.
- Await a `ValueTask` exactly once. Don't await it twice, call `.Result` before it completes, or await it concurrently; call `.AsTask()` if you need any of that.
- In library code, `ConfigureAwait(false)` avoids resuming on the caller's context. ASP.NET Core has no `SynchronizationContext`, so app code there rarely needs it.

## Async streams with cancellation

```csharp
public async IAsyncEnumerable<Order> ReadOrdersAsync(
    [EnumeratorCancellation] CancellationToken ct = default)
{
    string? token = null;
    do
    {
        var page = await _api.GetPageAsync(token, ct);
        foreach (var order in page.Items) yield return order;
        token = page.Next;
    } while (token is not null);
}

using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(30));
await foreach (var o in ReadOrdersAsync().WithCancellation(cts.Token))
    Console.WriteLine(o.Id);
```

`[EnumeratorCancellation]` lets the token passed through `WithCancellation` reach the iterator body. Always flow a `CancellationToken` through every async call; cancellation is cooperative and stops only where code checks it.

## Try it (5 minutes)

Write an async stream that yields a number every 200 ms. Consume it with a 1-second timeout via `CancellationTokenSource` and catch `OperationCanceledException`. Then remove `[EnumeratorCancellation]` and see what changes.
