"""Appointment booking agent — LangGraph state machine.

Flow:
  1. Extract intent + entities from user message (patient name, specialty, time window)
  2. Look up patient (by name) via /patients
  3. Look up doctors via /users?roleName=doctor
  4. Check appointment slots for the requested doctor/window
  5. Produce a PROPOSAL — never auto-book
  6. Return to user with confirmation prompt; human must call POST /appointments
"""
import re
from datetime import datetime, timedelta, timezone

from langgraph.graph import StateGraph, END

from .state import AgentState
from . import tools


def _extract_intent(text: str) -> dict:
    """Very small regex-based extractor. Swap for an LLM call when you have an API key."""
    lower = text.lower()
    intent = "book_appointment" if any(w in lower for w in ("book", "schedule", "appointment")) else "unknown"
    # Find 'patient <name>' and stop before prepositions like with/for/on/at
    name_match = re.search(
        r"patient\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,2}?)(?=\s+(?:with|for|on|at)\b|[.,]|$)",
        text,
        re.IGNORECASE,
    )
    patient_query = name_match.group(1).strip() if name_match else None
    # Specialty keyword extraction
    specialty = None
    for s in ("cardiologist", "neurologist", "orthopedic", "pediatrician", "physician"):
        if s in lower:
            specialty = s
            break
    return {"intent": intent, "patient_query": patient_query, "specialty": specialty}


async def node_parse(state: AgentState, token: str) -> AgentState:
    if state["messages"]:
        last = state["messages"][-1]
        text = last.content if hasattr(last, "content") else last["content"]
    else:
        text = ""
    parsed = _extract_intent(text)
    state["intent"] = parsed["intent"]
    state["_parsed"] = parsed
    return state


async def node_find_patient(state: AgentState, token: str) -> AgentState:
    q = (state.get("_parsed") or {}).get("patient_query")
    if not q:
        state["result"] = {"error": "No patient name provided"}
        return state
    patients = await tools.find_patient_by_name(token, q)
    state["_patients"] = patients
    return state


async def node_find_doctor(state: AgentState, token: str) -> AgentState:
    specialty = (state.get("_parsed") or {}).get("specialty")
    doctors = await tools.find_doctors(token, specialty)
    state["_doctors"] = doctors
    return state


async def node_propose(state: AgentState, token: str) -> AgentState:
    patients = state.get("_patients", [])
    doctors = state.get("_doctors", [])
    if not patients:
        state["result"] = {"error": "No matching patients found"}
        return state
    if not doctors:
        state["result"] = {"error": "No matching doctors found"}
        return state

    patient = patients[0]
    doctor = doctors[0]

    # Propose a slot 24h from now (default) — a human must confirm
    when = (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()

    proposal = await tools.create_appointment_proposal(
        token,
        patient_id=patient["_id"],
        doctor_id=doctor["_id"],
        appointment_date=when,
        reason="AI-proposed appointment — human must confirm",
    )
    state["action_proposal"] = proposal
    state["requires_approval"] = True
    state["approved"] = False
    state["result"] = {
        "message": "Proposal ready. Human must confirm via POST /appointments.",
        "proposal": proposal,
        "candidate_patient": {
            "id": patient["_id"],
            "name": f"{patient.get('firstName', '')} {patient.get('lastName', '')}".strip(),
        },
        "candidate_doctor": {"id": doctor["_id"], "name": doctor.get("name")},
    }
    return state


def build_graph(token: str):
    g = StateGraph(AgentState)

    async def _parse(s: AgentState) -> AgentState:
        return await node_parse(s, token)

    async def _find_patient(s: AgentState) -> AgentState:
        return await node_find_patient(s, token)

    async def _find_doctor(s: AgentState) -> AgentState:
        return await node_find_doctor(s, token)

    async def _propose(s: AgentState) -> AgentState:
        return await node_propose(s, token)

    g.add_node("parse", _parse)
    g.add_node("find_patient", _find_patient)
    g.add_node("find_doctor", _find_doctor)
    g.add_node("propose", _propose)

    g.set_entry_point("parse")
    g.add_edge("parse", "find_patient")
    g.add_edge("find_patient", "find_doctor")
    g.add_edge("find_doctor", "propose")
    g.add_edge("propose", END)
    return g.compile()