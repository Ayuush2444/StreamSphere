# Media processing

The upload endpoint limits the body to one MP4 file at 25 MiB, validates the container marker, and writes a SHA-256 named source through an atomic rename. PostgreSQL holds the upload, asset and job identifiers. A completed rendition is promoted only when FFmpeg and thumbnail generation succeed.

```mermaid
flowchart LR
  A[Upload] --> B[Validate container marker and size]
  B --> C[Atomic private source write]
  C --> D[Commit asset plus durable job]
  D --> E[BullMQ by existing job ID]
  E --> F[FFprobe media bounds]
  F --> G[FFmpeg H.264 plus JPG thumbnail]
  G --> H[Mark asset and job ready]
  F -->|Invalid media| I[Failed with safe reason]
  G -->|Transient timeout or service outage| J[Retry or controlled recovery]
  J --> E
```

The worker reconciles queued rows every two seconds. Repeated messages for the same job cannot claim it twice while the database lease is current. Interrupted leases may be reclaimed after three minutes. Transient failures retry with incremental delay and stop after three attempts. Source-validation failures can be reviewed immediately in Studio. FFmpeg's child-process limits include an input runtime, resolution limits, protocol restrictions, and a wall-clock timeout. A disabled-by-default passthrough option is explicitly labeled in metadata and yields no generated thumbnail.

The real media integration test delivers invalid bytes, tests the failure and recovery controls, submits the included MP4 twice concurrently, waits for a single ready job, asserts measured metadata, and retrieves the generated thumbnail. For a visual demonstration, upload `media-storage/demo.mp4` to a published title from Studio. The sample is original synthetic footage generated from local artwork and a low-volume tone.
