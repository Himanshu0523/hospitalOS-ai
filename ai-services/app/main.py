"""
HospitalOS AI Service — LangGraph-powered agent endpoints.

Design rules:
- Never talks to Mongo directly
- Every tool call goes through the Node API with the caller's bearer token
- Never auto-executes clinical or financial actions
- Proposes; a human confirms via the Node API
"""
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel
import os, time, httpx
from typing import Optional

from .agents.appointment_agent import build_graph
from .agents.state import AgentState

API_URL = os.getenv("HOSPITALOS_API_URL", "http://localhost:5000/api/v1")
app = FastAPI(title="HospitalOS AI Service", version="1.0.0")


class ChatRequest(BaseModel):
    message: str
    user_token: str           # the caller's own access token (never the AI service token for user actions)


def _user_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@app.get("/health")
def health():
    return {"status": "ok", "service": "hospitalos-ai"}


@app.post("/agents/appointment")
async def appointment_agent(req: ChatRequest):
    """
    Run the appointment booking agent.

    Flow:
      - state machine: parse → find_patient → find_doctor → propose
      - persists an AgentRun via the Node API
      - returns a proposal, not a booking
    """
    token = req.user_token
    started = time.time()

    # Validate the token by calling /auth/me
    async with httpx.AsyncClient(timeout=10) as c:
        me = await c.get(f"{API_URL}/auth/me", headers=_user_headers(token))
    if me.status_code != 200:
        raise HTTPException(401, "Invalid user token")

    user = me.json()["data"]["user"]

    graph = build_graph(token)
    state: AgentState = {
        "messages": [{"role": "user", "content": req.message}],
        "user_id": user["id"],
        "hospital_id": user["hospitalId"],
        "intent": None,
        "action_proposal": None,
        "requires_approval": False,
        "approved": False,
        "result": None,
    }

    try:
        final_state = await graph.ainvoke(state)
    except Exception as e:
        raise HTTPException(500, f"Agent failed: {e}")

    duration_ms = int((time.time() - started) * 1000)

    # Record the agent run via Node API
    run_payload = {
        "agentName": "appointment_agent",
        "intent": final_state.get("intent"),
        "input": {"message": req.message[:300]},
        "output": final_state.get("result"),
        "status": "pending_approval" if final_state.get("requires_approval") else "success",
        "durationMs": duration_ms,
        "requiresHumanApproval": bool(final_state.get("requires_approval")),
    }
    async with httpx.AsyncClient(timeout=10) as c:
        await c.post(f"{API_URL}/ai/agent-runs", headers=_user_headers(token), json=run_payload)

    return {
        "ai_generated": True,
        "disclaimer": "AI-proposed. Not a booking. A human must confirm.",
        "result": final_state.get("result"),
        "requires_approval": final_state.get("requires_approval"),
    }


# ── Tool endpoints (read-only) 

class SearchReq(BaseModel):
    q: str
    user_token: str


@app.post("/tools/search-patients")
async def tool_search_patients(req: SearchReq):
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"{API_URL}/patients", headers=_user_headers(req.user_token),
                        params={"search": req.q, "limit": 10})
    if r.status_code != 200:
        raise HTTPException(r.status_code, "Patient search failed")
    return {"ai_generated": True, "results": r.json()["data"]["items"]}