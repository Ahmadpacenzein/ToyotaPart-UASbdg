from typing import Any, Literal
from pydantic import BaseModel, Field


class HistoryItem(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    # Support both `question` (from existing App.tsx) and `message` (from API spec)
    question: str | None = Field(default=None, max_length=2000)
    message: str | None = Field(default=None, max_length=2000)
    mode: Literal["free", "template"] = "free"
    history: list[HistoryItem] = Field(default_factory=list, max_length=20)
    attachment: dict[str, Any] | None = None

    def get_user_text(self) -> str:
        text = self.question if self.question is not None else (self.message or "")
        return text.strip()


class GraphNodePayload(BaseModel):
    id: str
    label: str
    type: str
    properties: dict[str, Any] = Field(default_factory=dict)


class GraphEdgePayload(BaseModel):
    id: str
    source: str
    target: str
    label: str
    type: str
    properties: dict[str, Any] = Field(default_factory=dict)


class GraphPayload(BaseModel):
    nodes: list[GraphNodePayload] = Field(default_factory=list)
    edges: list[GraphEdgePayload] = Field(default_factory=list)


class ChatResponse(BaseModel):
    success: bool
    answer: str
    cypher: str | None = None
    parameters: dict[str, Any] = Field(default_factory=dict)
    raw_data: list[dict[str, Any]] = Field(default_factory=list)
    graph: GraphPayload = Field(default_factory=GraphPayload)
    metadata: dict[str, Any] = Field(default_factory=dict)
    follow_up: str | None = None
    # Fields expected by existing React frontend (src/App.tsx)
    error: str | None = None
    hopLabel: str | None = None
    focusNodeId: str | None = None
    highlightedNodeIds: list[str] = Field(default_factory=list)
    gdsBadges: list[str] = Field(default_factory=list)
    bullets: list[dict[str, Any]] | None = None


class HealthResponse(BaseModel):
    api: str
    neo4j: str
    groq: str
    model: str
    detail: str | None = None
