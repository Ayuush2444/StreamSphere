# Local Git workflow

Use `main` as the reviewed baseline and branch with names such as `feature/library-filters` or `fix/playback-revocation`. Keep migrations append-only and introduce new transforms as separately reviewed worker changes. A local policy or managed repository rules would enforce protected branches. This local repository has no managed branch protection service.

Before merging, review permission checks, transaction boundaries, input size and subprocess limits, signed-grant claims, private storage paths, and tests for failure and retries. Inspect `git status` for secrets, generated storage, dumps, and logs. Record changes in release notes, then review the local diff and run the quality checks. The local Git repository requires no configured remote.
