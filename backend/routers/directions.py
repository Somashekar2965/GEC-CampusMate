"""Directions router for CampusMate Multi-Floor Indoor Wayfinding."""

from fastapi import APIRouter, Query, HTTPException
from typing import Optional, Dict, List, Any

from backend.services.layout_builder import (
    shortest_path_floor,
    shortest_path_floor2,
    resolve_room_to_node,
    get_room_info,
    generate_turn_by_turn_directions,
    get_all_verified_rooms,
    get_rooms_by_department,
    get_floor_bundle,
    FLOOR2_ROOMS,
    FLOOR2_GRAPH,
    generate_floor2_dataset,
)

router = APIRouter(tags=["directions"])


def _compute_floor_directions(start: str, destination: str, floor: str = "2") -> dict:
    if not destination:
        raise HTTPException(status_code=400, detail="Destination room number is required.")

    graph, rooms, _, floor_label = get_floor_bundle(floor)
    start_key = start.strip() if start else ("entrance_rotunda" if "entrance_rotunda" in graph else next(iter(graph)))
    start_node = resolve_room_to_node(start_key, floor)
    dest_node = resolve_room_to_node(destination, floor)

    if not dest_node:
        raise HTTPException(
            status_code=400,
            detail=f"Destination room '{destination}' not found on {floor_label}.",
        )
    if not start_node:
        raise HTTPException(
            status_code=400,
            detail=f"Starting location '{start}' not found on {floor_label}.",
        )

    path_data = shortest_path_floor(start_key, destination, floor=floor)
    if not path_data.get("success"):
        raise HTTPException(
            status_code=400,
            detail=path_data.get("error", "Pathfinding failed."),
        )

    start_info = get_room_info(start_key, floor)
    dest_info = get_room_info(destination, floor)
    dest_label = f"{dest_info['name']} (Room {dest_info['room_number']})" if dest_info else dest_node
    turn_directions = generate_turn_by_turn_directions(path_data, floor=floor, dest_label=dest_label)

    return {
        "success": True,
        "floor": floor,
        "floor_label": floor_label,
        "start": start or "Main Entrance Rotunda",
        "start_node": start_node,
        "destination": destination,
        "destination_room": dest_info["name"] if dest_info else dest_node,
        "destination_department": dest_info.get("department", "Unknown") if dest_info else "Unknown",
        "destination_verified": dest_info.get("verified", False) if dest_info else False,
        "total_distance_m": path_data.get("total_distance_m"),
        "path": path_data.get("path", []),
        "via_nodes": path_data.get("via_nodes", []),
        "turn_by_turn": turn_directions,
        "path_instructions": _format_path_instructions(path_data, start_info, floor_label),
        "metadata": {
            "algorithm": f"Dijkstra on {floor_label} corridor graph",
            "total_nodes_in_graph": len(graph),
            "total_rooms": len(rooms),
            "verified_rooms": sum(1 for r in rooms.values() if r.get("verified", False)),
        },
    }


@router.get("/second-floor")
async def second_floor_directions(
    start: str = Query(
        "", description="Starting room number or location (e.g., '316' for CSE HOD Room)."
    ),
    destination: str = Query(
        "", description="Destination room number (e.g., '344' for AIML HOD Room)."
    ),
) -> dict:
    """Get turn-by-turn directions between any two Second Floor rooms at GEC Hassan."""
    return _compute_floor_directions(start=start, destination=destination, floor="2")


@router.get("/floor/{floor}/route")
async def floor_directions(
    floor: str,
    start: str = Query("", description="Starting room number or corridor node."),
    destination: str = Query(..., description="Destination room number."),
) -> dict:
    """Get turn-by-turn directions on Ground (0), First (1), or Second (2) Floor."""
    if floor not in ("0", "1", "2"):
        raise HTTPException(status_code=400, detail="Floor must be '0', '1', or '2'.")
    return _compute_floor_directions(start=start, destination=destination, floor=floor)


