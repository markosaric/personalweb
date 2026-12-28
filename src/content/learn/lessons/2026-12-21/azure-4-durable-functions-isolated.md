---
title: Durable Functions (isolated)
track: azure
date: 2026-12-25
week: 2026-12-21
order: 4
goal: you can write a deterministic Durable Functions orchestration on the isolated worker that fans out to activities, fans back in and retries failures.
summary: Long-running workflows as plain C# on the isolated worker. Replay, determinism, fan-out/fan-in and retries in Durable Functions.
minutes: 15
links:
  - title: Fan-out/fan-in pattern
    url: https://learn.microsoft.com/azure/durable-task/common/durable-task-fan-in-fan-out
    note: Microsoft Learn
  - title: Orchestrator function code constraints
    url: https://learn.microsoft.com/azure/durable-task/common/durable-task-code-constraints
    note: Microsoft Learn
  - title: Handle errors and retries in orchestrations
    url: https://learn.microsoft.com/azure/durable-task/common/durable-task-error-handling
    note: Microsoft Learn
  - title: Guide for running C# Azure Functions in the isolated worker model
    url: https://learn.microsoft.com/azure/azure-functions/dotnet-isolated-process-guide
    note: Microsoft Learn
  - title: Migrate .NET apps from in-process to the isolated worker model
    url: https://learn.microsoft.com/azure/azure-functions/migrate-dotnet-to-isolated-model
    note: Microsoft Learn
next:
  - Create an isolated Durable Functions project with `func init --worker-runtime dotnet-isolated`.
  - Implement the fan-out sample from this lesson over five fake items and run it locally.
  - Make one activity fail and watch the retry policy and the status endpoint.
---

## Why it matters

Durable Functions lets you write long-running, stateful workflows as ordinary C#. An **orchestrator** calls **activities**; the framework checkpoints after each await and replays the orchestrator from history after a restart. Note the timing: support for the .NET **in-process model ended on 10 November 2026**, so new and existing apps should be on the isolated worker model.

## Key ideas

- **Replay means determinism.** Orchestrator code must not do I/O, call `DateTime.UtcNow`, `Guid.NewGuid()` or random numbers. Use `context.CurrentUtcDateTime` and push all side effects into activities.
- **Fan-out/fan-in:** start many activity tasks without awaiting each one, then `await Task.WhenAll`. Fan-out spreads across machines; fan-in runs in one orchestrator instance, so split huge batches into sub-orchestrations.
- With `Task.WhenAll`, `await` rethrows only the first failure. Inspect the returned task's `Exception` to see all of them, and use retry options on activity calls.
- **Other patterns to know:** function chaining, async HTTP API (status endpoint), monitor (durable timers), human interaction (external events) and durable entities.

## Example

```csharp
// dotnet add package Microsoft.Azure.Functions.Worker.Extensions.DurableTask
[Function(nameof(ResizeAll))]
public static async Task<long> ResizeAll([OrchestrationTrigger] TaskOrchestrationContext ctx)
{
    string[] blobs = await ctx.CallActivityAsync<string[]>(nameof(ListBlobs), "uploads");

    var retry = TaskOptions.FromRetryPolicy(new RetryPolicy(3, TimeSpan.FromSeconds(5)));
    var tasks = blobs.Select(b => ctx.CallActivityAsync<long>(nameof(Resize), b, retry));
    long[] sizes = await Task.WhenAll(tasks);          // fan-in

    return sizes.Sum();
}

[Function(nameof(Resize))]
public static async Task<long> Resize([ActivityTrigger] string blobName, FunctionContext fc)
{
    // I/O belongs here, never in the orchestrator
    return await ImageService.ResizeAsync(blobName);
}
```

## Pitfall

Changing orchestrator code while instances are in flight breaks replay. Version orchestrations (new name or version) instead of editing logic under running instances.

## Try it (5 minutes)

Run the sample locally over five fake blob names, start an orchestration over HTTP, and open the status endpoint the starter returns. Watch the instance move from `Running` to `Completed` and check the output sum.
