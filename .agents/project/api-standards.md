# API standards

The auth-guide API contract is authoritative. The UI uses a typed client with centralised authentication, validation, error handling, and redaction.

Pagination, retries, rate limits, error semantics, and endpoint-specific data handling must follow the documented backend contract. Do not invent client-side behaviour where the contract does not establish it.
