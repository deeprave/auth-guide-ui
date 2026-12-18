# Summary: SMTP startup cleanup

## Summary

A failed receiver state write now cleans up the managed child and state, allowing a safe retry.
