"""voice.py — thin routes for the AI chat's mic input / spoken replies.

Scoped narrowly on purpose: just transcribe-audio-in / synthesize-speech-out
for the existing chat, not a full app-controlling voice assistant.
"""
from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import asyncio
import io

router = APIRouter()


@router.post("/voice/transcribe")
async def voice_transcribe(audio: UploadFile = File(...)):
    from utils.stt import transcribe_audio

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="No audio received")
    loop = asyncio.get_event_loop()
    try:
        text = await loop.run_in_executor(
            None, transcribe_audio, audio_bytes, audio.filename or "audio.webm"
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Transcription failed: {e}")
    return {"text": text}


class SpeakRequest(BaseModel):
    text: str


@router.post("/voice/speak")
async def voice_speak(body: SpeakRequest):
    from utils.tts import synthesize_speech

    text = (body.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="No text to speak")
    try:
        audio_bytes = await synthesize_speech(text)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Speech synthesis failed: {e}")
    return StreamingResponse(io.BytesIO(audio_bytes), media_type="audio/mpeg")


class ClassifyCommandRequest(BaseModel):
    text: str


@router.post("/voice/classify-command")
async def voice_classify_command(body: ClassifyCommandRequest):
    """Natural-language fallback for page commands that didn't match an exact
    phrase on the frontend - matches free-form text against VOICE_COMMANDS.md
    via the LLM. Always returns 200 ({"command":"none"} on no match/failure)
    since this is a soft "is this maybe a command" check, not a hard error."""
    from utils.voice_commands import classify_command

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, classify_command, body.text)
    return result or {"command": "none"}
