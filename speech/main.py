from contextlib import asynccontextmanager
import os
import shutil
import tempfile
from pathlib import Path
from typing import Annotated

import whisperx
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field


WHISPERX_MODEL = os.getenv("WHISPERX_MODEL", "tiny.en")
WHISPERX_DEVICE = os.getenv("WHISPERX_DEVICE", "cpu")
WHISPERX_COMPUTE_TYPE = os.getenv("WHISPERX_COMPUTE_TYPE", "int8")
WHISPERX_BATCH_SIZE = int(os.getenv("WHISPERX_BATCH_SIZE", "8"))
WHISPERX_LANGUAGE = os.getenv("WHISPERX_LANGUAGE", "en")

transcription_model = None
align_model = None
align_metadata = None


class TranscriptWord(BaseModel):
    text: str
    start: float | None = None
    end: float | None = None
    score: float | None = None


class TranscriptionResponse(BaseModel):
    language: str
    text: str
    words: list[TranscriptWord] = Field(default_factory=list)


def get_transcription_model():
    global transcription_model

    if transcription_model is None:
        transcription_model = whisperx.load_model(
            WHISPERX_MODEL,
            WHISPERX_DEVICE,
            compute_type=WHISPERX_COMPUTE_TYPE,
            language=WHISPERX_LANGUAGE,
            vad_method="silero",
        )

    return transcription_model


def get_align_model(language: str):
    global align_model, align_metadata

    if align_model is None or align_metadata["language"] != language:
        align_model, align_metadata = whisperx.load_align_model(
            language_code=language,
            device=WHISPERX_DEVICE,
        )

    return align_model, align_metadata


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_transcription_model()
    get_align_model(WHISPERX_LANGUAGE)
    yield


app = FastAPI(lifespan=lifespan)


@app.post("/transcribe")
async def transcribe_audio(
    audio_file: Annotated[UploadFile, File(description="Audio recording to transcribe")],
) -> TranscriptionResponse:
    suffix = Path(audio_file.filename or "").suffix

    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as saved_audio:
        shutil.copyfileobj(audio_file.file, saved_audio)
        audio_path = saved_audio.name

    try:
        audio = whisperx.load_audio(audio_path)
        transcript = get_transcription_model().transcribe(
            audio,
            batch_size=WHISPERX_BATCH_SIZE,
        )

        if not transcript["segments"]:
            return TranscriptionResponse(language=transcript["language"], text="")

        model, metadata = get_align_model(transcript["language"])
        result = whisperx.align(
            transcript["segments"],
            model,
            metadata,
            audio,
            WHISPERX_DEVICE,
            return_char_alignments=False,
        )

        return TranscriptionResponse(
            language=transcript["language"],
            text="".join(segment["text"] for segment in result["segments"]).strip(),
            words=[
                TranscriptWord(
                    text=word["word"],
                    start=word.get("start"),
                    end=word.get("end"),
                    score=word.get("score"),
                )
                for word in result["word_segments"]
            ],
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        Path(audio_path).unlink(missing_ok=True)
