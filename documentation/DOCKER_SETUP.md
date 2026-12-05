# Docker setup

`docker compose up -d --build --wait` starts the complete stack. `./start.ps1` prepares environment configuration and calls Compose. `docker compose config --quiet` validates configuration. Run `docker compose ps` and `docker compose logs api worker processing` for state and logs.

| Service | Network access | Persistent location |
|---|---|---|
| Caddy | Loopback 8443 | config/runtime/caddy-data and caddy-config |
| Next.js and Express | Compose network via proxy | App source in images |
| PostgreSQL | Loopback 55414 for host tests | config/runtime/postgres |
| Redis | Loopback 56414 for diagnostics | config/runtime/redis |
| FastAPI | Loopback 8044 for tests and docs | media-storage |
| BullMQ worker | Compose network | media-storage and logs/mail |
| Prometheus | Loopback 9094 | config/runtime/prometheus |

```mermaid
flowchart TB
  Host[Loopback browser] --> Caddy
  subgraph Compose_Network
    Caddy --> Next
    Caddy --> Express
    Express --> Postgres
    Express --> FastAPI
    Worker --> Redis
    Worker --> FastAPI
    Worker --> Postgres
    Prometheus --> Express
  end
```

Containers use health checks for Postgres, Redis, Express, Next.js, and the Python service. Compose limits processor CPU to two cores and memory to 1 GiB. Worker limits are one CPU and 384 MiB. Docker internally maintains images and container metadata. Stopping the stack retains bind-mounted project state.
