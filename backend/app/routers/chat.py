"""Chat Router — WebSocket + REST Endpoints für LLM-Konversation."""

from __future__ import annotations

import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from app.services.base.llm_base import ChatMessage
from app.services.registry import get_registry

logger = logging.getLogger(__name__)
router = APIRouter(tags=["chat"])


# ---------------------------------------------------------------------------
# REST Endpoint
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    message: str
    history: list[dict] = []  # [{"role": "user"|"assistant", "content": "..."}]


class ChatResponse(BaseModel):
    reply: str
    model: str = ""


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Sendet eine Nachricht an das LLM und gibt die vollständige Antwort zurück."""
    llm = get_registry().llm

    # History zu ChatMessages konvertieren
    messages = [ChatMessage(role=m["role"], content=m["content"]) for m in request.history]
    messages.append(ChatMessage(role="user", content=request.message))

    result = await llm.chat(messages)
    return ChatResponse(reply=result.content, model=result.model)


# ---------------------------------------------------------------------------
# WebSocket Endpoint — Token-Streaming
# ---------------------------------------------------------------------------

@router.websocket("/ws/chat")
async def ws_chat(websocket: WebSocket):
    """WebSocket für Echtzeit-Token-Streaming vom LLM.

    Client sendet: {"message": "Hallo!", "history": [...]}
    Server streamt: {"type": "token", "data": "Ein"} ... {"type": "done", "data": ""}
    """
    await websocket.accept()
    llm = get_registry().llm

    try:
        while True:
            # Auf Nachricht vom Client warten
            raw = await websocket.receive_text()
            data = json.loads(raw)

            message = data.get("message", "")
            history = data.get("history", [])

            if not message:
                await websocket.send_json({"type": "error", "data": "Empty message"})
                continue

            # History aufbauen
            messages = [ChatMessage(role=m["role"], content=m["content"]) for m in history]
            messages.append(ChatMessage(role="user", content=message))

            # Token-Streaming
            full_response = ""
            try:
                async for token in llm.stream_chat(messages):
                    full_response += token
                    await websocket.send_json({"type": "token", "data": token})

                # Fertig-Signal mit vollständiger Antwort
                await websocket.send_json({"type": "done", "data": full_response})

            except Exception as e:
                logger.error("LLM streaming error: %s", e)
                await websocket.send_json({"type": "error", "data": str(e)})

    except WebSocketDisconnect:
        logger.info("Chat WebSocket disconnected.")
    except Exception as e:
        logger.error("Chat WebSocket error: %s", e)
