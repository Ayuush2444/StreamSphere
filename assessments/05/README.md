# Assessment 05 · Python media processing

## Objective and implementation

FFprobe source validation and metadata, FFmpeg output, thumbnail, durable retries, and explicit passthrough.

## Architecture and source

Primary entry point: `processing-service/app.py`. [Architecture and boundaries](../../documentation/PROJECT_ARCHITECTURE.md).

## Setup and demonstration

Follow [local setup](../../README.md) and the assessment row in the [demonstration guide](../../FINAL_DEMONSTRATION_GUIDE.md).

## Testing and acceptance

Exercise the relevant suite or verification path: processing-service/test_app.py; tests/api.test.mjs. Run the documented success case, a failure or boundary case, and inspect the recorded result. Check worker output and sample media. The correctness benchmark records the sample output.

## Evidence and status

See the [evidence index](../../EVIDENCE_INDEX.md) and [requirements matrix](../../documentation/TRACEABILITY.md) for observed results and remaining work.
