# Local CI and future workflow

```mermaid
flowchart LR
  A[Install locked Node dependencies and Python requirements] --> B[Core and component tests]
  B --> C[Python API and ranking tests]
  C --> D[Build local containers]
  D --> E[Run database, media and security scenarios]
  E --> F[Browser and evidence capture]
  A --> G[Dependency advisory check]
```

Run `./verify.ps1` against the started stack. Use `./build.ps1` for host and Docker builds. Use `./scripts/audit.ps1` when advisory-registry access is available. The manually triggered GitHub Actions configuration is included for future use. It defines local-to-runner container verification and an independent advisory check. No staging destination or credentials are configured.
