"""Directions endpoint router for CampusMate."""

from fastapi import APIRouter, Query
import os
from urllib.parse import quote_plus

router = APIRouter(prefix="/api", tags=["directions"])


@router.get("/directions")
def google_maps_directions(
    origin: str = Query("", description="Starting point (address or 'lat,lng'). Empty = user location prompt."),
    destination: str = Query("Government Engineering College Hassan, B.M. Road, Hassan, Karnataka, India", description="Destination"),
    mode: str = Query("driving", description="driving|walking|bicycling|transit"),
) -> dict:
    """Build a Google Maps directions URL (and fetch live route data if GOOGLE_MAPS_API_KEY is set)."""
    maps_url = (
        "https://www.google.com/maps/dir/?api=1"
        f"&origin={quote_plus(origin) if origin else ''}"
        f"&destination={quote_plus(destination)}"
        f"&travelmode={quote_plus(mode)}"
    )
    if not origin:
        maps_url = maps_url.replace("&origin=", "")

    result = {
        "maps_url": maps_url,
        "origin": origin or "Your location",
        "destination": destination,
        "mode": mode,
    }

    api_key = os.getenv("GOOGLE_MAPS_API_KEY", "")
    if api_key and origin:
        try:
            import requests
            resp = requests.get(
                "https://maps.googleapis.com/maps/api/directions/json",
                params={"origin": origin, "destination": destination, "mode": mode, "key": api_key},
                timeout=15,
            )
            data = resp.json()
            result["api_status"] = data.get("status")
            if data.get("routes"):
                route = data["routes"][0]
                leg = route["legs"][0]
                result["summary"] = route.get("summary")
                result["distance"] = leg["distance"]["text"]
                result["duration"] = leg["duration"]["text"]
                result["start_address"] = leg["start_address"]
                result["end_address"] = leg["end_address"]
            else:
                result["api_error"] = data.get("error_message", data.get("status"))
        except Exception as exc:  # noqa: BLE001
            result["api_error"] = str(exc)
    else:
        result["note"] = (
            "Set GOOGLE_MAPS_API_KEY to also fetch live route distance/duration. "
            "The maps_url works without any key."
        )

    return result