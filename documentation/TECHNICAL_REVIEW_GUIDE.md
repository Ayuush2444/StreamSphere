# Technical review

Trace the playback request through `frontend/components/detail.tsx`, `backend/playback.mjs`, and session, token, plan, and entitlement tables. Explain how the same account lock protects concurrent issuance and subscription changes, then run the capstone. Open the browser network table and correlate an authorization failure using its request ID.

For a practical change, adjust the Essential device cap in a new schema migration. Update the concurrent-device regression to match the new policy. For media, upload the real sample and use a malformed fixture to explain the distinction between initial validation and FFmpeg rejection. Discuss why the processor has no access to viewer credentials.
