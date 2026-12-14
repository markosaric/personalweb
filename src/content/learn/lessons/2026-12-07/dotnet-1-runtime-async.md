---
title: Runtime async
track: dotnet
date: 2026-12-08
week: 2026-12-07
order: 1
goal: you can explain what changed under `await` in .NET 11, turn Runtime Async on or off per project, and read the cleaner stack traces it produces.
summary: In .NET 11 the runtime, not the compiler, suspends and resumes async methods. What that changes for stack traces, allocations and profilers.
minutes: 15
links:
  - title: "What's new in the .NET 11 runtime: Runtime Async"
    url: https://learn.microsoft.com/dotnet/core/whats-new/dotnet-11/runtime#runtime-async
    note: Microsoft Learn. The stack trace comparison, NativeAOT support and performance changes.
  - title: What's new in .NET 11
    url: https://learn.microsoft.com/dotnet/core/whats-new/dotnet-11/overview
    note: Microsoft Learn. The full release overview to skim.
  - title: How Async/Await Really Works in C#
    url: https://devblogs.microsoft.com/dotnet/how-async-await-really-works/
    note: Stephen Toub, .NET Blog. The definitive long read on the state machine model.
  - title: Asynchronous programming with async and await
    url: https://learn.microsoft.com/dotnet/csharp/asynchronous-programming/
    note: Microsoft Learn. Core language reference.
next:
  - Run the stack trace sample with and without `runtime-async=on` and keep both outputs side by side.
  - Search one of your services for `.Result` and `.Wait()`, and list every hit with a plan to remove it.
  - Read the first half of Stephen Toub's article, up to "Async/await under the covers".
---

## Why it matters

For 13 years the C# compiler turned every `async` method into a hidden state machine class. In .NET 11 the runtime itself can suspend and resume methods. Knowing both models explains your stack traces, your allocations and your profiler output.

## The old model in one paragraph

When you write `async Task FooAsync()`, the compiler emits a struct that implements `IAsyncStateMachine`. Each `await` becomes a numbered state. If the awaited task is already complete, execution continues synchronously (the fast path). If not, the state machine is boxed onto the heap, a continuation is registered, and `ExecutionContext` (which carries `AsyncLocal<T>` values) is captured so it can be restored when the method resumes. That is why a live stack trace shows `AsyncMethodBuilderCore.Start` frames between your methods.

## What Runtime Async does instead

With Runtime Async, the compiler emits ordinary-looking methods marked as async to the runtime, and the JIT handles suspension. The visible effects are:

- **Cleaner live stack traces.** Microsoft's own sample drops from 13 frames to 5, showing only the real call chain. Debuggers and profilers see your methods, not builder plumbing.
- **Lower overhead.** Continuations are reused, unchanged locals are not saved, and hot async methods now go through tiered compilation like sync code.
- **Cheaper context flow.** In .NET 11 a continuation skips capturing and restoring `ExecutionContext` when no ambient state (such as `AsyncLocal<T>`) is in use. This applies to `Task`, `ValueTask` and the runtime-async path.
- **The base class libraries already use it.** The .NET 11 runtime libraries are compiled with `runtime-async=on`, so you get some of the benefit even before you change your own project.

## Turning it on

```xml
<PropertyGroup>
  <TargetFramework>net11.0</TargetFramework>
  <!-- Opt in to runtime-native async for this project -->
  <Features>runtime-async=on</Features>
</PropertyGroup>

<!-- To opt a project out explicitly -->
<PropertyGroup>
  <UseRuntimeAsync>false</UseRuntimeAsync>
</PropertyGroup>
```

A `net11.0` project no longer needs `EnablePreviewFeatures` for this. The old `DOTNET_RuntimeAsync` environment variable has been removed.

## Rules that still apply

- **Never block on async** (`.Result`, `.Wait()`, `GetAwaiter().GetResult()`) on a request path. Runtime Async changes the mechanics, not thread-pool starvation.
- **`ConfigureAwait(false)` in libraries** is still the guidance. It skips the captured `SynchronizationContext`, which matters for UI and legacy hosts.
- **`ValueTask` is for hot paths that usually complete synchronously.** Await it once, never twice, and do not store it.
- **`AsyncLocal<T>` has a cost.** The new ExecutionContext opt-out only helps when nothing ambient is flowing, so keep ambient state small.

## Try it (5 minutes)

```csharp
using System.Diagnostics;

await OuterAsync();

static async Task OuterAsync()  { await Task.Yield(); await MiddleAsync(); }
static async Task MiddleAsync() { await Task.Yield(); await InnerAsync(); }
static async Task InnerAsync()
{
    await Task.Yield();
    Console.WriteLine(new StackTrace(fNeedFileInfo: true));
}
```

Run it once with the `Features` line and once without. Count the frames.
