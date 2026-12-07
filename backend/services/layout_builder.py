"""
Multi-Floor Indoor Wayfinding & Turn-by-Turn Navigation System
CampusMate - GEC Hassan (4GH)

Provides:
1. Horizontal (landscape 1600x920) blueprint corridor graphs for Ground (0), First (1), and Second (2) Floors
2. Exact per-room doorway/corridor entry nodes (entry_<room>) snapped directly onto corridor segments
3. Second Floor 55-room dataset (13 verified rooms, 20 visible blueprint rooms, 22 structured unassigned slots)
4. Corridor-only Dijkstra shortest-path routing and orthogonal turn-by-turn directions
"""

import heapq
import math
import re
from typing import Dict, List, Optional, Tuple, Any


SCALE_M_PER_UNIT = 0.05  # 100 SVG units = 5.0 meters


def _dist_m(c1: Tuple[float, float], c2: Tuple[float, float]) -> float:
    return round(math.hypot(c2[0] - c1[0], c2[1] - c1[1]) * SCALE_M_PER_UNIT, 1)


def _compute_door_and_entry(
    room_num: str,
    info: Dict[str, Any],
) -> Tuple[Tuple[float, float], Tuple[float, float]]:
    rect = info["rect"]
    x, y, w, h = rect["x"], rect["y"], rect["w"], rect["h"]
    side = info["doorSide"]
    c_coord = info["corridorCoord"]

    if side == "top":
        door = (round(x + w / 2, 1), float(y))
        entry = (door[0], float(c_coord))
    elif side == "bottom":
        door = (round(x + w / 2, 1), float(y + h))
        entry = (door[0], float(c_coord))
    elif side == "left":
        door = (float(x), round(y + h / 2, 1))
        entry = (float(c_coord), door[1])
    else:  # right
        door = (float(x + w), round(y + h / 2, 1))
        entry = (float(c_coord), door[1])

    if "entryOverride" in info:
        entry = tuple(info["entryOverride"])  # type: ignore[assignment]
    return door, entry


def _point_on_segment(
    px: float, py: float,
    x1: float, y1: float,
    x2: float, y2: float,
    tol: float = 1.5,
) -> bool:
    if abs(x1 - x2) <= tol and abs(px - x1) <= tol:
        return min(y1, y2) - tol <= py <= max(y1, y2) + tol
    if abs(y1 - y2) <= tol and abs(py - y1) <= tol:
        return min(x1, x2) - tol <= px <= max(x1, x2) + tol
    return False


def _rotate_180_inputs(
    skeleton_coords: Dict[str, Tuple[float, float]],
    rooms_raw: Dict[str, Dict[str, Any]],
    width: float = 1600.0,
    height: float = 920.0,
) -> Tuple[Dict[str, Tuple[float, float]], Dict[str, Dict[str, Any]]]:
    flip = {"left": "right", "right": "left", "top": "bottom", "bottom": "top"}
    rot_coords = {k: (round(width - p[0], 1), round(height - p[1], 1)) for k, p in skeleton_coords.items()}
    rot_rooms: Dict[str, Dict[str, Any]] = {}
    for k, v in rooms_raw.items():
        r = v["rect"]
        ns = flip[v["doorSide"]]
        nc = (width - v["corridorCoord"]) if ns in ("left", "right") else (height - v["corridorCoord"])
        item = {
            **v,
            "rect": {"x": width - (r["x"] + r["w"]), "y": height - (r["y"] + r["h"]), "w": r["w"], "h": r["h"]},
            "doorSide": ns,
            "corridorCoord": nc,
        }
        if "entryOverride" in v:
            item["entryOverride"] = [width - v["entryOverride"][0], height - v["entryOverride"][1]]
        rot_rooms[k] = item
    return rot_coords, rot_rooms


