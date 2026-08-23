"""stt.py — speech-to-text for the AI chat's mic input.

Uses Groq's hosted Whisper (whisper-large-v3-turbo) rather than the browser's
native SpeechRecognition API - this project has already hit that API's
unreliable event lifecycle twice before (see prior voice-assistant work), so
recording is done with a self-built Web Audio API VAD on the frontend
instead, and the resulting audio blob is transcribed server-side here.
"""
from groq import Groq
import os

_groq_key = os.getenv("GROQ_API_KEY", "")
_groq = Groq(api_key=_groq_key) if _groq_key else None

# Biases Whisper toward this project's domain vocabulary (pocket/druggability
# jargon, disease names) - confirmed via direct testing that plain Whisper
# mis-hears "pocket"/"druggability" without this nudge.
#
# IMPORTANT: do NOT add full command sentences here (e.g. "Go to next
# section", "Select pocket A") - confirmed directly that Whisper hallucinates
# the prompt's own example sentences verbatim from pure background noise/
# silence (every noise/silence test clip transcribed as EXACTLY "Go to next
# section." once that phrase was added). In ambient/wake/conversation mode
# that hallucinated text gets treated as a real command, silently looping
# "next section" over and over with no real speech involved. Bare vocabulary
# words are much safer - Whisper hallucinates noise into filler words/random
# fragments instead, which don't happen to match an action's regex.
_DOMAIN_PROMPT = (
    "pocket, druggability, pLDDT, AlphaFold, ADMET, ChEMBL, Lipinski, PAINS, "
    "Chagas disease, Leishmaniasis, Sleeping Sickness, Cruzain, verdict, potency, docking"
)


def transcribe_audio(audio_bytes: bytes, filename: str = "audio.webm") -> str:
    """Returns the transcribed text, or an empty string if nothing intelligible
    was captured. Raises on a genuine API failure (bad key, network, etc.) -
    the caller decides how to surface that to the user."""
    if _groq is None:
        raise RuntimeError("GROQ_API_KEY is not configured")
    resp = _groq.audio.transcriptions.create(
        file=(filename, audio_bytes),
        model="whisper-large-v3-turbo",
        prompt=_DOMAIN_PROMPT,
        response_format="text",
    )
    return (resp or "").strip()
