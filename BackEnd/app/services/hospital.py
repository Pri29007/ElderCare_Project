import httpx
import math
import time
from typing import Optional

_hospital_cache: dict = {}
CACHE_TTL = 3600

def _cache_key(lat: float, lon: float) -> str:
    return f"{round(lat, 2)}_{round(lon, 2)}"

def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (math.sin(d_lat/2)**2 +
         math.cos(math.radians(lat1)) *
         math.cos(math.radians(lat2)) *
         math.sin(d_lon/2)**2)
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

async def find_nearest_hospitals(
    lat: float, lon: float, limit: int = 5
) -> list[dict]:
    key = _cache_key(lat, lon)

    if key in _hospital_cache:
        cached = _hospital_cache[key]
        if time.time() - cached["timestamp"] < CACHE_TTL:
            print(f"[HospitalFinder] Cache hit for {key}")
            return cached["data"]

    print(f"[HospitalFinder] Searching near {lat}, {lon}")
    result = await _try_overpass(lat, lon, limit)

    if not result:
        print("[HospitalFinder] Overpass failed, trying Nominatim...")
        result = await _try_nominatim(lat, lon, limit)

    if result:
        _hospital_cache[key] = {
            "data": result,
            "timestamp": time.time()
        }
        print(f"[HospitalFinder] Found: {len(result)}")
    else:
        print("[HospitalFinder] No hospitals found from any source")

    return result or []

async def _try_overpass(lat: float, lon: float, limit: int) -> list[dict]:
    endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
    ]

    query = f"""
[out:json][timeout:25];
(
  node["amenity"="hospital"](around:10000,{lat},{lon});
  node["amenity"="clinic"](around:10000,{lat},{lon});
  node["healthcare"="hospital"](around:10000,{lat},{lon});
  way["amenity"="hospital"](around:10000,{lat},{lon});
  way["healthcare"="hospital"](around:10000,{lat},{lon});
);
out center {limit};
"""

    for endpoint in endpoints:
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.post(
                    endpoint,
                    content=query,
                    headers={"Content-Type": "text/plain"}
                )

                if response.status_code != 200:
                    print(f"[Overpass] {endpoint} returned {response.status_code}")
                    continue

                data = response.json()
                elements = data.get("elements", [])

                if not elements:
                    print(f"[Overpass] {endpoint} returned empty elements")
                    continue

                hospitals = []
                for element in elements[:limit]:
                    tags = element.get("tags", {})

                    if element.get("type") == "node":
                        h_lat = element.get("lat")
                        h_lon = element.get("lon")
                    else:
                        center = element.get("center", {})
                        h_lat = center.get("lat")
                        h_lon = center.get("lon")

                    if not h_lat or not h_lon:
                        continue

                    name = (
                        tags.get("name") or
                        tags.get("name:en") or
                        tags.get("official_name") or
                        "Hospital"
                    )

                    hospitals.append({
                        "name": name,
                        "lat": h_lat,
                        "lon": h_lon,
                        "distance_km": round(haversine(lat, lon, h_lat, h_lon), 2),
                        "phone": (
                            tags.get("phone") or
                            tags.get("contact:phone") or
                            "Not available"
                        ),
                        "address": (
                            tags.get("addr:full") or
                            tags.get("addr:street") or
                            "Address not listed"
                        ),
                        "emergency": tags.get("emergency", "unknown")
                    })

                if hospitals:
                    hospitals.sort(key=lambda x: x["distance_km"])
                    print(f"[Overpass] Found {len(hospitals)} via {endpoint}")
                    return hospitals

        except Exception as e:
            print(f"[Overpass] {endpoint} error: {e}")
            continue

    return []

async def _try_nominatim(lat: float, lon: float, limit: int) -> list[dict]:
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={
                    "q": "hospital",
                    "format": "json",
                    "limit": limit,
                    "viewbox": f"{lon-0.1},{lat+0.1},{lon+0.1},{lat-0.1}",
                    "bounded": 1,
                    "addressdetails": 1
                },
                headers={"User-Agent": "ElderCareAI/1.0 emergency-finder"}
            )

            data = response.json()
            hospitals = []

            for place in data:
                h_lat = float(place.get("lat", 0))
                h_lon = float(place.get("lon", 0))
                hospitals.append({
                    "name": place.get("display_name", "Hospital").split(",")[0],
                    "lat": h_lat,
                    "lon": h_lon,
                    "distance_km": round(haversine(lat, lon, h_lat, h_lon), 2),
                    "phone": "Not available",
                    "address": place.get("display_name", ""),
                    "emergency": "unknown"
                })

            hospitals.sort(key=lambda x: x["distance_km"])
            print(f"[Nominatim] Found {len(hospitals)} hospitals")
            return hospitals

    except Exception as e:
        print(f"[Nominatim] Error: {e}")
        return []

async def get_address_from_coords(lat: float, lon: float) -> str:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"lat": lat, "lon": lon, "format": "json"},
                headers={"User-Agent": "ElderCareAI/1.0"}
            )
            data = response.json()
            return data.get("display_name", f"{lat}, {lon}")
    except Exception as e:
        print(f"[GeoCode] Error: {e}")
        return f"{lat}, {lon}"