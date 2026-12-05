# Recommendations and viewing analytics

The scorer sums completion ratios per genre. It sorts unwatched or partially watched titles by descending genre affinity, then descending catalog popularity and ascending title ID. Titles with at least 90% completion are excluded. With no history, popularity assigns order. With slow or unavailable FastAPI, Express returns a clearly identified popularity fallback from the published catalog.

Example request to FastAPI `POST /recommendations`:

```json
{"catalog":[{"id":"rift","genre":"Sci-Fi","popularity":100},{"id":"peak","genre":"Adventure","popularity":80}],"history":[{"id":"prior","genre":"Adventure","completion":0.7}],"limit":2}
```

Expected response is `{"ids":["peak","rift"],"strategy":"genre-affinity"}`. The pytest benchmark records elapsed time for 30 deterministic assertions. Admin analytics reports measured accounts, active subscriptions, open sessions, failed jobs, and latest reported viewing positions. A latest position measures the position in a title, which differs from cumulative watch time. The separate FastAPI rollup is optional when that service is unavailable.
