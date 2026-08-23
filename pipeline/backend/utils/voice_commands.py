"""voice_commands.py — natural-language command matching for chat/voice.

Exact-phrase commands are matched with plain regex on the frontend first
(zero latency, zero API cost, tried before this module is ever reached).
This module is the fallback for everything else: given free-form text that
did NOT match an exact pattern, ask Groq to match it against the documented
command list in VOICE_COMMANDS.md using real language understanding, so the
user doesn't have to say an exact phrase - "pick pocket B" or "let's use the
first one" should work just as well as "select pocket B".
"""
import json
import os
import re
from pathlib import Path

from groq import Groq

_groq_key = os.getenv("GROQ_API_KEY", "")
_groq = Groq(api_key=_groq_key) if _groq_key else None

_COMMANDS_MD_PATH = Path(__file__).parent.parent.parent / "VOICE_COMMANDS.md"
try:
    _COMMANDS_MD = _COMMANDS_MD_PATH.read_text(encoding="utf-8")
except Exception:
    _COMMANDS_MD = ""

_VALID_COMMANDS = {
    "select_pocket", "confirm_selection", "next_section",
    "previous_section", "go_to_section", "switch_view",
    "toggle_ai_chat", "toggle_gesture", "fit_view",
    "toggle_spin", "zoom", "rotate", "voice_off", "voice_pause",
}

_SYSTEM_PROMPT = (
    "You match a user's free-form request to ONE of a fixed set of app commands "
    "for a drug-discovery pipeline app, documented below (command id, what it "
    "does, what parameter it needs, and example phrasings).\n\n"
    f"{_COMMANDS_MD}\n\n"
    "Rules:\n"
    "- Only match if the user is clearly asking the app to DO one of these "
    "things right now.\n"
    "- Real questions, explanations, comparisons, or general conversation are "
    "NEVER a command, even if they mention a pocket or a section by name - "
    "respond \"none\" for those.\n"
    "- For select_pocket, put whatever pocket reference the user gave in "
    "params.pocket exactly as they said it (a letter, an ordinal word like "
    "\"first\", or a number) - do not convert it yourself.\n"
    "- For go_to_section, put the section name in params.section as one of: "
    "binding, docking, potency, safety, verdict.\n"
    "- For switch_view, put \"protein\" or \"drug\" in params.view.\n"
    "- For toggle_ai_chat, toggle_gesture, and toggle_spin, put true or false "
    "(a real JSON boolean) in params.on for whether the user wants it turned "
    "ON or OFF - infer this from intent even if they don't say \"on\"/\"off\" "
    "literally (e.g. \"give it to my hand\" or \"let me use my hands\" means "
    "toggle_gesture with params.on = true; \"take it back\"/\"stop hand "
    "control\" means params.on = false; \"spin it\"/\"let it rotate\" means "
    "toggle_spin with params.on = true).\n"
    "- For zoom, put \"in\" or \"out\" in params.direction.\n"
    "- For rotate, put a number of degrees in params.degrees (default 45 if "
    "not said) and a direction in params.direction - one of: up, down, left, "
    "right, up-right, up-left, down-right, down-left (default \"right\" if "
    "not said).\n"
    "- For voice_pause, put a number of SECONDS in params.seconds (convert "
    "minutes to seconds, e.g. \"2 minutes\" -> 120).\n"
    "- voice_off is a stronger, more permanent stop than toggle_gesture/"
    "toggle_ai_chat/toggle_spin being turned off - only match voice_off when "
    "the user is clearly talking about the assistant's own listening/mic, "
    "not some other on/off thing in the app.\n"
    "- If nothing matches confidently, respond with command \"none\".\n"
    "- Respond with STRICT JSON only, no markdown, no explanation: "
    '{"command": "<command_id or none>", "params": {}}'
)


def _parse_classification(raw: str) -> dict | None:
    m = re.search(r"\{.*\}", raw, re.S)
    data = json.loads(m.group(0) if m else raw)
    command = data.get("command")
    if command not in _VALID_COMMANDS:
        return None
    return {"command": command, "params": data.get("params") or {}}


def classify_command(text: str) -> dict | None:
    """Returns {"command": ..., "params": {...}} if the text matches a known
    command, or None if it doesn't. Groq (fast) is tried first, falling back
    to Gemini if the Groq CALL itself fails (rate limit, network, etc.) - if
    Groq responds at all (even with a "no match"), that result is trusted
    and Gemini is never bothered. Fails soft to None on total failure so the
    caller can still fall back to a normal domain-question answer."""
    if not text or not text.strip():
        return None

    if _groq is not None:
        try:
            resp = _groq.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": _SYSTEM_PROMPT},
                    {"role": "user", "content": text},
                ],
                temperature=0.1,
                max_tokens=120,
            )
            raw = (resp.choices[0].message.content or "").strip()
            return _parse_classification(raw)
        except Exception as e:
            print(f"[voice_commands] Groq classify failed, falling back to Gemini: {e}")

    try:
        from utils.llm import _gemini, gemini_call
        if _gemini is None:
            return None
        # External hard timeout, not just a hope that the call returns
        # promptly - see gemini_call's docstring (google.generativeai is
        # fully deprecated and its own request timeouts can't be trusted).
        # This path runs on every voice/chat message that doesn't match the
        # instant regex layer, so a hang here reads as "the mic is stuck".
        resp = gemini_call(_gemini.generate_content, f"{_SYSTEM_PROMPT}\n\nUser: {text}")
        raw = (resp.text or "").strip()
        return _parse_classification(raw)
    except Exception as e:
        print(f"[voice_commands] Gemini classify also failed: {e}")
        return None
