import json
import time
from pathlib import Path
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

import app as service

@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=service.app), base_url="http://test") as connection:
        yield connection
CATALOG = [
    {"id": "rift", "genre": "sci-fi", "popularity": 90},
    {"id": "peak", "genre": "nature", "popularity": 80},
    {"id": "wild", "genre": "nature", "popularity": 70},
]


@pytest.mark.anyio
async def test_new_viewer_ranking(client):
    response = await client.post("/recommendations", json={"catalog": CATALOG, "history": []})
    assert response.json() == {"ids": ["rift", "peak", "wild"], "strategy": "popularity"}


@pytest.mark.anyio
async def test_personalized_ranking_and_completed_titles(client):
    history = [{"id": "peak", "genre": "nature", "completion": 0.95}]
    response = await client.post("/recommendations", json={"catalog": CATALOG, "history": history})
    assert response.json() == {"ids": ["wild", "rift"], "strategy": "genre-affinity"}


@pytest.mark.anyio
async def test_invalid_completion(client):
    response = await client.post("/recommendations", json={"catalog": CATALOG,
                           "history": [{"id": "peak", "genre": "nature", "completion": 2}]})
    assert response.status_code == 422


@pytest.mark.anyio
async def test_viewing_metrics(client):
    response = await client.post("/analytics", json={"titles": [{"title": "Rift", "viewers": 2, "seconds": 120}]})
    assert response.json() == {"titles_with_views": 1, "minutes_at_last_reported_position": 2, "title_viewer_pairs": 2}


def test_rank_correctness_benchmark():
    start = time.perf_counter()
    for _ in range(30):
        assert service.recommend(service.RankRequest(catalog=CATALOG, history=[]))["ids"][0] == "rift"
    print(json.dumps({"cases": 30, "correct": 30, "elapsed_ms": round((time.perf_counter()-start)*1000, 3)}))


@pytest.fixture
def processing(monkeypatch):
    root = Path(__file__).resolve().parent.parent / "reports/runtime/processor-tests" / uuid4().hex
    root.mkdir(parents=True)
    monkeypatch.setattr(service, "root", root)
    monkeypatch.setenv("APP_SECRET", "synthetic-processing-credential")
    name = "a"*64 + ".source.mp4"
    yield root, {"job_id": str(uuid4()), "source": name}
    for file in root.iterdir():
        file.unlink()
    root.rmdir()


@pytest.mark.anyio
async def test_processing_rejects_unauthorized_and_missing_source(client, processing):
    _, payload = processing
    assert (await client.post("/process", json=payload)).status_code == 401
    assert (await client.post("/process", json=payload, headers={"X-Service-Key":"synthetic-processing-credential"})).status_code == 503


@pytest.mark.anyio
async def test_processing_rejects_bad_container(client, processing):
    root, payload = processing
    (root/payload["source"]).write_bytes(b"invalid file")
    response = await client.post("/process", json=payload, headers={"X-Service-Key":"synthetic-processing-credential"})
    assert response.status_code == 422
    assert len(list(root.iterdir())) == 1


@pytest.mark.anyio
async def test_explicit_passthrough_is_repeatable(client, processing, monkeypatch):
    root, payload = processing
    content = b"0000ftyp0000"
    (root/payload["source"]).write_bytes(content)
    monkeypatch.setenv("ALLOW_PROCESSING_PASSTHROUGH","1")
    monkeypatch.setattr(service.shutil,"which",lambda _: None)
    for _ in range(2):
        response = await client.post("/process", json=payload, headers={"X-Service-Key":"synthetic-processing-credential"})
        assert response.status_code == 200
        assert response.json()["mode"] == "passthrough"
        assert (root/response.json()["rendition"]).read_bytes() == content
    assert len(list(root.iterdir())) == 2
