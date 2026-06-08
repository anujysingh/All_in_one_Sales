class AIService:
    """Provider-agnostic AI service abstraction layer."""

    def __init__(self, provider: str = "mock"):
        self.provider = provider

    async def enrich_lead(self, name: str, company: str, industry: str = "") -> dict:
        """Enrich a lead with AI-generated insights."""
        return {
            "score": 85,
            "insights": [
                f"{company} shows strong buying signals based on recent activity",
                "Decision-maker engagement detected — 3 email opens in 48 hours",
                f"Industry ({industry}) growth rate suggests budget expansion",
            ],
        }

    async def generate_pitch(self, company: str, industry: str, pain_point: str, context: str = "", template: str = "cold_outreach") -> dict:
        """Generate a personalized sales pitch."""
        pitch = f"""Dear Decision Maker,

I noticed that {company} has been making impressive strides in the {industry} space. However, I understand that many companies in your sector face challenges with {pain_point or 'scaling their sales operations efficiently'}.

At AllinOneSales, we've helped similar companies reduce manual sales tasks by 70% while increasing conversion rates by 45%. Our AI-powered platform automates:

• Lead enrichment and intelligent scoring
• Multi-channel follow-up sequences
• Personalized pitch generation (like this one!)

{f'Given that {context}, I believe we could add significant value to your team.' if context else 'I believe we could add significant value to your sales operations.'}

Would you be open to a quick 15-minute demo this week to explore how we can help {company} achieve similar results?

Best regards,
Your Sales Team"""

        return {
            "content": pitch,
            "personalization_score": 92,
            "engagement_prediction": "High",
            "tone": "Professional",
        }

    async def chat_response(self, message: str) -> str:
        """Generate a chat response."""
        responses = {
            "hot leads": "Based on your pipeline data, you have 15 hot leads with scores above 80. The top 3 are: Acme Corp (95), TechStart Inc (88), and DataSystems (82). Would you like me to draft follow-up emails for them?",
            "generate email": "I can help you craft a personalized email. Which lead would you like to target? I'll use their engagement data and AI insights to create a compelling message.",
            "summary": "Here's your weekly summary:\n• 195 new leads (+24% vs last week)\n• $72,000 in revenue (120% of target)\n• 42% response rate on follow-ups\n• 3 deals close to closing worth $133,000 total",
        }
        
        key = message.lower().strip()
        for keyword, response in responses.items():
            if keyword in key:
                return response
        
        return f"I understand you're asking about '{message}'. Let me analyze your sales data to provide the best recommendation. Based on your current pipeline, I suggest focusing on your top 5 qualified leads and sending personalized follow-ups today."

ai_service = AIService()
