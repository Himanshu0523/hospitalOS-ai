"""Tool wrappers around Node API calls. Every tool is scoped to the calling user's token."""
import os, httpx
from typing import Any

API_URL = os.getenv("HOSPITALOS_API_URL", "http://localhost:5000/api/v1")


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


async def api_get(token: str, path: str, params: dict | None = None) -> Any:
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.get(f"{API_URL}{path}", headers=_headers(token), params=params or {})
    if r.status_code >= 400:
        raise RuntimeError(f"GET {path} failed: {r.status_code} {r.text[:200]}")
    return r.json().get("data")


async def api_post(token: str, path: str, body: dict) -> Any:
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.post(f"{API_URL}{path}", headers=_headers(token), json=body)
    if r.status_code >= 400:
        raise RuntimeError(f"POST {path} failed: {r.status_code} {r.text[:200]}")
    return r.json().get("data")


# High-level helpers used by agents
async def find_patient_by_name(token: str, query: str):
    parts = query.strip().split()
    search_term = parts[0] if parts else query
    data = await api_get(token, "/patients", {"search": search_term, "limit": 20})
    items = data.get("items", [])
    if len(parts) > 1:
        lower_q = query.strip().lower()
        exact = [
            p for p in items
            if f"{p.get('firstName', '')} {p.get('lastName', '')}".strip().lower() == lower_q
        ]
        if exact:
            return exact
    return items


async def find_doctors(token: str, specialization: str | None = None):
    # For MVP: pull all doctor-role users; optionally filter
    data = await api_get(token, "/users", {"roleName": "doctor", "limit": 20})
    return data.get("items", [])


async def list_available_slots(token: str, doctor_id: str, from_iso: str, to_iso: str):
    data = await api_get(token, "/appointments", {
        "doctorId": doctor_id, "from": from_iso, "to": to_iso, "status": "scheduled", "limit": 100,
    })
    return data.get("items", [])


async def create_appointment_proposal(token: str, patient_id: str, doctor_id: str, appointment_date: str, reason: str):
    # Returns a PROPOSAL — does NOT call POST /appointments
    return {
        "proposal": {
            "patientId": patient_id,
            "doctorId": doctor_id,
            "appointmentDate": appointment_date,
            "reason": reason,
        },
        "requires_human_confirmation": True,
        "confirm_endpoint": "POST /appointments",
    }


async def submit_approval(token: str, action: str, resource_type: str, resource_id: str, payload: dict, reason: str):
    return await api_post(token, "/approvals", {
        "action": action, "resourceType": resource_type, "resourceId": resource_id,
        "payload": payload, "reason": reason,
    })