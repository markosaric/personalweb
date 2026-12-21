---
title: Service Bus
track: azure
date: 2026-12-20
week: 2026-12-14
order: 3
goal: you can build Service Bus consumers that survive retries and restarts, using peek-lock settlement, dead-letter queues, duplicate detection, sessions and idempotent handlers.
summary: "Reliable Service Bus messaging: peek-lock, dead-letter queues, duplicate detection, sessions and idempotent consumers."
minutes: 15
links:
  - title: Prevent message loss and duplicate processing in Service Bus
    url: https://learn.microsoft.com/azure/service-bus-messaging/service-bus-message-loss-and-duplicates
    note: Microsoft Learn
  - title: Service Bus dead-letter queues
    url: https://learn.microsoft.com/azure/service-bus-messaging/service-bus-dead-letter-queues
    note: Microsoft Learn
  - title: Duplicate detection
    url: https://learn.microsoft.com/azure/service-bus-messaging/duplicate-detection
    note: Microsoft Learn
  - title: Message sessions
    url: https://learn.microsoft.com/azure/service-bus-messaging/message-sessions
    note: Microsoft Learn
  - title: Architecture best practices for Azure Service Bus
    url: https://learn.microsoft.com/azure/well-architected/service-guides/azure-service-bus
    note: Azure Well-Architected Framework
next:
  - Check the dead-letter count of one real queue or subscription you own.
  - Read the `DeadLetterReason` of a few messages and note the top cause.
  - Add an Azure Monitor alert on dead-lettered message count above zero.
---

## Why it matters

Service Bus delivers *at least once*. Reliability comes from combining broker features with consumers that tolerate the same message twice. Four features matter most: peek-lock settlement, dead-letter queues, duplicate detection and sessions.

## Key ideas

- **Peek-lock:** complete a message only after your work succeeds; abandon or dead-letter it deliberately on failure. Receive-and-delete loses the message if the consumer crashes.
- **Dead-letter queue (DLQ):** every queue and subscription has one. Messages land there after `MaxDeliveryCount`, on TTL expiry (if enabled) or when you dead-letter them. They stay until someone removes them, so the DLQ needs an owner and an alert.
- **Duplicate detection** (Standard and Premium) drops a resend with the same `MessageId` inside a time window. Make the id come from the business operation, for example `order-12345/payment`, not a fresh GUID per retry.
- **Idempotent consumers.** Duplicate detection protects the *send* side only. Lock loss or a restart can still redeliver, so consumers must be idempotent (key writes on `MessageId`).
- **Sessions** give FIFO per `SessionId` (for example per customer) while different sessions run in parallel.

## Example

```csharp
// Sender: stable MessageId + SessionId per order
await sender.SendMessageAsync(new ServiceBusMessage(BinaryData.FromObjectAsJson(evt))
{
    MessageId = $"order-{evt.OrderId}/{evt.Step}",
    SessionId = evt.CustomerId
});

// Receiver: session processor, explicit settlement
var processor = client.CreateSessionProcessor("orders", new ServiceBusSessionProcessorOptions
{
    AutoCompleteMessages = false,
    MaxConcurrentSessions = 8
});
processor.ProcessMessageAsync += async args =>
{
    var evt = args.Message.Body.ToObjectFromJson<OrderEvent>();
    if (!Validate(evt))
    {
        await args.DeadLetterMessageAsync(args.Message, "ValidationFailed", "Missing total");
        return;
    }
    if (await store.AlreadyHandledAsync(args.Message.MessageId)) { await args.CompleteMessageAsync(args.Message); return; }
    await HandleAsync(evt);
    await store.MarkHandledAsync(args.Message.MessageId);
    await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += e => { logger.LogError(e.Exception, "SB error"); return Task.CompletedTask; };
await processor.StartProcessingAsync();
```

## Pitfalls

- Large prefetch counts lock more messages than you can finish before the lock expires, which causes redeliveries that look like "duplicates from nowhere".

## Try it (5 minutes)

On a Standard namespace, create a queue with duplicate detection on. Send the same message twice with the same `MessageId` and check that the queue holds one. Then receive it, dead-letter it with a reason, and find it with its `DeadLetterReason` in Service Bus Explorer in the portal.
