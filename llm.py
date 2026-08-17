"""
llm.py — OpenRouter LLM wrapper for StudyMate (DeepSeek with Reasoning).

Uses the OpenAI-compatible API at https://openrouter.ai/api/v1/chat/completions.
Supports DeepSeek's reasoning mode: the model thinks step-by-step internally
before producing the final answer.

All AI endpoints in app.py call `generate_text(messages)` from this module.
"""

import os
import httpx
from typing import List, Dict, Optional
from dotenv import load_dotenv

load_dotenv()

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "~deepseek/deepseek-v4-flash-latest")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
_TIMEOUT = 120  # DeepSeek reasoning can take longer


async def generate_text(
    messages: List[Dict[str, str]],
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 2048,
    reasoning: bool = True,
) -> str:
    """
    Send a chat-completion request to OpenRouter (DeepSeek) and return the
    assistant's text.

    Parameters
    ----------
    messages : list of {"role": "system"|"user"|"assistant", "content": "…"}
    model    : override the default model (optional)
    temperature : creativity knob (0 = deterministic, 1 = creative)
    max_tokens  : max response length
    reasoning   : enable DeepSeek's chain-of-thought reasoning mode

    Returns
    -------
    str — the LLM's reply text (final answer, not the internal reasoning).
    """
    if not OPENROUTER_API_KEY:
        raise RuntimeError(
            "OPENROUTER_API_KEY is not set. "
            "Add it to d:\\studymate\\.env and restart the server."
        )

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",   # required by OpenRouter
        "X-Title": "StudyMate LMS",                # shows in OpenRouter dashboard
    }

    payload: Dict = {
        "model": model or OPENROUTER_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    # Enable DeepSeek reasoning mode
    if reasoning:
        payload["reasoning"] = {"enabled": True}

    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        resp = await client.post(OPENROUTER_URL, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    # Extract the assistant message
    choice = data["choices"][0]["message"]
    content = choice.get("content", "")

    return content


async def generate_text_with_reasoning(
    messages: List[Dict],
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 2048,
) -> Dict:
    """
    Like generate_text but returns the full message dict including
    reasoning_details, so callers can preserve them for multi-turn
    reasoning chains.

    Returns
    -------
    dict — {"content": str, "reasoning_details": list|None, "role": "assistant"}
    """
    if not OPENROUTER_API_KEY:
        raise RuntimeError(
            "OPENROUTER_API_KEY is not set. "
            "Add it to d:\\studymate\\.env and restart the server."
        )

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "StudyMate LMS",
    }

    payload: Dict = {
        "model": model or OPENROUTER_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "reasoning": {"enabled": True},
    }

    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        resp = await client.post(OPENROUTER_URL, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    choice = data["choices"][0]["message"]

    return {
        "role": "assistant",
        "content": choice.get("content", ""),
        "reasoning_details": choice.get("reasoning_details"),
    }
