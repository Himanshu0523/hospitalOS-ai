"""
Safe AI tools. Each tool:
- calls the Node API with a bearer token
- returns structured data + disclaimers
- never writes clinical data
"""
import os
import httpx
from fastapi import HTTPException

API_URL = os.getenv("HOSPITALOS_API_URL", "http://localhost:5000/api/v1")
TOKEN = os.getenv("AI_SERVICE_TOKEN", "")


def _h() -> dict:
    token = os.getenv("AI_SERVICE_TOKEN", TOKEN)
    if not token:
        raise HTTPException(500, "AI_SERVICE_TOKEN not set")
    return {"Authorization": f"Bearer {token}"}


async def search_patients(q: str, limit: int = 10):
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"{API_URL}/patients", headers=_h(), params={"search": q, "limit": limit})
    if r.status_code != 200:
        raise HTTPException(r.status_code, r.text)
    return r.json()["data"]["items"]


async def upcoming_appointments(doctor_id: str | None = None, limit: int = 20):
    params: dict = {"limit": limit, "status": "scheduled"}
    if doctor_id:
        params["doctorId"] = doctor_id
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"{API_URL}/appointments", headers=_h(), params=params)
    if r.status_code != 200:
        raise HTTPException(r.status_code, r.text)
    return r.json()["data"]["items"]


async def analytics_overview():
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"{API_URL}/analytics/overview", headers=_h())
    if r.status_code != 200:
        raise HTTPException(r.status_code, r.text)
    return r.json()["data"]


async def propose_appointment(patient_id: str, doctor_id: str, when_iso: str, reason: str):
    """
    Returns a PROPOSAL — does not create the appointment.
    A human must call POST /appointments to confirm.
    """
    return {
        "proposal": {
            "patientId": patient_id,
            "doctorId": doctor_id,
            "appointmentDate": when_iso,
            "reason": reason,
        },
        "requires_human_confirmation": True,
        "confirm_endpoint": "POST /api/v1/appointments",
    }