---
title: App Configuration, Key Vault and feature flags
track: azure
date: 2026-12-15
week: 2026-12-14
order: 2
goal: you can load shared settings and feature flags from Azure App Configuration, keep secrets in Key Vault, and pick up changes without a redeploy.
summary: Central settings with Azure App Configuration, Key Vault references for secrets, dynamic refresh and feature flags in a .NET app.
minutes: 15
links:
  - title: .NET configuration provider reference
    url: https://learn.microsoft.com/azure/azure-app-configuration/reference-dotnet-provider
    note: Microsoft Learn
  - title: "Tutorial: Use Key Vault references in an ASP.NET Core app"
    url: https://learn.microsoft.com/azure/azure-app-configuration/use-key-vault-references-dotnet-core
    note: Microsoft Learn
  - title: "Quickstart: Manage feature flags in Azure App Configuration"
    url: https://learn.microsoft.com/azure/azure-app-configuration/manage-feature-flags
    note: Microsoft Learn
  - title: .NET feature management reference
    url: https://learn.microsoft.com/azure/azure-app-configuration/feature-management-dotnet-reference
    note: Microsoft Learn
  - title: App Service and Functions Key Vault references
    url: https://learn.microsoft.com/azure/app-service/app-service-key-vault-references
    note: Microsoft Learn. The other approach, resolved by the platform.
next:
  - Create a free-tier App Configuration store and add one setting with a label per environment (for example `Development` and `Production`).
  - Add a feature flag with a 20% percentage filter.
  - Wire the code from this lesson into a sample API and flip the flag in the portal while the app runs.
---

## Why it matters

Azure App Configuration is a managed key-value store for settings and feature flags shared across services and environments. Secrets stay in Key Vault: App Configuration holds only a *reference* to the secret, and your app reads the secret from Key Vault directly with its own identity.

## Key ideas

- **Labels** give one key several values (for example one per environment). Load the unlabeled baseline first, then the environment label, so later selects override earlier ones.
- **Dynamic refresh:** register a sentinel key; when it changes, the provider reloads everything. Feature flags refresh on their own (by default every 30 seconds).
- **Key Vault secret refresh** is configured separately with `SetSecretRefreshInterval` (minimum one minute), so rotated secrets are picked up even if no App Configuration key changed.
- **Feature flags** need `UseFeatureFlags()` plus the `Microsoft.FeatureManagement` library, which brings filters (percentage, time window, targeting) and variants for experiments.
- **Don't mix this up** with App Service Key Vault references (`@Microsoft.KeyVault(...)` in app settings). Those are resolved by the platform and suit network-restricted vaults.

## Example

```csharp
// dotnet add package Microsoft.Azure.AppConfiguration.AspNetCore Microsoft.FeatureManagement.AspNetCore Azure.Identity
using Azure.Identity;
using Microsoft.FeatureManagement;

var credential = new DefaultAzureCredential();

builder.Configuration.AddAzureAppConfiguration(o =>
{
    o.Connect(new Uri(builder.Configuration["Endpoints:AppConfiguration"]!), credential)
     .Select("Orders:*")                                      // unlabeled baseline
     .Select("Orders:*", builder.Environment.EnvironmentName) // label = environment name
     .ConfigureRefresh(r => r.Register("Orders:Sentinel", refreshAll: true)
                             .SetRefreshInterval(TimeSpan.FromMinutes(1)))
     .ConfigureKeyVault(kv => kv.SetCredential(credential)
                                .SetSecretRefreshInterval(TimeSpan.FromHours(1)))
     .UseFeatureFlags(ff => ff.Select("Orders:*"));
});
builder.Services.AddAzureAppConfiguration();
builder.Services.AddFeatureManagement();

var app = builder.Build();
app.UseAzureAppConfiguration(); // triggers refresh on requests

app.MapGet("/checkout", async (IVariantFeatureManager fm) =>
    await fm.IsEnabledAsync("Orders:NewCheckout") ? "v2" : "v1");
```

## Pitfalls

- If the store holds Key Vault references but you never call `ConfigureKeyVault`, the app throws at startup.
- The app's identity also needs a Key Vault role (for example Key Vault Secrets User), not just App Configuration Data Reader.

## Try it (5 minutes)

In a store you own, add a key `Orders:Greeting` with no label and the same key with your environment name as the label. Load both with the two `Select` calls above and print the value: the labeled one wins. Then change the sentinel key and watch the value refresh without a restart.