def _build_floor_with_room_entries(
    skeleton_coords: Dict[str, Tuple[float, float]],
    skeleton_segments: List[Tuple[str, str]],
    rooms_raw: Dict[str, Dict[str, Any]],
) -> Tuple[
    Dict[str, List[Tuple[str, float]]],
    Dict[str, Dict[str, Any]],
    Dict[str, Tuple[float, float]],
]:
    skeleton_coords, rooms_raw = _rotate_180_inputs(skeleton_coords, rooms_raw)
    coords: Dict[str, Tuple[float, float]] = dict(skeleton_coords)
    rooms: Dict[str, Dict[str, Any]] = {}

    for room_num, raw in rooms_raw.items():
        door, entry = _compute_door_and_entry(room_num, raw)
        entry_id = f"entry_{room_num}"
        coords[entry_id] = entry
        rooms[room_num] = {
            **raw,
            "room_number": room_num,
            "node": entry_id,
            "door": {"x": door[0], "y": door[1]},
            "entry": {"x": entry[0], "y": entry[1]},
        }

    graph: Dict[str, List[Tuple[str, float]]] = {nid: [] for nid in coords}

    def add_edge(u: str, v: str) -> None:
        if u == v:
            return
        d = max(0.8, _dist_m(coords[u], coords[v]))
        if all(nbr != v for nbr, _ in graph[u]):
            graph[u].append((v, d))
        if all(nbr != u for nbr, _ in graph[v]):
            graph[v].append((u, d))

    for u, v in skeleton_segments:
        if u not in coords or v not in coords:
            continue
        x1, y1 = coords[u]
        x2, y2 = coords[v]
        on_seg: List[Tuple[float, str]] = []
        for nid, (px, py) in coords.items():
            if _point_on_segment(px, py, x1, y1, x2, y2):
                proj = math.hypot(px - x1, py - y1)
                on_seg.append((proj, nid))
        on_seg.sort(key=lambda item: item[0])
        for i in range(len(on_seg) - 1):
            add_edge(on_seg[i][1], on_seg[i + 1][1])

    return graph, rooms, coords


# =============================================================================
# Second Floor (Floor 2) — Horizontal Landscape Layout (1600 x 920)
# =============================================================================

FLOOR2_SKELETON_COORDS: Dict[str, Tuple[float, float]] = {
    "entrance_rotunda": (115, 460),
    "front_gallery_top_ext": (185, 95),
    "nw_corner": (185, 145),
    "front_gallery_top": (185, 294),
    "front_gallery_mid": (185, 460),
    "front_gallery_bot": (185, 626),
    "sw_corner": (185, 775),
    "front_gallery_bot_ext": (185, 825),
    "stair_top_front": (235, 294),
    "stair_a": (235, 626),
    "top_rotunda_cross": (340, 145),
    "rotunda_lobby": (340, 460),
    "bot_rotunda_cross": (340, 775),
    "top_cross_ext": (530, 79),
    "top_cross_junction": (530, 145),
    "south_wing_bridge": (530, 460),
    "bot_cross_junction": (530, 775),
    "top_bridge_junction": (1060, 145),
    "lower_bridge_mid": (1060, 460),
    "bot_bridge_junction": (1060, 775),
    "ne_top_ext": (1445, 106),
    "ne_corner": (1445, 145),
    "north_wing_mid": (1445, 460),
    "se_corner": (1445, 775),
    "se_bot_ext": (1445, 814),
}

FLOOR2_SKELETON_SEGMENTS: List[Tuple[str, str]] = [
    ("entrance_rotunda", "front_gallery_mid"),
    ("front_gallery_mid", "rotunda_lobby"),
    ("rotunda_lobby", "south_wing_bridge"),
    ("front_gallery_top_ext", "front_gallery_bot_ext"),
    ("front_gallery_top", "stair_top_front"),
    ("front_gallery_bot", "stair_a"),
    ("nw_corner", "ne_corner"),
    ("sw_corner", "se_corner"),
    ("top_rotunda_cross", "bot_rotunda_cross"),
    ("top_cross_ext", "bot_cross_junction"),
    ("top_bridge_junction", "bot_bridge_junction"),
    ("lower_bridge_mid", "north_wing_mid"),
    ("ne_top_ext", "se_bot_ext"),
]

