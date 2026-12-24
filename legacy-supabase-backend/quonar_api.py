# Quonar API backend — Google Colab
# Run this cell after adding SUPABASE_SECRET_KEY to Colab Secrets.
# This API provides developer-owned API-key creation, listing and revocation.
# It does not yet expose SparkV1 inference; that will be connected separately.

import os
import re
import secrets
import string
import hashlib
from datetime import datetime, timezone
from typing import Optional

from google.colab import userdata
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import create_client

SUPABASE_URL = "https://yirrksqrdhgehpmmtohy.supabase.co"
SUPABASE_SECRET_KEY = userdata.get("SUPABASE_SECRET_KEY")

if not SUPABASE_SECRET_KEY:
    raise RuntimeError("Add SUPABASE_SECRET_KEY to Google Colab Secrets first.")

# Trusted server-side client. NEVER place this key in website files.
db = create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)

app = FastAPI(
    title="Quonar API",
    description="Developer API and API-key management for Quonar AI",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://quonar-ai.github.io"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

API_PREFIX = "qnr_api_"
ALPHABET = string.ascii_letters + string.digits

class CreateKeyRequest(BaseModel):
    name: str = Field(min_length=1, max_length=60)

def hash_api_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

def get_current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer access token.")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing bearer access token.")

    try:
        # Supabase validates the access token and returns its actual user.
        response = db.auth.get_user(token)
        user = response.user
        if not user:
            raise HTTPException(status_code=401, detail="Invalid or expired session.")
        return user
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")

@app.get("/")
def home():
    return {"name": "Quonar API", "version": "1.0.0", "status": "online"}

@app.get("/health")
def health():
    try:
        db.table("api_keys").select("id").limit(1).execute()
        return {"api": "online", "database": "connected"}
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable.")

@app.get("/v1/keys")
def list_api_keys(user=Depends(get_current_user)):
    try:
        result = (
            db.table("api_keys")
            .select("id,name,key_prefix,status,created_at,last_used_at,revoked_at")
            .eq("user_id", user.id)
            .order("created_at", desc=True)
            .execute()
        )
        return {"keys": result.data or []}
    except Exception:
        raise HTTPException(status_code=500, detail="Could not load API keys.")

@app.post("/v1/keys")
def create_api_key(payload: CreateKeyRequest, user=Depends(get_current_user)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Key name is required.")

    suffix = "".join(secrets.choice(ALPHABET) for _ in range(32))
    raw_key = API_PREFIX + suffix
    key_hash = hash_api_key(raw_key)
    key_prefix = raw_key[:16]

    try:
        result = db.table("api_keys").insert({
            "user_id": user.id,
            "name": name,
            "key_prefix": key_prefix,
            "key_hash": key_hash,
            "status": "active"
        }).execute()
        if not result.data:
            raise RuntimeError("Insert returned no row.")
        row = result.data[0]
        return {
            "id": row["id"],
            "name": name,
            "key_prefix": key_prefix,
            "api_key": raw_key,
            "warning": "Copy this key now. It will not be shown again."
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Could not create API key.")

@app.delete("/v1/keys/{key_id}")
def revoke_api_key(key_id: str, user=Depends(get_current_user)):
    try:
        result = (
            db.table("api_keys")
            .update({
                "status": "revoked",
                "revoked_at": datetime.now(timezone.utc).isoformat()
            })
            .eq("id", key_id)
            .eq("user_id", user.id)
            .eq("status", "active")
            .execute()
        )
        if not result.data:
            raise HTTPException(status_code=404, detail="Active API key not found.")
        return {"success": True, "message": "API key revoked."}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Could not revoke API key.")

print("Quonar FastAPI backend loaded.")
print("Endpoints: GET /health, GET /v1/keys, POST /v1/keys, DELETE /v1/keys/{key_id}")
print("Start the server with: import uvicorn; uvicorn.run(app, host='0.0.0.0', port=8000)")
