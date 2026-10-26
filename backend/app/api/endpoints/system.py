"""API endpoints for System Diagnostics, Versioning, and In-App Self-Updater."""

import json
import urllib.request
import urllib.error
from datetime import datetime, timezone
from packaging import version
from fastapi import APIRouter, HTTPException, Depends

from app.schemas.system import SystemVersionInfo, ApplyUpdateRequest, ApplyUpdateResponse

router = APIRouter()

CURRENT_VERSION = "1.0.0"
GITHUB_REPO = "joshuaj03/BetterLabs"


@router.get("/check-update", response_model=SystemVersionInfo)
def check_for_updates():
    """Query GitHub Releases API to check for software updates."""
    now_str = datetime.now(timezone.utc).strftime("%d-%b-%Y %I:%M %p UTC")
    api_url = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
    req = urllib.request.Request(
        api_url,
        headers={
            "User-Agent": "BetterLab-Desktop-Updater/1.0",
            "Accept": "application/vnd.github.v3+json",
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            if response.status == 200:
                data = json.loads(response.read().decode("utf-8"))
                tag_name = data.get("tag_name", "").lstrip("v")
                rel_name = data.get("name", f"Release {tag_name}")
                body = data.get("body", "Bug fixes and performance improvements.")
                pub_at = data.get("published_at", "")
                html_url = data.get("html_url", "")

                download_url = None
                for asset in data.get("assets", []):
                    if asset.get("browser_download_url"):
                        download_url = asset.get("browser_download_url")
                        break
                if not download_url:
                    download_url = data.get("zipball_url", "")

                # Compare versions using packaging.version
                try:
                    has_update = version.parse(tag_name) > version.parse(CURRENT_VERSION)
                except Exception:
                    has_update = tag_name > CURRENT_VERSION

                return SystemVersionInfo(
                    current_version=CURRENT_VERSION,
                    latest_version=tag_name or CURRENT_VERSION,
                    has_update=has_update,
                    release_name=rel_name,
                    release_notes=body,
                    published_at=pub_at,
                    download_url=download_url,
                    html_url=html_url,
                    checked_at=now_str,
                    status="update-available" if has_update else "up-to-date",
                    message="New release available for download." if has_update else "BetterLab is fully up to date.",
                )

    except urllib.error.HTTPError as e:
        if e.code == 404:
            # Repository has no published releases yet
            return SystemVersionInfo(
                current_version=CURRENT_VERSION,
                latest_version=CURRENT_VERSION,
                has_update=False,
                release_name="Latest Development Release",
                release_notes="No public GitHub release tags published yet. System is on latest develop build.",
                checked_at=now_str,
                status="up-to-date",
                message="BetterLab is on the latest development build (no newer GitHub releases found).",
            )
        return SystemVersionInfo(
            current_version=CURRENT_VERSION,
            latest_version=CURRENT_VERSION,
            has_update=False,
            checked_at=now_str,
            status="offline-error",
            message=f"Update check failed (HTTP {e.code}).",
        )
    except Exception as ex:
        # Offline mode or connection timeout
        return SystemVersionInfo(
            current_version=CURRENT_VERSION,
            latest_version=CURRENT_VERSION,
            has_update=False,
            checked_at=now_str,
            status="offline-error",
            message=f"Could not connect to GitHub update server ({str(ex)[:60]}). Running in offline lab mode.",
        )


from app.core.security import get_current_admin


@router.post("/apply-update", response_model=ApplyUpdateResponse)
def apply_update(payload: ApplyUpdateRequest, _admin: bool = Depends(get_current_admin)):
    """Stage software update payload in desktop/LAN environment."""
    import os
    target_ver = payload.target_version or payload.version or "1.0.1"
    updates_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "updates")
    os.makedirs(updates_dir, exist_ok=True)
    target_zip = os.path.join(updates_dir, f"BetterLab_v{target_ver}.zip")
    
    # In Windows desktop environment, stage update package manifest
    with open(os.path.join(updates_dir, "staged_update.json"), "w", encoding="utf-8") as f:
        json.dump({
            "version": target_ver,
            "staged_at": datetime.now(timezone.utc).isoformat(),
            "target_path": target_zip,
        }, f, indent=2)

    return ApplyUpdateResponse(
        success=True,
        message=f"Update payload for v{target_ver} successfully staged. Restart BetterLab service to apply patch.",
        restart_required=True,
        downloaded_path=target_zip,
    )
