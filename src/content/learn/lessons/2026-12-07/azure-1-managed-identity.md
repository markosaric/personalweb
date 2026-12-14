---
title: Managed identity
track: azure
date: 2026-12-10
week: 2026-12-07
order: 1
goal: you can connect a .NET app to Azure services without secrets, using managed identity in Azure and your developer login locally.
summary: Passwordless .NET apps on Azure with managed identity, DefaultAzureCredential locally and a specific credential in production.
minutes: 15
links:
  - title: Passwordless connections for Azure services
    url: https://learn.microsoft.com/azure/developer/intro/passwordless-overview
    note: Microsoft Learn
  - title: Authenticate Azure-hosted .NET apps with a user-assigned managed identity
    url: https://learn.microsoft.com/dotnet/azure/sdk/authentication/user-assigned-managed-identity
    note: Microsoft Learn
  - title: Credential chains in the Azure Identity library for .NET
    url: https://learn.microsoft.com/dotnet/azure/sdk/authentication/credential-chains
    note: Microsoft Learn
  - title: Authentication best practices with the Azure Identity library for .NET
    url: https://learn.microsoft.com/dotnet/azure/sdk/authentication/best-practices
    note: Microsoft Learn
  - title: What are managed identities for Azure resources?
    url: https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview
    note: Microsoft Entra docs
next:
  - Pick one app that still uses a connection string with a key.
  - Create a user-assigned identity, attach it, and grant one data-plane role.
  - Swap the connection string for an endpoint plus credential, then delete the key from config.
---

## Why it matters

A managed identity is an Entra ID identity that Azure creates and rotates for a compute resource (App Service, Functions, AKS, Container Apps, VMs). Your code asks the local platform endpoint for a token and never holds a connection-string secret. Access is granted with Azure RBAC roles on the target resource, such as `Storage Blob Data Contributor` or `Azure Service Bus Data Sender`.

## Key ideas

- **System-assigned** identity lives and dies with one resource. **User-assigned** identity is its own resource, can be shared by many apps and survives redeployments, which makes pre-provisioned role assignments easier.
- `DefaultAzureCredential` walks a chain (environment, workload identity, managed identity, Visual Studio, Azure CLI and others), so the same code runs on your laptop with your developer login and in Azure with the managed identity.
- Microsoft's current guidance: use `DefaultAzureCredential` for local development, but prefer a specific credential such as `ManagedIdentityCredential` in production. That avoids picking an unexpected credential and reduces startup latency.
- Register Azure SDK clients once through `Microsoft.Extensions.Azure` so every client shares the same credential and retry settings.

## Example

```csharp
// dotnet add package Azure.Identity Microsoft.Extensions.Azure Azure.Messaging.ServiceBus
using Azure.Core;          // TokenCredential
using Azure.Identity;
using Microsoft.Extensions.Azure;

TokenCredential credential = builder.Environment.IsDevelopment()
    ? new DefaultAzureCredential()
    : new ManagedIdentityCredential(
        ManagedIdentityId.FromUserAssignedClientId(builder.Configuration["Identity:ClientId"]));

builder.Services.AddAzureClients(clients =>
{
    clients.AddServiceBusClientWithNamespace("orders-ns.servicebus.windows.net");
    clients.AddBlobServiceClient(new Uri("https://ordersdata.blob.core.windows.net"));
    clients.UseCredential(credential);
});
```

## Pitfalls

- A role assignment can take a few minutes to propagate. A 403 right after deployment is often timing, not a code bug.
- Grant your own developer account the same data-plane role, or local runs fail.

## Try it (5 minutes)

Sign in with `az login`, grant your own account `Storage Blob Data Reader` on a storage account, and list its containers with a `BlobServiceClient` built from the account URL and `new DefaultAzureCredential()`. No connection string, no key.