@router.get("/floor/{floor}/rooms")
async def get_floor_rooms(floor: str) -> dict:
    """Get rooms and metadata for Ground (0), First (1), or Second (2) Floor."""
    if floor not in ("0", "1", "2"):
        raise HTTPException(status_code=400, detail="Floor must be '0', '1', or '2'.")
    graph, rooms, coords, floor_label = get_floor_bundle(floor)
    return {
        "floor": floor,
        "floor_label": floor_label,
        "total_rooms": len(rooms),
        "verified_rooms": sum(1 for r in rooms.values() if r.get("verified", False)),
        "graph_nodes": len(graph),
        "rooms": [
            {
                "room_number": room_num,
                "name": info["name"],
                "department": info.get("department", "Unknown"),
                "verified": info.get("verified", False),
                "node": info.get("node"),
                "door": info.get("door"),
                "entry": info.get("entry"),
            }
            for room_num, info in sorted(rooms.items())
        ],
    }


@router.get("/room-info/{room_number}")
async def get_room_info_endpoint(
    room_number: str,
    floor: str = Query("2", description="Floor number: '0', '1', or '2'"),
) -> dict:
    """Get detailed information about a specific room."""
    room_info = get_room_info(room_number, floor=floor)

    if not room_info:
        raise HTTPException(
            status_code=404,
            detail=f"Room '{room_number}' not found in floor {floor} dataset.",
        )

    dept = room_info.get("department", "")
    nearby_rooms = get_rooms_by_department(dept, floor=floor) if dept else []

    return {
        "room_number": room_number,
        "name": room_info["name"],
        "department": room_info.get("department", "Unknown"),
        "verified": room_info.get("verified", False),
        "floor_label": room_info.get("floor", "Second Floor"),
        "floor": int(floor) if floor in ("0", "1", "2") else 2,
        "graph_node": room_info.get("node", None),
        "door": room_info.get("door"),
        "entry": room_info.get("entry"),
        "nearby_rooms": [
            {"room_number": r["room_number"], "name": r["name"]}
            for r in nearby_rooms[:5]
        ],
    }


@router.get("/verified-rooms")
async def get_verified_rooms_endpoint(floor: str = Query("2")) -> dict:
    """Get all verified rooms with department mappings."""
    _, rooms, _, floor_label = get_floor_bundle(floor)
    verified = get_all_verified_rooms(floor=floor)

    return {
        "floor": floor,
        "floor_label": floor_label,
        "total_verified": len(verified),
        "total_rooms": len(rooms),
        "verified_rooms": [
            {
                "room_number": r["room_number"],
                "name": r["name"],
                "department": r.get("department", "Unknown"),
            }
            for r in sorted(verified, key=lambda x: x["room_number"])
        ],
    }


@router.get("/department/{department}")
async def get_department_rooms_endpoint(department: str, floor: str = Query("2")) -> dict:
    """Get all rooms belonging to a specific department on the requested floor."""
    rooms = get_rooms_by_department(department, floor=floor)

    return {
        "department": department,
        "floor": floor,
        "room_count": len(rooms),
        "rooms": [
            {
                "room_number": r["room_number"],
                "name": r["name"],
                "verified": r.get("verified", False),
            }
            for r in sorted(rooms, key=lambda x: x["room_number"])
        ],
    }


@router.post("/route")
async def compute_route(payload: dict) -> dict:
    """POST endpoint for computing routes on any floor."""
    start = payload.get("start", "")
    destination = payload.get("destination", "")
    floor = str(payload.get("floor", "2"))

    if not destination:
        raise HTTPException(status_code=400, detail="Destination is required.")

    return _compute_floor_directions(start=start, destination=destination, floor=floor)


def _format_path_instructions(
    path_data: Dict[str, Any],
    start_info: Optional[Dict] = None,
    floor_label: str = "Second Floor",
) -> List[str]:
    path = path_data.get("path", [])
    via_nodes = path_data.get("via_nodes", [])

    if not path:
        return ["No path available."]

    instructions = []
    if start_info:
        instructions.append(f"Start at {start_info['name']} (Room {start_info['room_number']})")
    else:
        instructions.append(f"Start from corridor location on {floor_label}")

    if via_nodes:
        unique_via = list(dict.fromkeys(via_nodes))
        instructions.append(f"Path crosses through: {', '.join(unique_via)}")

    distance = path_data.get("total_distance_m")
    if distance is not None:
        instructions.append(f"Total corridor distance: {distance} meters")

    return instructions
