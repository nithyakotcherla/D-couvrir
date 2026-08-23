"""tts.py — text-to-speech for the AI chat's voice replies.

Uses edge-tts (Microsoft Edge's public neural-voice service, free, no API key)
rather than robotic offline/OS voices or a paid API - it's what actually gets
"natural, human-sounding, casual" without new account/billing setup. Chosen
over Groq's Orpheus TTS after direct testing: Orpheus requires the org admin
to accept model-specific terms in the Groq console before it'll respond
(a manual step outside this app), so it's not a drop-in option right now.
"""
import edge_tts

VOICE = "en-US-AriaNeural"  # natural, casual-sounding neural voice


async def synthesize_speech(text: str, rate: str = "+4%") -> bytes:
    """Returns MP3 audio bytes for `text`, spoken in a natural, casual voice."""
    communicate = edge_tts.Communicate(text, voice=VOICE, rate=rate)
    audio_chunks = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_chunks.append(chunk["data"])
    return b"".join(audio_chunks)