# Unverified Remaining Slots (Rooms 318-339) grouped cleanly in one place
FLOOR2_UNVERIFIED_RAW: Dict[str, Dict[str, Any]] = {
    "318": {"name": "Room 318 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 620, "y": 64, "w": 78, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "319": {"name": "Room 319 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 702, "y": 64, "w": 78, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "320": {"name": "Room 320 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 784, "y": 64, "w": 78, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "321": {"name": "Room 321 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 866, "y": 64, "w": 84, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "322": {"name": "Room 322 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 954, "y": 64, "w": 86, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "323": {"name": "Room 323 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1080, "y": 64, "w": 110, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "324": {"name": "Room 324 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1194, "y": 64, "w": 112, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "325": {"name": "Room 325 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1310, "y": 64, "w": 115, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "326": {"name": "Room 326 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 64, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "327": {"name": "Room 327 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 152, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "328": {"name": "Room 328 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 240, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "329": {"name": "Room 329 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 328, "w": 60, "h": 86}, "doorSide": "left", "corridorCoord": 1445},
    "330": {"name": "Room 330 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 418, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "331": {"name": "Room 331 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 506, "w": 60, "h": 86}, "doorSide": "left", "corridorCoord": 1445},
    "332": {"name": "Room 332 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 596, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "333": {"name": "Room 333 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 684, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "334": {"name": "Room 334 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1464, "y": 772, "w": 60, "h": 84}, "doorSide": "left", "corridorCoord": 1445},
    "335": {"name": "Room 335 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1310, "y": 794, "w": 115, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "336": {"name": "Room 336 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1194, "y": 794, "w": 112, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "337": {"name": "Room 337 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 1080, "y": 794, "w": 110, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "338": {"name": "Room 338 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 840, "y": 794, "w": 200, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "339": {"name": "Room 339 (Unassigned)", "department": "Unassigned", "verified": False, "floor": "Second Floor", "rect": {"x": 620, "y": 794, "w": 214, "h": 62}, "doorSide": "top", "corridorCoord": 775},
}

FLOOR2_ROOMS_RAW: Dict[str, Dict[str, Any]] = {
    # === VERIFIED SECOND FLOOR ROOMS (13 Rooms) ===
    "316": {"name": "CSE HOD Room", "department": "CSE", "verified": True, "floor": "Second Floor", "rect": {"x": 465, "y": 267, "w": 49, "h": 68}, "doorSide": "right", "corridorCoord": 530},
    "317": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "floor": "Second Floor", "rect": {"x": 465, "y": 195, "w": 49, "h": 68}, "doorSide": "right", "corridorCoord": 530},
    "310": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "floor": "Second Floor", "rect": {"x": 466, "y": 96, "w": 48, "h": 30}, "doorSide": "bottom", "corridorCoord": 145},
    "311": {"name": "CSE Library", "department": "CSE", "verified": True, "floor": "Second Floor", "rect": {"x": 466, "y": 64, "w": 48, "h": 30}, "doorSide": "right", "corridorCoord": 530},
    "312": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "floor": "Second Floor", "rect": {"x": 546, "y": 64, "w": 68, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "313": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "floor": "Second Floor", "rect": {"x": 546, "y": 185, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "314": {"name": "CSE Office Room", "department": "CSE", "verified": True, "floor": "Second Floor", "rect": {"x": 546, "y": 241, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "344": {"name": "AIML HOD Room", "department": "AIML", "verified": True, "floor": "Second Floor", "rect": {"x": 465, "y": 585, "w": 49, "h": 64}, "doorSide": "right", "corridorCoord": 530},
    "345": {"name": "NSS Co-ordinator Room", "department": "Common", "verified": True, "floor": "Second Floor", "rect": {"x": 546, "y": 571, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "342": {"name": "Physics HOD Room", "department": "Physics", "verified": True, "floor": "Second Floor", "rect": {"x": 448, "y": 794, "w": 66, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "340": {"name": "Physics Staff Room", "department": "Physics", "verified": True, "floor": "Second Floor", "rect": {"x": 546, "y": 794, "w": 68, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "348": {"name": "Physics Lab 1", "department": "Physics", "verified": True, "floor": "Second Floor", "rect": {"x": 358, "y": 794, "w": 86, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "350": {"name": "Physics Lab 2", "department": "Physics", "verified": True, "floor": "Second Floor", "rect": {"x": 262, "y": 824, "w": 90, "h": 32}, "doorSide": "top", "corridorCoord": 775, "entryOverride": [354.0, 775.0]},
    # === OTHER VISIBLE NUMBERED ROOMS FROM SHEET (20 Rooms) ===
    "301": {"name": "Classroom 301", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 262, "w": 66, "h": 64}, "doorSide": "right", "corridorCoord": 185},
    "302": {"name": "Classroom 302", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 196, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "303": {"name": "Staff / Utility Space 303", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 204, "y": 196, "w": 62, "h": 62}, "doorSide": "left", "corridorCoord": 185, "entryOverride": [185.0, 244.0]},
    "304": {"name": "Classroom 304", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 130, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "305": {"name": "Corner Hall 305", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 64, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "306": {"name": "Classroom 306", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 204, "y": 64, "w": 54, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "307": {"name": "Classroom 307", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 262, "y": 64, "w": 80, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "308": {"name": "Room 308 (Near Stairs)", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 346, "y": 96, "w": 58, "h": 30}, "doorSide": "bottom", "corridorCoord": 145},
    "309": {"name": "Classroom 309", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 408, "y": 64, "w": 54, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "315": {"name": "Room 315", "department": "CSE", "verified": False, "floor": "Second Floor", "rect": {"x": 546, "y": 297, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "343": {"name": "Room 343", "department": "AIML", "verified": False, "floor": "Second Floor", "rect": {"x": 465, "y": 653, "w": 49, "h": 86}, "doorSide": "right", "corridorCoord": 530},
    "346": {"name": "Room 346", "department": "Common", "verified": False, "floor": "Second Floor", "rect": {"x": 546, "y": 627, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "347": {"name": "Room 347", "department": "Physics", "verified": False, "floor": "Second Floor", "rect": {"x": 546, "y": 683, "w": 48, "h": 52}, "doorSide": "left", "corridorCoord": 530},
    "349": {"name": "Room 349 (Near Stairs)", "department": "Physics", "verified": False, "floor": "Second Floor", "rect": {"x": 326, "y": 794, "w": 26, "h": 28}, "doorSide": "top", "corridorCoord": 775},
    "351": {"name": "Room 351", "department": "Physics", "verified": False, "floor": "Second Floor", "rect": {"x": 204, "y": 794, "w": 54, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "352": {"name": "Corner Room 352", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 794, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "353": {"name": "Classroom 353", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 728, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "354": {"name": "Classroom 354", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 662, "w": 66, "h": 62}, "doorSide": "right", "corridorCoord": 185},
    "355": {"name": "Classroom 355", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 98, "y": 594, "w": 66, "h": 64}, "doorSide": "right", "corridorCoord": 185},
    "356": {"name": "Room 356 (Near Stair-A)", "department": "Academic", "verified": False, "floor": "Second Floor", "rect": {"x": 204, "y": 662, "w": 62, "h": 62}, "doorSide": "left", "corridorCoord": 185, "entryOverride": [185.0, 706.0]},
    **FLOOR2_UNVERIFIED_RAW,
}

FLOOR2_GRAPH, FLOOR2_ROOMS, FLOOR2_NODE_COORDS = _build_floor_with_room_entries(
    FLOOR2_SKELETON_COORDS, FLOOR2_SKELETON_SEGMENTS, FLOOR2_ROOMS_RAW
)
FLOOR2_UNVERIFIED_SLOTS = {k: FLOOR2_ROOMS[k] for k in FLOOR2_UNVERIFIED_RAW}


# =============================================================================
# Ground Floor (Floor 0) & First Floor (Floor 1) — Horizontal Blueprints
# =============================================================================

FLOOR0_SKELETON_COORDS: Dict[str, Tuple[float, float]] = {
    "entrance_rotunda": (115, 460),
    "nw_corner": (185, 145),
    "front_gallery_mid": (185, 460),
    "sw_corner": (185, 775),
    "stair_g1": (235, 294),
    "stair_g2": (235, 626),
    "front_gallery_top": (185, 294),
    "front_gallery_bot": (185, 626),
    "top_rotunda_cross": (340, 145),
    "rotunda_lobby": (340, 460),
    "bot_rotunda_cross": (340, 775),
    "top_cross_junction": (530, 145),
    "south_wing_bridge": (530, 460),
    "bot_cross_junction": (530, 775),
    "top_mid_wing": (980, 145),
    "bot_mid_wing": (980, 775),
}

FLOOR0_SKELETON_SEGMENTS: List[Tuple[str, str]] = [
    ("entrance_rotunda", "front_gallery_mid"),
    ("front_gallery_mid", "rotunda_lobby"),
    ("rotunda_lobby", "south_wing_bridge"),
    ("nw_corner", "sw_corner"),
    ("front_gallery_top", "stair_g1"),
    ("front_gallery_bot", "stair_g2"),
    ("nw_corner", "top_mid_wing"),
    ("sw_corner", "bot_mid_wing"),
    ("top_rotunda_cross", "bot_rotunda_cross"),
    ("top_cross_junction", "bot_cross_junction"),
    ("top_mid_wing", "bot_mid_wing"),
]

FLOOR0_ROOMS_RAW: Dict[str, Dict[str, Any]] = {
    "101": {"name": "Principal's Office & Chamber", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 210, "y": 64, "w": 110, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "102": {"name": "Main Foyer & Helpdesk", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 225, "y": 395, "w": 90, "h": 46}, "doorSide": "bottom", "corridorCoord": 460},
    "103": {"name": "Accounts & Student Section", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 360, "y": 64, "w": 145, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "105": {"name": "Examination Section", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 550, "y": 64, "w": 140, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "108": {"name": "Student Welfare Officer (SWO)", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 210, "y": 794, "w": 130, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "110": {"name": "Faculty Board & Conference Hall", "department": "Admin", "verified": True, "floor": "Ground Floor", "rect": {"x": 360, "y": 794, "w": 150, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "112": {"name": "ECE HOD Chamber", "department": "ECE", "verified": True, "floor": "Ground Floor", "rect": {"x": 462, "y": 230, "w": 52, "h": 95}, "doorSide": "right", "corridorCoord": 530},
    "115": {"name": "Analog & Digital Electronics Lab", "department": "ECE", "verified": True, "floor": "Ground Floor", "rect": {"x": 710, "y": 64, "w": 190, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "118": {"name": "Microcontroller & Embedded Lab", "department": "ECE", "verified": False, "floor": "Ground Floor", "rect": {"x": 550, "y": 794, "w": 190, "h": 62}, "doorSide": "top", "corridorCoord": 775},
}

FLOOR0_GRAPH, FLOOR0_ROOMS, FLOOR0_NODE_COORDS = _build_floor_with_room_entries(
    FLOOR0_SKELETON_COORDS, FLOOR0_SKELETON_SEGMENTS, FLOOR0_ROOMS_RAW
)

FLOOR1_SKELETON_COORDS = {
    **FLOOR0_SKELETON_COORDS,
    "entrance_rotunda": (115, 460),
    "stair_g1": (235, 294),
    "stair_g2": (235, 626),
}

FLOOR1_ROOMS_RAW: Dict[str, Dict[str, Any]] = {
    "201": {"name": "Training & Placement Cell (TPC)", "department": "Admin", "verified": True, "floor": "First Floor", "rect": {"x": 210, "y": 64, "w": 125, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "204": {"name": "Central Server & Network Centre", "department": "Admin", "verified": True, "floor": "First Floor", "rect": {"x": 360, "y": 64, "w": 145, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "206": {"name": "Chemistry Dept HOD & Staff", "department": "Chemistry", "verified": True, "floor": "First Floor", "rect": {"x": 210, "y": 794, "w": 130, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "208": {"name": "Mathematics Department", "department": "Maths", "verified": True, "floor": "First Floor", "rect": {"x": 360, "y": 794, "w": 150, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "210": {"name": "CSE Seminar & Lecture Hall", "department": "CSE", "verified": True, "floor": "First Floor", "rect": {"x": 462, "y": 230, "w": 52, "h": 95}, "doorSide": "right", "corridorCoord": 530},
    "212": {"name": "Computer Center Lab 1", "department": "CSE", "verified": True, "floor": "First Floor", "rect": {"x": 550, "y": 64, "w": 145, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "214": {"name": "Advanced Programming Lab", "department": "CSE", "verified": True, "floor": "First Floor", "rect": {"x": 710, "y": 64, "w": 190, "h": 62}, "doorSide": "bottom", "corridorCoord": 145},
    "216": {"name": "DBMS & Web Tech Lab", "department": "CSE", "verified": True, "floor": "First Floor", "rect": {"x": 550, "y": 794, "w": 190, "h": 62}, "doorSide": "top", "corridorCoord": 775},
    "220": {"name": "Digital Library & e-Learning Hall", "department": "Library", "verified": True, "floor": "First Floor", "rect": {"x": 225, "y": 395, "w": 90, "h": 46}, "doorSide": "bottom", "corridorCoord": 460},
}

FLOOR1_GRAPH, FLOOR1_ROOMS, FLOOR1_NODE_COORDS = _build_floor_with_room_entries(
    FLOOR1_SKELETON_COORDS, FLOOR0_SKELETON_SEGMENTS, FLOOR1_ROOMS_RAW
)


def get_floor_bundle(
    floor: str = "2",
) -> Tuple[Dict[str, List[Tuple[str, float]]], Dict[str, Dict[str, Any]], Dict[str, Tuple[float, float]], str]:
    f = str(floor).strip()
    if f == "0":
        return FLOOR0_GRAPH, FLOOR0_ROOMS, FLOOR0_NODE_COORDS, "Ground Floor"
    if f == "1":
        return FLOOR1_GRAPH, FLOOR1_ROOMS, FLOOR1_NODE_COORDS, "First Floor"
    return FLOOR2_GRAPH, FLOOR2_ROOMS, FLOOR2_NODE_COORDS, "Second Floor"


def bfs_shortest_path(
    graph: Dict[str, List[Tuple[str, float]]],
    start: str,
    goal: str,
) -> Optional[List[str]]:
    """Find shortest weighted corridor path using Dijkstra's algorithm."""
    if start == goal:
        return [start]

    pq: List[Tuple[float, str, List[str]]] = [(0.0, start, [start])]
    best: Dict[str, float] = {start: 0.0}

    while pq:
        dist, current, path = heapq.heappop(pq)
        if dist > best.get(current, float("inf")):
            continue
        if current == goal:
            return path
        for neighbor, edge_dist in graph.get(current, []):
            nd = dist + edge_dist
            if nd < best.get(neighbor, float("inf")):
                best[neighbor] = nd
                heapq.heappush(pq, (nd, neighbor, path + [neighbor]))
    return None


def resolve_room_to_node(room_or_id: str, floor: str = "2") -> Optional[str]:
    """Resolve a room number or graph node ID to its corridor entry node."""
    if not room_or_id:
        return None
    graph, rooms, coords, _ = get_floor_bundle(floor)
    key = room_or_id.strip()

    if key in rooms:
        return rooms[key]["node"]
    if key in graph:
        return key
    if key in coords:
        return key

    match = re.search(r"(\d+)", key)
    if match:
        room_num = match.group(1)
        if room_num in rooms:
            return rooms[room_num]["node"]
    return None


def get_room_info(room_number: str, floor: str = "2") -> Optional[Dict[str, Any]]:
    """Get room information including department, verified status, doorway, and entry node."""
    _, rooms, _, _ = get_floor_bundle(floor)
    key = str(room_number).strip()
    if key in rooms:
        info = rooms[key].copy()
        info["room_number"] = key
        return info
    return None


def get_all_verified_rooms(floor: str = "2") -> List[Dict[str, Any]]:
    """Return list of all verified rooms for the given floor."""
    _, rooms, _, _ = get_floor_bundle(floor)
    return [
        {**info, "room_number": room_num}
        for room_num, info in rooms.items()
        if info.get("verified", False)
    ]


def get_rooms_by_department(department: str, floor: str = "2") -> List[Dict[str, Any]]:
    """Get all rooms belonging to a specific department on the given floor."""
    _, rooms, _, _ = get_floor_bundle(floor)
    target = department.lower().strip()
    result = []
    for room_num, info in rooms.items():
        if target in info.get("department", "").lower() or (
            not info.get("verified", False) and target in info.get("name", "").lower()
        ):
            result.append({**info, "room_number": room_num})
    return result


def shortest_path_floor(
    start_room_or_node: str,
    destination_room_or_node: str,
    floor: str = "2",
) -> Dict[str, Any]:
    """Compute shortest corridor-only path on the specified floor."""
    graph, _, _, floor_label = get_floor_bundle(floor)
    start_node = resolve_room_to_node(start_room_or_node, floor)
    dest_node = resolve_room_to_node(destination_room_or_node, floor)

    if start_node is None or dest_node is None:
        return {
            "path": None,
            "total_distance_m": None,
            "via_nodes": [],
            "success": False,
            "error": f"Unknown room number or corridor node on {floor_label}.",
        }

    path = bfs_shortest_path(graph, start_node, dest_node)
    if path is None:
        return {
            "path": None,
            "total_distance_m": None,
            "via_nodes": [],
            "success": False,
            "error": f"No corridor path found between {start_node} and {dest_node}.",
        }

    if len(path) == 1:
        return {
            "path": path,
            "total_distance_m": 2.0,
            "via_nodes": [],
            "adjacent_same_node": True,
            "success": True,
        }

    total_distance = 0.0
    for i in range(len(path) - 1):
        u, v = path[i], path[i + 1]
        for nbr, dist in graph.get(u, []):
            if nbr == v:
                total_distance += dist
                break

    return {
        "path": path,
        "total_distance_m": round(total_distance, 1),
        "via_nodes": path[1:-1],
        "success": True,
    }


def shortest_path_floor2(
    start_room_or_node: str,
    destination_room_or_node: str,
) -> Dict[str, Any]:
    """Backward-compatible Second Floor shortest-path helper."""
    return shortest_path_floor(start_room_or_node, destination_room_or_node, floor="2")


def _human_node_label(node_id: str) -> str:
    if node_id.startswith("entry_"):
        return f"Room {node_id.replace('entry_', '')} doorway"
    labels = {
        "entrance_rotunda": "Main Entrance Rotunda",
        "front_gallery_top_ext": "Front-Top Corridor",
        "nw_corner": "Top-Left Corridor Corner",
        "front_gallery_top": "Front Upper Gallery",
        "front_gallery_mid": "Entrance Rotunda Gallery",
        "front_gallery_bot": "Front Lower Gallery",
        "sw_corner": "Bottom-Left Corridor Corner",
        "front_gallery_bot_ext": "Front-Bottom Corridor",
        "stair_top_front": "Top-Front Staircase",
        "stair_a": "Stair-A (Bottom-Front)",
        "top_rotunda_cross": "Top Wing Rotunda Junction",
        "rotunda_lobby": "Central Circular Lobby",
        "bot_rotunda_cross": "Bottom Wing Rotunda Junction",
        "top_cross_ext": "Library Bay Corridor",
        "top_cross_junction": "Top Wing Cross Junction",
        "south_wing_bridge": "South Wing Connector",
        "bot_cross_junction": "Bottom Wing Cross Junction",
        "top_bridge_junction": "Top Mid-Bridge Junction",
        "lower_bridge_mid": "Mid-Building Connector",
        "bot_bridge_junction": "Bottom Mid-Bridge Junction",
        "ne_top_ext": "North-Top Wing End",
        "ne_corner": "Top-Right North Wing Corner",
        "north_wing_mid": "North Wing Center Corridor",
        "se_corner": "Bottom-Right North Wing Corner",
        "se_bot_ext": "North-Bottom Wing End",
    }
    return labels.get(node_id, node_id.replace("_", " ").replace("-", " ").title())


def generate_turn_by_turn_directions(
    path_data: Dict[str, Any],
    floor: str = "2",
    dest_label: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Generate clean turn-by-turn directions, collapsing intermediate doorway pass-throughs."""
    if not path_data.get("success") or not path_data.get("path"):
        return []

    graph, _, coords, floor_label = get_floor_bundle(floor)
    raw_path = path_data["path"]

    if len(raw_path) == 1:
        dest_text = dest_label or _human_node_label(raw_path[0])
        return [
            {"instruction": f"Walk 2.0 m to {dest_text}", "distance_m": 2.0, "action": "straight"},
            {"instruction": f"You have arrived at {dest_text} ({floor_label})", "distance_m": 0.0, "action": "arrive"},
        ]

    # Collapse straight intermediate entry_* pass-throughs for concise instructions while keeping distances exact
    def edge_dist(u: str, v: str) -> float:
        for nbr, d in graph.get(u, []):
            if nbr == v:
                return d
        return 3.0

    # Build simplified corner waypoints
    waypoints: List[Tuple[str, float]] = [(raw_path[0], 0.0)]
    accum = 0.0
    for i in range(1, len(raw_path) - 1):
        accum += edge_dist(raw_path[i - 1], raw_path[i])
        p1, p2, p3 = coords[raw_path[i - 1]], coords[raw_path[i]], coords[raw_path[i + 1]]
        dx1, dy1 = p2[0] - p1[0], p2[1] - p1[1]
        dx2, dy2 = p3[0] - p2[0], p3[1] - p2[1]
        angle = abs(math.degrees(math.atan2(dx1 * dy2 - dy1 * dx2, dx1 * dx2 + dy1 * dy2)))
        if angle >= 25:
            waypoints.append((raw_path[i], round(accum, 1)))
            accum = 0.0
    accum += edge_dist(raw_path[-2], raw_path[-1])
    waypoints.append((raw_path[-1], round(accum, 1)))

    directions: List[Dict[str, Any]] = []
    if len(waypoints) >= 2:
        first_leg_dist = waypoints[1][1]
        directions.append({
            "instruction": f"Head straight from {_human_node_label(waypoints[0][0])} toward {_human_node_label(waypoints[1][0])} ({first_leg_dist} m)",
            "distance_m": first_leg_dist,
            "action": "straight",
        })

    for i in range(1, len(waypoints) - 1):
        p1 = coords[waypoints[i - 1][0]]
        p2 = coords[waypoints[i][0]]
        p3 = coords[waypoints[i + 1][0]]
        dx1, dy1 = p2[0] - p1[0], p2[1] - p1[1]
        dx2, dy2 = p3[0] - p2[0], p3[1] - p2[1]
        angle_deg = math.degrees(math.atan2(dx1 * dy2 - dy1 * dx2, dx1 * dx2 + dy1 * dy2))
        leg_dist = waypoints[i + 1][1]
        curr_label = _human_node_label(waypoints[i][0])
        next_label = _human_node_label(waypoints[i + 1][0])

        if abs(angle_deg) < 25:
            action = "straight"
            text = f"Continue straight past {curr_label} ({leg_dist} m)"
        elif 25 <= angle_deg <= 155:
            action = "right"
            text = f"Turn right at {curr_label} toward {next_label} ({leg_dist} m)"
        elif -155 <= angle_deg <= -25:
            action = "left"
            text = f"Turn left at {curr_label} toward {next_label} ({leg_dist} m)"
        else:
            action = "u_turn"
            text = f"Turn around at {curr_label} ({leg_dist} m)"

        directions.append({"instruction": text, "distance_m": leg_dist, "action": action})

    dest_text = dest_label or _human_node_label(raw_path[-1])
    directions.append({
        "instruction": f"You have arrived at {dest_text} ({floor_label})",
        "distance_m": 0.0,
        "action": "arrive",
    })
    return directions


def generate_floor2_dataset() -> Dict[str, Any]:
    """Generate the complete Second Floor dataset for backend integration."""
    verified_rooms = get_all_verified_rooms("2")
    departments = sorted({r.get("department", "Unknown") for r in FLOOR2_ROOMS.values()})
    return {
        "floor": 2,
        "orientation": "horizontal",
        "viewBox": "0 0 1600 920",
        "total_rooms": len(FLOOR2_ROOMS),
        "verified_rooms": len(verified_rooms),
        "unverified_slots_count": len(FLOOR2_UNVERIFIED_SLOTS),
        "room_departments": {dept: len(get_rooms_by_department(dept, "2")) for dept in departments},
        "graph_nodes": list(FLOOR2_GRAPH.keys()),
        "edges_count": sum(len(nbrs) for nbrs in FLOOR2_GRAPH.values()) // 2,
        "rooms": {
            room_num: {
                "name": info["name"],
                "department": info.get("department", "Unknown"),
                "verified": info.get("verified", False),
                "node": info.get("node"),
                "door": info.get("door"),
                "entry": info.get("entry"),
                "floor": info.get("floor", "Second Floor"),
            }
            for room_num, info in sorted(FLOOR2_ROOMS.items())
        },
        "node_coordinates": {
            node: {"x": round(x, 1), "y": round(y, 1)}
            for node, (x, y) in FLOOR2_NODE_COORDS.items()
        },
    }
