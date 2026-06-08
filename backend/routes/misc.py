from fastapi import APIRouter
from backend.schemas import PitchGenerateRequest, PitchResponse, ChatRequest, ChatResponse, DashboardKPIs
from backend.services.ai_service import ai_service

pitch_router = APIRouter(prefix="/pitches", tags=["Pitches"])
chat_router = APIRouter(prefix="/chat", tags=["Chat"])
analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])

@pitch_router.post("/generate")
async def generate_pitch(data: PitchGenerateRequest):
    result = await ai_service.generate_pitch(
        company=data.company,
        industry=data.industry or "",
        pain_point=data.pain_point or "",
        context=data.context or "",
        template=data.template,
    )
    return result

@pitch_router.get("")
def list_pitches():
    return {"data": [], "total": 0, "page": 1, "limit": 20, "total_pages": 1}

@chat_router.post("", response_model=ChatResponse)
async def chat(data: ChatRequest):
    response = await ai_service.chat_response(data.message)
    return ChatResponse(response=response)

@analytics_router.get("/dashboard", response_model=DashboardKPIs)
def dashboard_kpis():
    return DashboardKPIs()

@analytics_router.get("/pipeline")
def pipeline_data():
    return {
        "data": [
            {"name": "New Leads", "value": 45, "color": "#8b5cf6"},
            {"name": "Qualified", "value": 32, "color": "#3b82f6"},
            {"name": "Proposal", "value": 18, "color": "#06b6d4"},
            {"name": "Negotiation", "value": 12, "color": "#10b981"},
            {"name": "Closed Won", "value": 8, "color": "#22c55e"},
        ]
    }

@analytics_router.get("/team")
def team_performance():
    return {
        "data": [
            {"name": "Emily Rodriguez", "deals": 14, "revenue": 142000, "conversion": 31},
            {"name": "Sarah Johnson", "deals": 12, "revenue": 125000, "conversion": 28},
            {"name": "Michael Chen", "deals": 10, "revenue": 98000, "conversion": 22},
            {"name": "David Kim", "deals": 8, "revenue": 76000, "conversion": 19},
        ]
    }
