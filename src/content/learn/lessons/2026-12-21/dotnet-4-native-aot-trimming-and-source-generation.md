---
title: Native AOT, trimming and source generation
track: dotnet
date: 2026-12-23
week: 2026-12-21
order: 4
goal: you can decide when Native AOT is worth it, publish an app with it, fix trimming and AOT warnings, and use the JSON and logging source generators instead of reflection.
summary: Native AOT gives fast startup and small memory, if everything is known at build time. Source generators for JSON and logging make that work.
minutes: 15
links:
  - title: Native AOT deployment overview
    url: https://learn.microsoft.com/dotnet/core/deploying/native-aot/
    note: Limitations and platform support
  - title: ASP.NET Core support for Native AOT
    url: https://learn.microsoft.com/aspnet/core/fundamentals/native-aot
    note: Which features are compatible
  - title: Prepare .NET libraries for trimming
    url: https://learn.microsoft.com/dotnet/core/deploying/trimming/prepare-libraries-for-trimming
    note: Fixing IL2xxx warnings
  - title: Source generation in System.Text.Json
    url: https://learn.microsoft.com/dotnet/standard/serialization/system-text-json/source-generation
    note: Microsoft Learn
  - title: Compile-time logging source generation
    url: https://learn.microsoft.com/dotnet/core/extensions/logging/source-generation
    note: Microsoft Learn
next:
  - Add `<IsAotCompatible>true</IsAotCompatible>` to one of your libraries and list the warnings it raises.
  - Convert the three most frequent log calls in a service to `[LoggerMessage]`.
---

## Why it matters

Native AOT compiles your app to a single native executable: fast startup, small memory footprint, no JIT. The price is that everything must be knowable at build time. Source generators are how modern .NET pays that price without giving up convenience.

## When AOT is worth it

- Serverless functions, CLI tools and scale-to-zero containers where startup time is billed or felt.
- Dense container hosting, where lower working set means more instances per node.
- Not worth it when you depend on heavy runtime reflection, dynamic proxies or plug-in loading (`Assembly.LoadFrom`), which AOT doesn't support.

## Turning it on

```xml
<PropertyGroup>
  <PublishAot>true</PublishAot>
  <!-- In class libraries: enables trim, AOT and single-file analyzers -->
  <IsAotCompatible>true</IsAotCompatible>
</PropertyGroup>
```

```bash
dotnet publish -c Release -r linux-x64
```

Treat every `IL2xxx` (trimming) and `IL3xxx` (AOT) warning as a bug: each one is a place that can fail at runtime. Annotate with `[RequiresUnreferencedCode]`, `[RequiresDynamicCode]` or `[DynamicallyAccessedMembers]` to move the warning to callers that can do something about it.

## JSON without reflection

```csharp
public sealed record Order(int Id, decimal Amount);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Order))]
[JsonSerializable(typeof(List<Order>))]
internal partial class AppJsonContext : JsonSerializerContext { }

string json = JsonSerializer.Serialize(order, AppJsonContext.Default.Order);

// In a Minimal API app (use WebApplication.CreateSlimBuilder for AOT):
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.TypeInfoResolverChain.Insert(0, AppJsonContext.Default));
```

## Logging without boxing

```csharp
public static partial class Log
{
    [LoggerMessage(Level = LogLevel.Information,
                   Message = "Order {OrderId} placed for {Amount}")]
    public static partial void OrderPlaced(ILogger logger, int orderId, decimal amount);
}

Log.OrderPlaced(logger, order.Id, order.Amount);
```

The generator parses the template at build time, checks the level before doing any work, and avoids boxing the arguments. It is faster than `logger.LogInformation(...)` with or without AOT, so use it on every hot path.

## What .NET 11 adds

Native AOT now routes interface calls through a shared, patchable dispatch helper, which shrinks call sites and speeds up interface-heavy code. Runtime Async also works under Native AOT and ReadyToRun.

## Try it (5 minutes)

Create a project with `dotnet new webapiaot`, publish it, and compare the binary size and startup time against a normal framework-dependent publish of the same app.
