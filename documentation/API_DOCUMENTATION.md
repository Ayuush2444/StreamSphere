# REST API

The API root is `https://localhost:18443/api/v1`. Open the live [Swagger UI](https://localhost:18443/api/docs/) or import the [Postman collection](StreamSphere.postman_collection.json). Definitions are in [OpenAPI JSON](openapi.json).

Browser sessions use same-origin cookies. Log in with `POST /auth/login`, retain the cookies, and rotate through `POST /auth/refresh`. For the capstone, call `POST /playback`, send the resulting ticket to `POST /playback/redeem`, then request the returned stream path with the additional grant cookie. To read a range, use `Range: bytes=0-63`. A successful partial response has status 206 and a Content-Range response header. A 403 code can identify absent entitlement, inactive session, or missing stream grant.

`GET /catalog` supports `q`, `genre`, `kind`, `sort`, `page`, and `limit`. Page size is 1–50 and defaults to 24. Catalog responses include total, page, and limit in `meta`. Other JSON responses use a `data` field. Errors have an `error` object with code, message and request ID, with field details for validation failures. Some mutations return an empty 204. Upload uses one multipart file named `file`. Sandbox checkout requires an `Idempotency-Key` UUID.

```json
{"error":{"code":"ENTITLEMENT_REQUIRED","message":"entitlement required","requestId":"00000000-0000-4000-8000-000000000000"}}
```

The example request ID above is synthetic. See the test logs for observed results.
