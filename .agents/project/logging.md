# Logging

Use a dedicated client logging abstraction, not direct `console.log` calls.

Development diagnostics may be gated by Vite’s `import.meta.env.DEV`; production logging is disabled by default and dev-only branches must be excluded from production builds.

Never log tokens, credentials, personally identifiable information, or complete sensitive API payloads. No external logging destination or retention policy is established.
