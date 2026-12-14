---
title: Generic Host, DI and options validation
track: dotnet
date: 2026-12-13
week: 2026-12-07
order: 2
goal: you can pick the right service lifetime, catch captive dependencies, choose between implementations with keyed services, and make bad configuration fail at startup.
summary: Service lifetimes, captive dependencies, keyed services and options that fail at startup, the three usual sources of .NET wiring bugs.
minutes: 15
links:
  - title: .NET Generic Host
    url: https://learn.microsoft.com/dotnet/core/extensions/generic-host
    note: Microsoft Learn
  - title: .NET dependency injection
    url: https://learn.microsoft.com/dotnet/core/extensions/dependency-injection/overview
    note: Microsoft Learn. Lifetimes, scope validation and keyed services.
  - title: Dependency injection guidelines
    url: https://learn.microsoft.com/dotnet/core/extensions/dependency-injection/guidelines
    note: Microsoft Learn. Captive dependencies, disposal and anti-patterns.
  - title: Options pattern in .NET
    url: https://learn.microsoft.com/dotnet/core/extensions/options
    note: Microsoft Learn
  - title: Compile-time options validation source generation
    url: https://learn.microsoft.com/dotnet/core/extensions/options-validation-generator
    note: Microsoft Learn
next:
  - Enable `ValidateScopes` and `ValidateOnBuild` in your integration test host and fix anything it reports.
  - Pick one options class in a real project and add `ValidateOnStart()` with at least two rules.
  - Find one hand-written factory or `switch` that picks an implementation and sketch it as keyed services.
---

## Why it matters

Most production bugs in .NET wiring come from three places: the wrong service lifetime, two implementations fighting over one interface, and configuration that is wrong but only fails at 3 a.m. This lesson closes all three.

## One host for everything

Web apps, workers and console tools all build on the Generic Host. `Host.CreateApplicationBuilder(args)` gives you configuration (JSON, environment variables, command line, user secrets in Development), logging and a DI container in one object, with the same shape as `WebApplication.CreateBuilder`.

## Lifetimes and the captive dependency

- **Singleton:** one instance for the app. Must be thread safe.
- **Scoped:** one per scope (one per HTTP request in ASP.NET Core). Typical for `DbContext`.
- **Transient:** new instance every resolve.

A **captive dependency** is a longer-lived service holding a shorter-lived one, such as a singleton that takes a `DbContext` in its constructor. The scoped object silently becomes a singleton and leaks state across requests. Scope validation catches it when the provider is built. It is on by default in Development; turn it on everywhere in tests:

```csharp
HostApplicationBuilder builder = Host.CreateApplicationBuilder(args);

builder.ConfigureContainer(new DefaultServiceProviderFactory(new ServiceProviderOptions
{
    ValidateScopes = true,   // throws if a singleton captures a scoped service
    ValidateOnBuild = true   // throws at startup if a registration can't be constructed
}));
```

If a singleton genuinely needs scoped work (a background service using EF Core, for example), inject `IServiceScopeFactory` and create a scope per unit of work.

## Keyed services

Since .NET 8 you can register several implementations of one interface under different keys and pick one at the injection site, with no factory class:

```csharp
builder.Services.AddKeyedSingleton<IMessageWriter, MemoryMessageWriter>("memory");
builder.Services.AddKeyedSingleton<IMessageWriter, QueueMessageWriter>("queue");

public sealed class OrderNotifier([FromKeyedServices("queue")] IMessageWriter writer)
{
    public Task NotifyAsync(Order o) => writer.WriteAsync($"Order {o.Id} placed");
}
```

Two behaviours to know: since .NET 9 a missing keyed registration throws instead of quietly falling back to the non-keyed service, and since .NET 10 resolving a single service with `KeyedService.AnyKey` throws.

## Options with validation that fails at startup

```csharp
public sealed class PaymentOptions
{
    [Required, Url] public string Endpoint { get; set; } = "";
    [Range(1, 60)]  public int TimeoutSeconds { get; set; } = 10;
}

builder.Services.AddOptions<PaymentOptions>()
    .BindConfiguration("Payment")
    .ValidateDataAnnotations()
    .ValidateOnStart();          // bad config stops the app at boot, not on first request
```

For trimming and Native AOT, replace reflection-based data annotations with the compile-time validator:

```csharp
[OptionsValidator]
public partial class PaymentOptionsValidator : IValidateOptions<PaymentOptions> { }

builder.Services.AddSingleton<IValidateOptions<PaymentOptions>, PaymentOptionsValidator>();
```

Then pick the right reader: `IOptions<T>` (read once, singleton-safe), `IOptionsSnapshot<T>` (re-read per scope), or `IOptionsMonitor<T>` (live value plus change notifications, singleton-safe).

## Try it (5 minutes)

In a worker or console app, register a singleton that takes a scoped service in its constructor and build the host with `ValidateScopes = true`. Read the exception, then fix it with `IServiceScopeFactory`. Finally, set `Payment:TimeoutSeconds` to `0` and watch `ValidateOnStart()` stop the app at boot.
