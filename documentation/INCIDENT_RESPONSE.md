# Incident simulation and recovery

Open **Studio → Incident drills** as an administrator. Start a drill record, run the relevant reproducible scenario below, review the request ID and local evidence, then save your recovery observations. The dashboard records investigation and recovery state. The integration suite intentionally produces the fault conditions through separate isolated fixtures.

| Scenario | Reproduce | Diagnosis and recovery | Prevention and regression |
|---|---|---|---|
| Failed transcoding | API test named `failed upload` submits an MP4 header without decodable data | Worker records MEDIA_REJECTED. Check `processing_jobs`. A correct input transitions to ready. | FFprobe validation and controlled retry. API test checks repeat failure, replacement source, and deduplication. |
| Playback interruption | Start a video, then end or revoke the session | The next authorized request returns 403. Start a new session and resume the saved position. | Short grants and session revocation. API test checks expiry, successful reauthorization, and revocation. |
| Entitlement mismatch | Run the capstone script | An unexpired prior ticket and existing stream cookie both receive 403 after account expiry. Renew the sandbox plan and obtain a new authorization. | Every access decision reads PostgreSQL before returning media. Capstone checks both replay paths. |
| High latency | API test named `high recommendation latency` fronts recommendations with an isolated delayed server | The API returns popularity fallback after the time budget. Verify processing health and reconnect to the normal service. | A bounded fetch avoids indefinite waits. The regression asserts the explicit fallback strategy. |
| Storage outage | API test named `storage outage` gives a synthetic title a missing media object | STOR­AGE_UNAVAILABLE is returned with a request UUID. Restore the expected private object and reauthorize. | Private object lookup checks availability before sending bytes. The regression asserts 503 and confirms no path leak. |

```mermaid
flowchart LR
  Detect[Record scenario and request ID] --> Isolate[Reproduce with test fixture]
  Isolate --> Trace[Inspect API, database and worker logs]
  Trace --> Restore[Restore or reauthorize]
  Restore --> Verify[Run regression]
  Verify --> Close[Record recovery and prevention]
```
