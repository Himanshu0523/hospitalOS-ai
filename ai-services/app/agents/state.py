"""Shared state passed through the LangGraph state machine."""
from typing import TypedDict, Annotated, Sequence
from langgraph.graph.message import add_messages


class AgentState(TypedDict, total=False):
    messages: Annotated[Sequence[dict], add_messages]
    user_id: str
    hospital_id: str
    intent: str | None
    action_proposal: dict | None
    requires_approval: bool
    approved: bool
    result: dict | None
    _parsed: dict | None
    _patients: list[dict]
    _doctors: list[dict]