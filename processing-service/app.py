import hmac
import json
import os
import re
import shutil
import subprocess
from collections import defaultdict
from pathlib import Path
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="StreamSphere Processing and Analytics", version="1.0.0")
root = Path(os.getenv("MEDIA_ROOT", Path(__file__).resolve().parent.parent / "media-storage"))


class ProcessRequest(BaseModel):
    job_id: UUID
    source: str = Field(pattern=r"^[a-f0-9]{64}\.source\.mp4$")


class CatalogItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    genre: str = Field(min_length=1, max_length=60)
    popularity: int = Field(ge=0, le=1000000)


class HistoryItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    genre: str = Field(min_length=1, max_length=60)
    completion: float = Field(ge=0, le=1)


class RankRequest(BaseModel):
    catalog: list[CatalogItem] = Field(max_length=1000)
    history: list[HistoryItem] = Field(max_length=100)
    limit: int = Field(default=8, ge=1, le=50)


class TitleStats(BaseModel):
    title: str = Field(max_length=120)
    viewers: int = Field(ge=0)
    seconds: float = Field(ge=0)


class AnalyticsRequest(BaseModel):
    titles: list[TitleStats] = Field(max_length=100)


def run(*args: str, timeout: int = 12) -> str:
    return subprocess.run(args, check=True, capture_output=True, text=True, timeout=timeout).stdout


@app.get("/health")
def health():
    return {"ok": True, "ffmpeg": bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))}


@app.post("/recommendations")
def recommend(data: RankRequest):
    affinity = defaultdict(float)
    watched = {}
    for entry in data.history:
        affinity[entry.genre] += entry.completion
        watched[entry.id] = entry.completion
    ranked = sorted(
        {item.id: item for item in data.catalog if watched.get(item.id, 0) < 0.9}.values(),
        key=lambda item: (-affinity[item.genre], -item.popularity, item.id),
    )
    return {"ids": [item.id for item in ranked[:data.limit]], "strategy": "genre-affinity" if data.history else "popularity"}


@app.post("/analytics")
def analytics(data: AnalyticsRequest):
    return {
        "titles_with_views": len(data.titles),
        "minutes_at_last_reported_position": round(sum(item.seconds for item in data.titles) / 60, 2),
        "title_viewer_pairs": sum(item.viewers for item in data.titles),
    }


@app.post("/process")
def process(data: ProcessRequest, x_service_key: Annotated[str, Header()] = ""):
    secret = os.getenv("APP_SECRET", "")
    if not secret or not hmac.compare_digest(secret.encode(), x_service_key.encode()):
        raise HTTPException(401, "Invalid service credential")
    source = root / data.source
    if not source.is_file():
        raise HTTPException(503, "Source is unavailable")
    prefix = f"{data.job_id}-{uuid4().hex}"
    rendition = root / f"{data.job_id}.mp4"
    thumbnail = root / f"{data.job_id}.jpg"
    temp_video = root / f"{prefix}.mp4"
    temp_image = root / f"{prefix}.jpg"
    try:
        with source.open("rb") as stream:
            if stream.read(12)[4:8] != b"ftyp":
                raise ValueError("Invalid MP4 header")
        if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
            if os.getenv("ALLOW_PROCESSING_PASSTHROUGH") != "1":
                raise HTTPException(503, "FFmpeg is unavailable")
            shutil.copyfile(source, temp_video)
            temp_video.replace(rendition)
            return {"rendition": rendition.name, "thumbnail": None, "duration": None, "width": None,
                    "height": None, "mode": "passthrough"}
        metadata = json.loads(run(
            "ffprobe", "-v", "error", "-protocol_whitelist", "file", "-show_format", "-show_streams", "-of", "json", str(source)
        ))
        track = next(item for item in metadata["streams"] if item["codec_type"] == "video")
        duration = float(metadata["format"]["duration"])
        if not 0 < duration <= 900 or not 0 < track["width"] <= 3840 or not 0 < track["height"] <= 2160:
            raise ValueError("Source exceeds media limits")
        run("ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file", "-i", str(source), "-map", "0:v:0",
            "-map", "0:a:0?", "-vf", "scale=-2:min(720\\,ih)", "-c:v", "libx264", "-preset", "fast",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-threads", "2", str(temp_video), timeout=85)
        run("ffmpeg", "-nostdin", "-v", "error", "-i", str(temp_video), "-frames:v", "1", "-vf", "scale=320:-2", str(temp_image))
        temp_image.replace(thumbnail)
        temp_video.replace(rendition)
        return {"rendition": rendition.name, "thumbnail": thumbnail.name, "duration": duration,
                "width": track["width"], "height": track["height"], "mode": "ffmpeg"}
    except (ValueError, KeyError, StopIteration, subprocess.CalledProcessError):
        raise HTTPException(422, "Media validation or transcoding failed") from None
    except (OSError, subprocess.TimeoutExpired):
        raise HTTPException(503, "Media processor timed out or lost storage access") from None
    finally:
        temp_video.unlink(missing_ok=True)
        temp_image.unlink(missing_ok=True)
