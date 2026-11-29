
import os
import psycopg
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/database", tags=["Database"])


def get_database_connection():
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL is not configured.")

    return psycopg.connect(database_url, connect_timeout=10)


@router.get("/status")
def database_status():
    try:
        with get_database_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                result = cursor.fetchone()

        if result and result[0] == 1:
            return {"status": "connected", "database": "Supabase PostgreSQL"}

        raise RuntimeError("Database test returned an unexpected result.")

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed. Check DATABASE_URL in Render."
        )
