# Fix SMTP certificate cleanup

## Defect

If an OpenSSL step fails during receiver profile setup after creating CA or server certificate files, partial material can remain. A later setup attempt detects those files and refuses to proceed, requiring manual cleanup.

## Expected behaviour and approach

Failed setup must remove only the certificate material created by that unsuccessful attempt so setup can be retried. Existing profile material must remain protected and must never be silently overwritten or removed. Keep profile isolation and explicit system-trust setup unchanged. Simultaneous setup commands for the same profile are outside this finding.

## Regression evidence

Exercise setup through its public command with a controlled OpenSSL failure after partial output. Verify that it reports failure, leaves no blocking material from that attempt, and can subsequently succeed. Verify existing certificate material remains untouched and the other profile remains isolated.

Source: [MR !10 finding R9](https://gitlab.com/Uniquode/auth-guide-ui/-/merge_requests/10#note_4518426419), accepted during `add-local-smtp-receiver` triage.
