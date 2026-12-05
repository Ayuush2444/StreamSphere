# StreamSphere architecture

Next.js owns navigation and document rendering. TanStack Query keeps browser views coherent after mutations. Express owns state changes and authorization. FastAPI receives bounded media-stage requests and prefiltered synthetic ranking inputs. PostgreSQL owns business state. Redis owns ephemeral catalog cache entries and BullMQ delivery, while PostgreSQL maintains the durable job record.

```mermaid
flowchart LR
  Viewer[Browser] -->|HTTPS /| Caddy
  Caddy -->|UI| Next[Next.js]
  Caddy -->|/api| API[Express]
  API --> PG[(PostgreSQL)]
  API <-->|Category cache| Redis[(Redis)]
  API -->|Recommendation and analytics input| Python[FastAPI]
  API -->|Private byte-range reads| Media[(Local object directory)]
  Worker[BullMQ worker] --> PG
  Worker <--> Redis
  Worker --> Python
  Python --> FFmpeg
  FFmpeg --> Media
  Worker --> Mail[Local EML spool]
  Prometheus -->|Scrape| API
```

```mermaid
sequenceDiagram
  participant Browser
  participant Next
  participant Express
  participant DB as PostgreSQL
  Browser->>Next: Request catalog page
  Next-->>Browser: Render app shell
  Browser->>Express: GET /api/v1/catalog
  Express->>DB: Filter published content and count results
  DB-->>Express: Catalog page
  Express-->>Browser: JSON data and pagination
```

Express consumes named permissions from current database grants on every protected request. FastAPI holds no viewer credentials or payment data. Its processing endpoint requires an internal credential. The stream handler accepts no caller-supplied file path. Docker proxy routing keeps cookies, JSON requests, and stream byte ranges on the same origin.
