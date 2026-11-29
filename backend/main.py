
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from dataset import router as dataset_router
from ai import router as ai_router
from auth import router as auth_router


app = FastAPI(
    title="InsightIQ API",
    description="Backend for the InsightIQ AI Data Analyst",
    version="1.2.0",
)


# Local development origins
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# Add the deployed frontend URL through Render environment settings.
frontend_url = os.getenv("FRONTEND_URL", "").strip()

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "InsightIQ backend is running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


@app.get("/api/test")
def test_api():
    return {
        "message": "InsightIQ API connection successful"
    }


app.include_router(dataset_router)
app.include_router(ai_router)
app.include_router(auth_router)
