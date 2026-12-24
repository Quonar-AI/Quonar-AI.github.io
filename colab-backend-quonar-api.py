# Quonar API — Firebase Admin / Firestore backend for Google Colab
# Add FIREBASE_SERVICE_ACCOUNT_JSON to Colab Secrets as the full service-account
# JSON text. Never put this credential in the website or a public repository.

import hashlib
import hmac
import json
import secrets
import string
from datetime import datetime, timezone
from typing import Optional

from google.colab import userdata
import firebase_admin
from firebase_admin import credentials, auth, firestore
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from fastapi import Request

SERVICE_ACCOUNT_JSON = userdata.get("FIREBASE_SERVICE_ACCOUNT_JSON")
if not SERVICE_ACCOUNT_JSON:
    raise RuntimeError("Add FIREBASE_SERVICE_ACCOUNT_JSON to Google Colab Secrets.")

# Optional server-only pepper makes stored API-key hashes harder to attack if
# the database is exposed. Set QUONAR_API_KEY_PEPPER in Colab Secrets.
API_KEY_PEPPER = userdata.get("QUONAR_API_KEY_PEPPER") or ""
if not API_KEY_PEPPER:
    raise RuntimeError("Add a long random QUONAR_API_KEY_PEPPER to Colab Secrets.")

try:
    service_account_info = json.loads(SERVICE_ACCOUNT_JSON)
    cred = credentials.Certificate(service_account_info)
    firebase_admin.initialize_app(cred, {"projectId": "quonarai-386a3"})
except ValueError:
    # Allows safe reruns in the same Colab runtime.
    if not firebase_admin._apps:
        raise

db = firestore.client()
app = FastAPI(title="Quonar API", description="Quonar developer API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://quonar-ai.github.io"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

PREFIX = "qnr_api_"
ALPHABET = string.ascii_letters + string.digits

class CreateKeyRequest(BaseModel):
    name: str = Field(min_length=1, max_length=60)

class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=6000)

class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)

def hash_api_key(raw_key: str) -> str:
    return hmac.new(API_KEY_PEPPER.encode(), raw_key.encode(), hashlib.sha256).hexdigest()

def get_current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing Firebase ID token.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        decoded = auth.verify_id_token(token, check_revoked=True)
        return decoded
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired Firebase session.")

@app.get("/")
def home():
    return {"name": "Quonar API", "version": "2.0.0", "status": "online"}

@app.get("/health")
def health():
    try:
        next(db.collection("api_keys").limit(1).stream(), None)
        return {"api": "online", "database": "connected", "auth": "firebase"}
    except Exception:
        raise HTTPException(status_code=503, detail="Firestore unavailable.")

@app.get("/v1/keys")
def list_api_keys(user=Depends(get_current_user)):
    try:
        docs = db.collection("api_keys").where("user_id", "==", user["uid"]).stream()
        rows = []
        for doc in docs:
            item = doc.to_dict()
            rows.append({
                "id": doc.id,
                "name": item.get("name", ""),
                "key_prefix": item.get("key_prefix", ""),
                "status": item.get("status", "active"),
                "created_at": item.get("created_at"),
                "last_used_at": item.get("last_used_at"),
                "revoked_at": item.get("revoked_at"),
            })
        rows.sort(key=lambda x: x.get("created_at") or "", reverse=True)
        return {"keys": rows}
    except Exception:
        raise HTTPException(status_code=500, detail="Could not load API keys.")

@app.post("/v1/keys")
def create_api_key(payload: CreateKeyRequest, user=Depends(get_current_user)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Key name is required.")
    raw_key = PREFIX + "".join(secrets.choice(ALPHABET) for _ in range(32))
    key_hash = hash_api_key(raw_key)
    key_prefix = raw_key[:16]
    now = datetime.now(timezone.utc).isoformat()
    try:
        ref = db.collection("api_keys").document(key_hash)
        ref.create({
            "user_id": user["uid"], "name": name, "key_prefix": key_prefix,
            "status": "active", "created_at": now, "last_used_at": None,
            "revoked_at": None,
        })
        return {"id": key_hash, "name": name, "key_prefix": key_prefix,
                "api_key": raw_key, "warning": "Copy this key now. It will not be shown again."}
    except Exception:
        raise HTTPException(status_code=500, detail="Could not create API key.")

@app.delete("/v1/keys/{key_id}")
def revoke_api_key(key_id: str, user=Depends(get_current_user)):
    try:
        ref = db.collection("api_keys").document(key_id)
        snap = ref.get()
        if not snap.exists:
            raise HTTPException(status_code=404, detail="API key not found.")
        item = snap.to_dict()
        if item.get("user_id") != user["uid"] or item.get("status") != "active":
            raise HTTPException(status_code=404, detail="Active API key not found.")
        ref.update({"status": "revoked", "revoked_at": datetime.now(timezone.utc).isoformat()})
        return {"success": True, "message": "API key revoked."}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Could not revoke API key.")

# Call this helper from the future /v1/chat route to authenticate a Quonar key.
def verify_quonar_api_key(raw_key: str):
    if not raw_key or not raw_key.startswith(PREFIX):
        return None
    snap = db.collection("api_keys").document(hash_api_key(raw_key)).get()
    if not snap.exists:
        return None
    item = snap.to_dict()
    if item.get("status") != "active":
        return None
    db.collection("api_keys").document(snap.id).update({"last_used_at": datetime.now(timezone.utc).isoformat()})
    return item


@app.post("/v1/chat")
def chat(payload: ChatRequest, x_api_key: Optional[str] = Header(default=None)):
    """Generate a SparkV1 answer. Requires an active Quonar API key."""
    key_record = verify_quonar_api_key(x_api_key or "")
    if not key_record:
        raise HTTPException(status_code=401, detail="Invalid, revoked, or missing Quonar API key.")
    # The Colab notebook must load SparkV1 and expose `model` and `tokenizer`.
    if "model" not in globals() or "tokenizer" not in globals():
        raise HTTPException(status_code=503, detail="SparkV1 is not loaded in the Colab runtime yet.")
    try:
        import torch
        messages = [{"role": m.role, "content": m.content} for m in payload.messages]
        # Use the model's chat template when available; otherwise use a simple prompt.
        if hasattr(tokenizer, "apply_chat_template"):
            input_ids = tokenizer.apply_chat_template(
                messages, add_generation_prompt=True, return_tensors="pt"
            ).to(model.device)
        else:
            prompt = "\n".join(f"{m['role']}: {m['content']}" for m in messages) + "\nassistant:"
            input_ids = tokenizer(prompt, return_tensors="pt").input_ids.to(model.device)
        with torch.inference_mode():
            output = model.generate(
                input_ids, max_new_tokens=400, do_sample=True, temperature=0.7,
                top_p=0.9, pad_token_id=tokenizer.eos_token_id
            )
        generated = output[0][input_ids.shape[-1]:]
        reply = tokenizer.decode(generated, skip_special_tokens=True).strip()
        return {"reply": reply}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail="SparkV1 generation failed: " + str(exc)[:180])

print("Quonar Firebase backend loaded.")
print("Endpoints: GET /health, GET/POST /v1/keys, DELETE /v1/keys/{key_id}, POST /v1/chat")
print("Start with: import uvicorn; uvicorn.run(app, host='0.0.0.0', port=8000)")
