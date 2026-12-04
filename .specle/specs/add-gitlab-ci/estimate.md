# Estimate

- **T-shirt size:** M
- **Breakdown:** about 1 new pipeline configuration file, 1–2 supporting configuration or documentation updates if required, and 4–5 implementation tasks. Key risks are GitLab security-template compatibility, native SQLCipher setup in the runner image, and ensuring merge-request pipeline rules do not duplicate work unnecessarily.
- **Confidence:** High
- **Recommendation:** retain this as one change. A design is warranted to settle job boundaries, template integration, dependency installation, and merge-request rules before implementation.
- **Similar past work:** no existing CI pipeline; the archived `create-secrets-cli` change establishes the nested npm project whose checks CI must run.
