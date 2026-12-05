# StreamSphere demonstration

Start the local stack and use the generated demo login from the ignored local environment file. Keep the evidence index open during review.

| Assessment | Live demonstration |
|---|---|
| 01 Streaming frontend | Browse the landing page and search, open a title, play it, add it to a playlist, check history and account, then repeat browsing in a narrow viewport. |
| 02 Streaming APIs | Open Swagger; request the filtered catalog and compare a viewer's 403 on a Studio endpoint with a permitted role. |
| 03 Database | Show the ER diagram, migrations, plan entitlement data, partial session index, and the playback transaction. |
| 04 Security | Run the capstone. Point out one-use tickets, refresh-token rotation, and current-role checks. |
| 05 Processing | Sign in as media operations, upload demo.mp4 against a published title, then inspect the resulting job, metadata, and thumbnail. |
| 06 Recommendations | Compare a new viewer with one that has watched part of a title. Show the FastAPI test and benchmark for deterministic behavior. |
| 07 Playback sessions | Use the real player, pause, reopen the title, then remove a device or revoke a session. Compare concurrent device test results. |
| 08 Integrations | Select a sandbox plan and inspect the resulting local EML. Show signed webhook test results and duplicate delivery handling. |
| 09 Infrastructure | Show Compose service health and project bind mounts. |
| 10 Git | Use git log and describe the migration, branching, media review, and release-note conventions. |
| 11 CI | Run the local test pipeline, inspect production build logs, and show the workflow file. |
| 12 Regression tests | Run the Express suite and explain how fixtures exercise expired subscribers, concurrent devices, failures, and duplicate work. |
| 13 API documentation | Open Swagger and import the Postman collection. Demonstrate a catalog query with page size 1. |
| 14 Local deployment | Verify HTTPS with the explicit local CA, open Prometheus, and show the dump and disposable restore-validation result. |
| 15 Incident simulation | Open a drill record and run its named integration scenario. Correlate logs to the response, then add recovery notes and resolve the incident. |
