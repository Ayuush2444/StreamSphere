# Known limitations

The included titles are synthetic entries that initially share one 12-second demo clip. Series are catalog entries without episode-level manifests. A processed upload supplies one standardized rendition. The project supports MP4 range streaming, with no adaptive bitrate ladder, offline downloads, DRM, or external playback edge. Streaming already received bytes is outside server revocation control.

List pages for internal operators have a bounded first-page view. Application-wide rate limiting is process-local. Catalog category caching allows brief staleness. The local spool models account email, the checkout models billing, and the signed origin models a private CDN. The filesystem adapter models private object storage without an external bucket. The staged CI configuration has no deployment target. Advisory scans do not establish production security.

Consult the [completion report](../PROJECT_COMPLETION_REPORT.md) for verification gaps and the traceability matrix for evidence by assessment.
