import base64
import hashlib
import hmac
import json
import time
import secrets
from typing import Optional
from fastapi import Header, HTTPException, status
from app.core.config import settings


def _b64_encode(data: bytes) -> str:
    """URL-safe base64 encoding without padding."""
    return base64.urlsafe_b64encode(data).decode("utf-8").rstrip("=")


def _b64_decode(data: str) -> bytes:
    """URL-safe base64 decoding with padding restoration."""
    padding = "=" * (4 - (len(data) % 4)) if len(data) % 4 != 0 else ""
    return base64.urlsafe_b64decode((data + padding).encode("utf-8"))


def create_admin_token(role: str = "admin", hours: int = 12) -> str:
    """Generate a tamper-proof HMAC-SHA256 bearer token for authenticated administrative sessions."""
    header = {"alg": "HS256", "typ": "JWT"}
    now = int(time.time())
    payload = {
        "sub": "betterlab-admin",
        "role": role,
        "iat": now,
        "exp": now + (hours * 3600),
    }

    hdr_b64 = _b64_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    message = f"{hdr_b64}.{payload_b64}"

    signature = hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    sig_b64 = _b64_encode(signature)

    return f"{message}.{sig_b64}"


def verify_admin_token(token: str) -> bool:
    """Verify the signature and expiration timestamp of an admin bearer token."""
    if not token or not isinstance(token, str):
        return False

    parts = token.strip().split(".")
    if len(parts) != 3:
        return False

    hdr_b64, payload_b64, sig_b64 = parts
    message = f"{hdr_b64}.{payload_b64}"

    expected_sig = hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    expected_sig_b64 = _b64_encode(expected_sig)

    # Constant-time comparison to prevent timing attacks
    if not secrets.compare_digest(sig_b64, expected_sig_b64):
        return False

    try:
        payload_bytes = _b64_decode(payload_b64)
        payload = json.loads(payload_bytes.decode("utf-8"))
        if payload.get("role") != "admin":
            return False
        exp = payload.get("exp", 0)
        if time.time() > exp:
            return False
        return True
    except Exception:
        return False


def get_current_admin(authorization: Optional[str] = Header(None)) -> bool:
    """FastAPI security dependency enforcing authenticated Administrator credentials for sensitive endpoints."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrator authentication required. Please unlock Admin mode with passcode.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    parts = authorization.strip().split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format. Expected 'Bearer <token>'.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = parts[1]
    if not verify_admin_token(token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin session expired or invalid. Please re-enter Admin passcode.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return True


def get_optional_admin(authorization: Optional[str] = Header(None)) -> bool:
    """Dependency that checks if the request has a valid admin token without raising an exception."""
    if not authorization:
        return False
    parts = authorization.strip().split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return False
    return verify_admin_token(parts[1])


def hash_password(raw_password: str) -> str:
    """Hash password using salt + SHA-256 for role authentication."""
    salt = secrets.token_hex(8)
    h = hashlib.sha256(f"{salt}:{raw_password}".encode("utf-8")).hexdigest()
    return f"{salt}:{h}"


def verify_password(raw_password: str, hashed: str) -> bool:
    """Verify password against salt:sha256 hash."""
    if not hashed or ":" not in hashed:
        return False
    salt, expected = hashed.split(":", 1)
    actual = hashlib.sha256(f"{salt}:{raw_password}".encode("utf-8")).hexdigest()
    return hmac.compare_digest(actual, expected)
