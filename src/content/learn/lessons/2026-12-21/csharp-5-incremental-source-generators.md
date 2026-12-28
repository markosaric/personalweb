---
title: Incremental source generators
track: csharp
date: 2026-12-27
week: 2026-12-21
order: 5
goal: you understand how an incremental generator pipeline works and how `partial` properties, constructors and events give generators clean hooks.
summary: How incremental source generators replace reflection at compile time, and how C# 14 partial constructors and events give them hooks.
minutes: 15
links:
  - title: "The .NET Compiler Platform SDK: source generators"
    url: https://learn.microsoft.com/dotnet/csharp/roslyn-sdk/#source-generators
    note: Microsoft Learn
  - title: Incremental generators design doc
    url: https://github.com/dotnet/roslyn/blob/main/docs/features/incremental-generators.md
    note: dotnet/roslyn on GitHub
  - title: Incremental generators cookbook
    url: https://github.com/dotnet/roslyn/blob/main/docs/features/incremental-generators.cookbook.md
    note: Recipes and caching guidance
  - title: Partial members
    url: https://learn.microsoft.com/dotnet/csharp/language-reference/keywords/partial-member
    note: Language reference, including C# 14 constructors and events
next:
  - Find one reflection-heavy helper (mapping, `ToString`, validation) and sketch it as a generator input and output.
  - Switch one `new Regex(...)` to `[GeneratedRegex]` and one JSON hot path to a `JsonSerializerContext`.
---

## Why it matters

Source generators run inside the compiler and add C# code to your compilation. They replace runtime reflection with compile-time code, which is faster and trimming/AOT friendly. You already use them: `[GeneratedRegex]`, `System.Text.Json` source generation, `[LoggerMessage]` and the configuration binder.

## The incremental pipeline

An `IIncrementalGenerator` describes a pipeline of transformations. The compiler caches each step and re-runs only what changed, which keeps the IDE responsive. The rule of thumb: filter early with a cheap syntax predicate, and project to small, equatable models (records of strings) instead of passing symbols down the pipeline.

```csharp
[Generator]
public sealed class PropertyNamesGenerator : IIncrementalGenerator
{
    public void Initialize(IncrementalGeneratorInitializationContext ctx)
    {
        // 1. Cheap filter + small model: only classes marked [ListProperties]
        var models = ctx.SyntaxProvider.ForAttributeWithMetadataName(
            "Demo.ListPropertiesAttribute",
            predicate: static (node, _) => node is ClassDeclarationSyntax,
            transform: static (c, _) => new Model(
                c.TargetSymbol.ContainingNamespace.ToDisplayString(),
                c.TargetSymbol.Name,
                string.Join(", ", ((INamedTypeSymbol)c.TargetSymbol).GetMembers()
                    .OfType<IPropertySymbol>().Select(p => $"\"{p.Name}\""))));

        // 2. Emit source only when a model actually changed
        ctx.RegisterSourceOutput(models, static (spc, m) =>
            spc.AddSource($"{m.Name}.g.cs", $$"""
                namespace {{m.Ns}};
                partial class {{m.Name}}
                {
                    public static IReadOnlyList<string> PropertyNames { get; } = [{{m.Props}}];
                }
                """));
    }

    // Records of strings compare by value, so the pipeline can cache them
    private sealed record Model(string Ns, string Name, string Props);
}
```

## Partial members as hooks

Generators can only add code, never change yours, so `partial` members are the handshake: you declare, the generator implements. C# 13 added partial properties and indexers; C# 14 adds partial **instance constructors** and partial **events**.

```csharp
public partial class Customer
{
    [Notify] public partial string Name { get; set; }   // generator writes the body
    public partial Customer(string name);               // C# 14: generated constructor
    public partial event EventHandler? Changed;         // C# 14: generated add/remove
}
```

Only the implementing declaration of a partial constructor may have a `this(…)` or `base(…)` initializer, and a partial event's implementation must define both `add` and `remove`.

## Try it (5 minutes)

Add `<EmitCompilerGeneratedFiles>true</EmitCompilerGeneratedFiles>` to a project that uses `[GeneratedRegex]` or `[LoggerMessage]`, build it, and read the generated files under `obj/`. Seeing real generator output is the fastest way to learn the shape.
