# Local Git workflow

Use `main` as the reviewed baseline and branch with names such as `feature/library-filters` or `fix/playback-revocation`. Keep migrations append-only and introduce new transforms as separately reviewed worker changes. Run `./scripts/install-git-hooks.ps1` to use the repository-local guard. It rejects direct commits on `main` and staged runtime credential, log, or dump paths. This local guard applies to ordinary commits in this checkout. Managed branch protection requires a remote service.

Before merging, review permission checks, transaction boundaries, input size and subprocess limits, signed-grant claims, private storage paths, and tests for failure and retries. Inspect `git status` for secrets, generated storage, dumps, and logs. Record changes in release notes, then review the local diff and run the quality checks. Merge the reviewed branch locally with `git merge --ff-only <branch>`. The repository requires no configured remote.
