---
title: Span, ArrayPool, Pipelines and BenchmarkDotNet
track: dotnet
date: 2026-12-18
week: 2026-12-14
order: 3
goal: you can remove hot-path allocations with spans, pooled buffers and System.IO.Pipelines, and prove the gain with BenchmarkDotNet.
summary: Cut hidden allocations on hot paths with Span, ArrayPool and System.IO.Pipelines, then prove the win with BenchmarkDotNet.
minutes: 15
links:
  - title: Memory<T> and Span<T> usage guidelines
    url: https://learn.microsoft.com/dotnet/standard/memory-and-spans/memory-t-usage-guidelines
    note: Microsoft Learn. Ownership and lifetime rules.
  - title: System.IO.Pipelines in .NET
    url: https://learn.microsoft.com/dotnet/standard/io/pipelines
    note: Microsoft Learn. Full walkthrough of the reader loop.
  - title: What's new in .NET 11 libraries
    url: https://learn.microsoft.com/dotnet/core/whats-new/dotnet-11/libraries
    note: Microsoft Learn. In-memory stream adapters, Pipelines contention and more.
  - title: BenchmarkDotNet overview
    url: https://benchmarkdotnet.org/articles/overview.html
    note: Official docs
next:
  - Run the `ParseBench` benchmark and record Mean and Allocated for both methods.
  - Find one hot path that calls `Substring`, `Split` or `ToArray` in a loop and rewrite it with spans.
  - Read the "Rules" section of the Memory<T> usage guidelines.
---

## Why it matters

Garbage collection is cheap per object and expensive in aggregate. On hot paths, allocations you never see (substrings, split arrays, temporary buffers) become GC pauses and lost throughput. These tools remove them, and BenchmarkDotNet proves it.

## `Span<T>` and `Memory<T>`

`Span<T>` is a window over contiguous memory (an array, a string, a `stackalloc` buffer or native memory) with no copy. It is a `ref struct`, so it lives only on the stack: it cannot be a field of a class, be boxed, or cross an `await`. When you need to store the window or use it across `await`, use `Memory<T>` and call `.Span` at the point of use.

```csharp
// Sum "1,2,3,..." without allocating a single string or array.
public static class Csv
{
    public static int SumCsv(ReadOnlySpan<char> line)
    {
        int sum = 0;
        foreach (Range r in line.Split(','))   // MemoryExtensions.Split, .NET 9+
            sum += int.Parse(line[r]);
        return sum;
    }
}
```

## Renting instead of allocating

```csharp
byte[] buffer = ArrayPool<byte>.Shared.Rent(64 * 1024);   // may be larger than asked
try
{
    int read = await stream.ReadAsync(buffer.AsMemory(0, 64 * 1024), ct);
    Process(buffer.AsSpan(0, read));
}
finally
{
    ArrayPool<byte>.Shared.Return(buffer);   // never touch it after this line
}
```

For small, fixed-size scratch space, `Span<byte> tmp = stackalloc byte[256];` avoids the heap entirely. Keep `stackalloc` small and bounded.

## System.IO.Pipelines for streaming parsers

Pipelines manage buffers for you and hand you a `ReadOnlySequence<byte>` that may span several segments. You tell the reader how much you consumed and how much you examined, so partial messages are kept for the next read. Kestrel is built on it, and .NET 11 reduced lock contention in it under high fan-in.

```csharp
PipeReader reader = PipeReader.Create(stream);
while (true)
{
    ReadResult result = await reader.ReadAsync(ct);
    ReadOnlySequence<byte> buffer = result.Buffer;

    while (TryReadLine(ref buffer, out ReadOnlySequence<byte> line))
        ProcessLine(line);

    reader.AdvanceTo(buffer.Start, buffer.End);   // consumed, examined
    if (result.IsCompleted) break;
}
await reader.CompleteAsync();

static bool TryReadLine(ref ReadOnlySequence<byte> buffer, out ReadOnlySequence<byte> line)
{
    SequencePosition? pos = buffer.PositionOf((byte)'\n');
    if (pos is null) { line = default; return false; }
    line = buffer.Slice(0, pos.Value);
    buffer = buffer.Slice(buffer.GetPosition(1, pos.Value));
    return true;
}
```

New in .NET 11: `ReadOnlySequenceStream` exposes a `ReadOnlySequence<byte>` as a `Stream` without flattening it, which helps when a parsed frame must go to a stream-only API.

## Measure, don't guess

```csharp
// dotnet add package BenchmarkDotNet ; dotnet run -c Release
using BenchmarkDotNet.Attributes;
using BenchmarkDotNet.Running;

BenchmarkRunner.Run<ParseBench>();   // top-level statements come before type declarations

[MemoryDiagnoser]
public class ParseBench
{
    private const string Line = "1,2,3,4,5,6,7,8,9,10";

    [Benchmark(Baseline = true)]
    public int StringSplit() => Line.Split(',').Sum(int.Parse);

    [Benchmark]
    public int SpanSplit() => Csv.SumCsv(Line);
}
```

Look at the **Allocated** column first. Zero bytes on the span version is the win; the time column follows.

## Try it (5 minutes)

Put the `Csv` class and the benchmark above in a new console app, run it with `dotnet run -c Release`, and compare the Allocated column for the two methods.
