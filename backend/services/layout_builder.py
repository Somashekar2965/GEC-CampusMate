"""
Multi-Floor Indoor Wayfinding & Turn-by-Turn Navigation System
CampusMate - GEC Hassan (4GH)

Provides:
1. Ground Floor (Floor 0), First Floor (Floor 1), and Second Floor (Floor 2) corridor graphs
2. Second Floor 55-room dataset (13 verified rooms, 20 visible blueprint rooms, 22 structured unassigned slots)
3. Shortest corridor-only pathfinding via Dijkstra
4. Accurate orthogonal turn-by-turn direction generation
"""

import heapq
import math
import re
from typing import Dict, List, Optional, Tuple, Any


SCALE_M_PER_UNIT = 0.06  # 100 SVG units ≈ 6 meters


def _dist_m(c1: Tuple[float, float], c2: Tuple[float, float]) -> float:
    return round(math.hypot(c2[0] - c1[0], c2[1] - c1[1]) * SCALE_M_PER_UNIT, 1)


def _build_weighted_graph(
    coords: Dict[str, Tuple[float, float]],
    undirected_edges: List[Tuple[str, str]],
) -> Dict[str, List[Tuple[str, float]]]:
    graph: Dict[str, List[Tuple[str, float]]] = {node: [] for node in coords}
    for u, v in undirected_edges:
        if u not in coords or v not in coords:
            continue
        d = max(1.5, _dist_m(coords[u], coords[v]))
        if all(nbr != v for nbr, _ in graph[u]):
            graph[u].append((v, d))
        if all(nbr != u for nbr, _ in graph[v]):
            graph[v].append((u, d))
    return graph


# =============================================================================
# Second Floor (Floor 2) — Annotated Blueprint Coordinates (1400 x 1050)
# =============================================================================

FLOOR2_NODE_COORDS: Dict[str, Tuple[float, float]] = {
    "entrance_rotunda": (700, 75),
    "upper_cross_mid": (700, 115),
    "upper_cross_w": (475, 115),
    "upper_nw_corner": (365, 115),
    "upper_cross_e": (925, 115),
    "upper_ne_corner": (1035, 115),
    "stair_a": (475, 152),
    "stair_ne": (925, 152),
    "rotunda_lobby": (700, 215),
    "lobby_corridor_w": (520, 215),
    "lobby_corridor_e": (880, 215),
    "west_corridor_upper": (365, 215),
    "west_corridor_lab": (365, 272),
    "west_cross_corner": (365, 340),
    "stair_w": (342, 190),
    "east_corridor_upper": (1035, 215),
    "east_corridor_309": (1035, 272),
    "east_cross_corner": (1035, 340),
    "stair_e": (1060, 232),
    "south_wing_bridge": (700, 340),
    "cross_w_mid": (475, 340),
    "cross_w_aiml": (525, 340),
    "cross_e_cse": (880, 340),
    "cross_e_mid": (945, 340),
    "west_corridor_mid": (365, 530),
    "east_corridor_mid": (1035, 530),
    "west_bridge_corner": (365, 682),
    "east_bridge_corner": (1035, 682),
    "lower_bridge_mid": (700, 682),
    "west_corridor_low": (365, 790),
    "east_corridor_low": (1035, 790),
    "lower_sw_corner": (365, 895),
    "lower_se_corner": (1035, 895),
    "bottom_corridor_w": (530, 895),
    "bottom_corridor_mid": (700, 895),
    "bottom_corridor_e": (870, 895),
}

FLOOR2_EDGES: List[Tuple[str, str]] = [
    ("entrance_rotunda", "upper_cross_mid"),
    ("upper_cross_mid", "rotunda_lobby"),
    ("rotunda_lobby", "south_wing_bridge"),
    ("upper_nw_corner", "upper_cross_w"),
    ("upper_cross_w", "upper_cross_mid"),
    ("upper_cross_mid", "upper_cross_e"),
    ("upper_cross_e", "upper_ne_corner"),
    ("upper_cross_w", "stair_a"),
    ("upper_cross_e", "stair_ne"),
    ("west_corridor_upper", "lobby_corridor_w"),
    ("lobby_corridor_w", "rotunda_lobby"),
    ("rotunda_lobby", "lobby_corridor_e"),
    ("lobby_corridor_e", "east_corridor_upper"),
    ("west_cross_corner", "cross_w_mid"),
    ("cross_w_mid", "cross_w_aiml"),
    ("cross_w_aiml", "south_wing_bridge"),
    ("south_wing_bridge", "cross_e_cse"),
    ("cross_e_cse", "cross_e_mid"),
    ("cross_e_mid", "east_cross_corner"),
    ("upper_nw_corner", "west_corridor_upper"),
    ("west_corridor_upper", "stair_w"),
    ("west_corridor_upper", "west_corridor_lab"),
    ("west_corridor_lab", "west_cross_corner"),
    ("west_cross_corner", "west_corridor_mid"),
    ("west_corridor_mid", "west_bridge_corner"),
    ("west_bridge_corner", "west_corridor_low"),
    ("west_corridor_low", "lower_sw_corner"),
    ("upper_ne_corner", "east_corridor_upper"),
    ("east_corridor_upper", "stair_e"),
    ("east_corridor_upper", "east_corridor_309"),
    ("east_corridor_309", "east_cross_corner"),
    ("east_cross_corner", "east_corridor_mid"),
    ("east_corridor_mid", "east_bridge_corner"),
    ("east_bridge_corner", "east_corridor_low"),
    ("east_corridor_low", "lower_se_corner"),
    ("west_bridge_corner", "lower_bridge_mid"),
    ("lower_bridge_mid", "east_bridge_corner"),
    ("lower_bridge_mid", "bottom_corridor_mid"),
    ("lower_sw_corner", "bottom_corridor_w"),
    ("bottom_corridor_w", "bottom_corridor_mid"),
    ("bottom_corridor_mid", "bottom_corridor_e"),
    ("bottom_corridor_e", "lower_se_corner"),
]

FLOOR2_GRAPH: Dict[str, List[Tuple[str, float]]] = _build_weighted_graph(
    FLOOR2_NODE_COORDS, FLOOR2_EDGES
)

# =============================================================================
# Second Floor 55-Room Dataset
# =============================================================================
# Section A: 13 Verified Rooms
# Section B: 20 Visible Numbered Rooms from the sheet
# Section C: 22 Unverified Remaining Slots (318-339) grouped cleanly for easy filling

FLOOR2_UNVERIFIED_SLOTS: Dict[str, Dict[str, Any]] = {
    "318": {"name": "Room 318 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_corridor_mid", "floor": "Second Floor"},
    "319": {"name": "Room 319 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_corridor_mid", "floor": "Second Floor"},
    "320": {"name": "Room 320 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_corridor_mid", "floor": "Second Floor"},
    "321": {"name": "Room 321 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_bridge_corner", "floor": "Second Floor"},
    "322": {"name": "Room 322 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_bridge_corner", "floor": "Second Floor"},
    "323": {"name": "Room 323 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_corridor_low", "floor": "Second Floor"},
    "324": {"name": "Room 324 (Unassigned)", "department": "Unassigned", "verified": False, "node": "east_corridor_low", "floor": "Second Floor"},
    "325": {"name": "Room 325 (Unassigned)", "department": "Unassigned", "verified": False, "node": "lower_se_corner", "floor": "Second Floor"},
    "326": {"name": "Room 326 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_e", "floor": "Second Floor"},
    "327": {"name": "Room 327 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_e", "floor": "Second Floor"},
    "328": {"name": "Room 328 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_e", "floor": "Second Floor"},
    "329": {"name": "Room 329 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_mid", "floor": "Second Floor"},
    "330": {"name": "Room 330 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_mid", "floor": "Second Floor"},
    "331": {"name": "Room 331 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_w", "floor": "Second Floor"},
    "332": {"name": "Room 332 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_w", "floor": "Second Floor"},
    "333": {"name": "Room 333 (Unassigned)", "department": "Unassigned", "verified": False, "node": "bottom_corridor_w", "floor": "Second Floor"},
    "334": {"name": "Room 334 (Unassigned)", "department": "Unassigned", "verified": False, "node": "lower_sw_corner", "floor": "Second Floor"},
    "335": {"name": "Room 335 (Unassigned)", "department": "Unassigned", "verified": False, "node": "west_corridor_low", "floor": "Second Floor"},
    "336": {"name": "Room 336 (Unassigned)", "department": "Unassigned", "verified": False, "node": "west_corridor_low", "floor": "Second Floor"},
    "337": {"name": "Room 337 (Unassigned)", "department": "Unassigned", "verified": False, "node": "west_bridge_corner", "floor": "Second Floor"},
    "338": {"name": "Room 338 (Unassigned)", "department": "Unassigned", "verified": False, "node": "west_corridor_mid", "floor": "Second Floor"},
    "339": {"name": "Room 339 (Unassigned)", "department": "Unassigned", "verified": False, "node": "west_corridor_mid", "floor": "Second Floor"},
}

FLOOR2_ROOMS: Dict[str, Dict[str, Any]] = {
    # === VERIFIED SECOND FLOOR ROOMS (13 Rooms) ===
    "316": {"name": "CSE HOD Room", "department": "CSE", "verified": True, "node": "cross_e_cse", "floor": "Second Floor"},
    "317": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "node": "cross_e_mid", "floor": "Second Floor"},
    "310": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "node": "east_cross_corner", "floor": "Second Floor"},
    "312": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "node": "east_cross_corner", "floor": "Second Floor"},
    "313": {"name": "CSE & AIML Staff Room", "department": "CSE / AIML", "verified": True, "node": "cross_e_mid", "floor": "Second Floor"},
    "311": {"name": "CSE Library", "department": "CSE", "verified": True, "node": "east_cross_corner", "floor": "Second Floor"},
    "314": {"name": "CSE Office Room", "department": "CSE", "verified": True, "node": "cross_e_mid", "floor": "Second Floor"},
    "344": {"name": "AIML HOD Room", "department": "AIML", "verified": True, "node": "cross_w_aiml", "floor": "Second Floor"},
    "345": {"name": "NSS Co-ordinator Room", "department": "Common", "verified": True, "node": "cross_w_aiml", "floor": "Second Floor"},
    "342": {"name": "Physics HOD Room", "department": "Physics", "verified": True, "node": "west_cross_corner", "floor": "Second Floor"},
    "340": {"name": "Physics Staff Room", "department": "Physics", "verified": True, "node": "west_cross_corner", "floor": "Second Floor"},
    "348": {"name": "Physics Lab 1", "department": "Physics", "verified": True, "node": "west_corridor_lab", "floor": "Second Floor"},
    "350": {"name": "Physics Lab 2", "department": "Physics", "verified": True, "node": "west_corridor_upper", "floor": "Second Floor"},
    # === OTHER VISIBLE NUMBERED ROOMS FROM SHEET (20 Rooms) ===
    "301": {"name": "Classroom 301", "department": "Academic", "verified": False, "node": "upper_cross_e", "floor": "Second Floor"},
    "302": {"name": "Classroom 302", "department": "Academic", "verified": False, "node": "upper_cross_e", "floor": "Second Floor"},
    "303": {"name": "Staff / Utility Space 303", "department": "Academic", "verified": False, "node": "upper_cross_e", "floor": "Second Floor"},
    "304": {"name": "Classroom 304", "department": "Academic", "verified": False, "node": "upper_ne_corner", "floor": "Second Floor"},
    "305": {"name": "Corner Hall 305", "department": "Academic", "verified": False, "node": "upper_ne_corner", "floor": "Second Floor"},
    "306": {"name": "Classroom 306", "department": "Academic", "verified": False, "node": "upper_ne_corner", "floor": "Second Floor"},
    "307": {"name": "Classroom 307", "department": "Academic", "verified": False, "node": "east_corridor_upper", "floor": "Second Floor"},
    "308": {"name": "Room 308 (Near Stairs)", "department": "Academic", "verified": False, "node": "east_corridor_upper", "floor": "Second Floor"},
    "309": {"name": "Classroom 309", "department": "Academic", "verified": False, "node": "east_corridor_309", "floor": "Second Floor"},
    "315": {"name": "Room 315", "department": "CSE", "verified": False, "node": "cross_e_cse", "floor": "Second Floor"},
    "343": {"name": "Room 343", "department": "AIML", "verified": False, "node": "cross_w_mid", "floor": "Second Floor"},
    "346": {"name": "Room 346", "department": "Common", "verified": False, "node": "cross_w_mid", "floor": "Second Floor"},
    "347": {"name": "Room 347", "department": "Physics", "verified": False, "node": "cross_w_mid", "floor": "Second Floor"},
    "349": {"name": "Room 349 (Near Stairs)", "department": "Physics", "verified": False, "node": "west_corridor_upper", "floor": "Second Floor"},
    "351": {"name": "Room 351", "department": "Physics", "verified": False, "node": "upper_nw_corner", "floor": "Second Floor"},
    "352": {"name": "Corner Room 352", "department": "Academic", "verified": False, "node": "upper_nw_corner", "floor": "Second Floor"},
    "353": {"name": "Classroom 353", "department": "Academic", "verified": False, "node": "upper_nw_corner", "floor": "Second Floor"},
    "354": {"name": "Classroom 354", "department": "Academic", "verified": False, "node": "upper_cross_w", "floor": "Second Floor"},
    "355": {"name": "Classroom 355", "department": "Academic", "verified": False, "node": "upper_cross_w", "floor": "Second Floor"},
    "356": {"name": "Room 356 (Near Stair-A)", "department": "Academic", "verified": False, "node": "upper_cross_w", "floor": "Second Floor"},
    **FLOOR2_UNVERIFIED_SLOTS,
}


# =============================================================================
# Ground Floor (Floor 0) & First Floor (Floor 1) Datasets
# =============================================================================

FLOOR0_NODE_COORDS: Dict[str, Tuple[float, float]] = {
    "entrance_rotunda": (700, 75),
    "upper_cross_mid": (700, 115),
    "upper_cross_w": (475, 115),
    "upper_nw_corner": (365, 115),
    "upper_cross_e": (925, 115),
    "upper_ne_corner": (1035, 115),
    "rotunda_lobby": (700, 215),
    "lobby_corridor_w": (520, 215),
    "lobby_corridor_e": (880, 215),
    "west_corridor_upper": (365, 215),
    "west_cross_corner": (365, 340),
    "east_corridor_upper": (1035, 215),
    "east_cross_corner": (1035, 340),
    "south_wing_bridge": (700, 340),
    "cross_w_mid": (475, 340),
    "cross_e_mid": (925, 340),
    "west_corridor_mid": (365, 530),
    "east_corridor_mid": (1035, 530),
    "stair_g1": (475, 152),
    "stair_g2": (925, 152),
}

FLOOR0_EDGES: List[Tuple[str, str]] = [
    ("entrance_rotunda", "upper_cross_mid"),
    ("upper_cross_mid", "rotunda_lobby"),
    ("rotunda_lobby", "south_wing_bridge"),
    ("upper_nw_corner", "upper_cross_w"),
    ("upper_cross_w", "upper_cross_mid"),
    ("upper_cross_mid", "upper_cross_e"),
    ("upper_cross_e", "upper_ne_corner"),
    ("upper_cross_w", "stair_g1"),
    ("upper_cross_e", "stair_g2"),
    ("west_corridor_upper", "lobby_corridor_w"),
    ("lobby_corridor_w", "rotunda_lobby"),
    ("rotunda_lobby", "lobby_corridor_e"),
    ("lobby_corridor_e", "east_corridor_upper"),
    ("upper_nw_corner", "west_corridor_upper"),
    ("west_corridor_upper", "west_cross_corner"),
    ("west_cross_corner", "west_corridor_mid"),
    ("upper_ne_corner", "east_corridor_upper"),
    ("east_corridor_upper", "east_cross_corner"),
    ("east_cross_corner", "east_corridor_mid"),
    ("west_cross_corner", "cross_w_mid"),
    ("cross_w_mid", "south_wing_bridge"),
    ("south_wing_bridge", "cross_e_mid"),
    ("cross_e_mid", "east_cross_corner"),
]

FLOOR0_GRAPH = _build_weighted_graph(FLOOR0_NODE_COORDS, FLOOR0_EDGES)

FLOOR0_ROOMS: Dict[str, Dict[str, Any]] = {
    "101": {"name": "Principal's Office & Chamber", "department": "Admin", "verified": True, "node": "upper_cross_e", "floor": "Ground Floor"},
    "102": {"name": "Main Foyer & Helpdesk", "department": "Admin", "verified": True, "node": "rotunda_lobby", "floor": "Ground Floor"},
    "103": {"name": "Accounts & Student Section", "department": "Admin", "verified": True, "node": "east_corridor_upper", "floor": "Ground Floor"},
    "105": {"name": "Examination Section", "department": "Admin", "verified": True, "node": "east_cross_corner", "floor": "Ground Floor"},
    "108": {"name": "Student Welfare Officer (SWO)", "department": "Admin", "verified": True, "node": "upper_cross_w", "floor": "Ground Floor"},
    "110": {"name": "Faculty Board & Conference Room", "department": "Admin", "verified": True, "node": "cross_w_mid", "floor": "Ground Floor"},
    "112": {"name": "ECE HOD Chamber", "department": "ECE", "verified": True, "node": "cross_e_mid", "floor": "Ground Floor"},
    "115": {"name": "Analog & Digital Electronics Lab", "department": "ECE", "verified": True, "node": "east_corridor_mid", "floor": "Ground Floor"},
    "118": {"name": "Microcontroller & Embedded Lab", "department": "ECE", "verified": False, "node": "west_corridor_mid", "floor": "Ground Floor"},
}

FLOOR1_NODE_COORDS: Dict[str, Tuple[float, float]] = dict(FLOOR0_NODE_COORDS)
FLOOR1_GRAPH = _build_weighted_graph(FLOOR1_NODE_COORDS, FLOOR0_EDGES)

FLOOR1_ROOMS: Dict[str, Dict[str, Any]] = {
    "201": {"name": "Training & Placement Cell (TPC)", "department": "Admin", "verified": True, "node": "upper_cross_e", "floor": "First Floor"},
    "204": {"name": "Central Server & Network Centre", "department": "Admin", "verified": True, "node": "east_corridor_upper", "floor": "First Floor"},
    "206": {"name": "Chemistry HOD & Staff Room", "department": "Chemistry", "verified": True, "node": "west_corridor_upper", "floor": "First Floor"},
    "208": {"name": "Mathematics Department", "department": "Maths", "verified": True, "node": "west_cross_corner", "floor": "First Floor"},
    "210": {"name": "CSE Seminar & Lecture Hall", "department": "CSE", "verified": True, "node": "cross_e_mid", "floor": "First Floor"},
    "212": {"name": "Computer Center Lab 1", "department": "CSE", "verified": True, "node": "east_cross_corner", "floor": "First Floor"},
    "214": {"name": "Advanced Programming Lab", "department": "CSE", "verified": True, "node": "east_corridor_mid", "floor": "First Floor"},
    "216": {"name": "DBMS & Web Tech Lab", "department": "CSE", "verified": True, "node": "cross_w_mid", "floor": "First Floor"},
    "220": {"name": "Digital Library & e-Learning Hall", "department": "Library", "verified": True, "node": "rotunda_lobby", "floor": "First Floor"},
}


def get_floor_bundle(floor: str = "2") -> Tuple[Dict[str, List[Tuple[str, float]]], Dict[str, Dict[str, Any]], Dict[str, Tuple[float, float]], str]:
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
    """Find shortest weighted path using Dijkstra's algorithm."""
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
    """Resolve a room number or graph node ID to its corridor graph node."""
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
    """Get room information including department, verified status, and graph node."""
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
            "total_distance_m": 3.0,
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
    labels = {
        "entrance_rotunda": "Main Entrance Rotunda",
        "upper_cross_mid": "Upper Rotunda Gallery",
        "upper_cross_w": "Upper Left Corridor",
        "upper_nw_corner": "Upper Left Corner",
        "upper_cross_e": "Upper Right Corridor",
        "upper_ne_corner": "Upper Right Corner",
        "stair_a": "Stair-A (Left Wing)",
        "stair_ne": "NE Staircase",
        "rotunda_lobby": "Central Circular Lobby",
        "lobby_corridor_w": "Left Lobby Corridor",
        "lobby_corridor_e": "Right Lobby Corridor",
        "west_corridor_upper": "Left Wing Upper Corridor",
        "west_corridor_lab": "Left Wing Physics Corridor",
        "west_cross_corner": "Left Wing Cross Junction",
        "stair_w": "Left Wing Staircase",
        "east_corridor_upper": "Right Wing Upper Corridor",
        "east_corridor_309": "Right Wing Corridor (Room 309)",
        "east_cross_corner": "Right Wing Cross Junction",
        "stair_e": "Right Wing Staircase",
        "south_wing_bridge": "South Wing Connector",
        "cross_w_mid": "Inner Left Cross-Corridor",
        "cross_w_aiml": "AIML / NSS Corridor Bay",
        "cross_e_cse": "CSE HOD Corridor Bay",
        "cross_e_mid": "CSE Staff / Office Corridor",
        "west_corridor_mid": "Left Courtyard Corridor",
        "east_corridor_mid": "Right Courtyard Corridor",
        "west_bridge_corner": "Lower-Left Bridge Junction",
        "east_bridge_corner": "Lower-Right Bridge Junction",
        "lower_bridge_mid": "Lower Central Connector",
        "west_corridor_low": "Amphitheater Side Corridor",
        "east_corridor_low": "Lower-Right Wing Corridor",
        "lower_sw_corner": "Bottom-Left Corner",
        "lower_se_corner": "Bottom-Right Corner",
        "bottom_corridor_w": "Bottom Corridor West",
        "bottom_corridor_mid": "Bottom Central Junction",
        "bottom_corridor_e": "Bottom Corridor East",
    }
    return labels.get(node_id, node_id.replace("_", " ").replace("-", " ").title())


def generate_turn_by_turn_directions(
    path_data: Dict[str, Any],
    floor: str = "2",
    dest_label: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Generate accurate turn-by-turn directions from orthogonal corridor path vectors."""
    if not path_data.get("success") or not path_data.get("path"):
        return []

    graph, _, coords, floor_label = get_floor_bundle(floor)
    path = path_data["path"]

    if len(path) == 1:
        dest_text = dest_label or _human_node_label(path[0])
        return [
            {
                "instruction": f"Walk 3.0 m along the adjacent corridor to {dest_text}",
                "distance_m": 3.0,
                "action": "straight",
            },
            {
                "instruction": f"You have arrived at {dest_text} ({floor_label})",
                "distance_m": 0.0,
                "action": "arrive",
            },
        ]

    directions: List[Dict[str, Any]] = []

    def edge_dist(u: str, v: str) -> float:
        for nbr, d in graph.get(u, []):
            if nbr == v:
                return d
        return 5.0

    # Initial leg
    first_dist = edge_dist(path[0], path[1])
    directions.append(
        {
            "instruction": f"Head straight along {_human_node_label(path[0])} toward {_human_node_label(path[1])} ({first_dist} m)",
            "distance_m": first_dist,
            "action": "straight",
        }
    )

    for i in range(1, len(path) - 1):
        prev_node = path[i - 1]
        curr_node = path[i]
        next_node = path[i + 1]
        seg_dist = edge_dist(curr_node, next_node)

        p1 = coords.get(prev_node)
        p2 = coords.get(curr_node)
        p3 = coords.get(next_node)

        if not (p1 and p2 and p3):
            directions.append(
                {
                    "instruction": f"Continue straight toward {_human_node_label(next_node)} ({seg_dist} m)",
                    "distance_m": seg_dist,
                    "action": "straight",
                }
            )
            continue

        dx1, dy1 = p2[0] - p1[0], p2[1] - p1[1]
        dx2, dy2 = p3[0] - p2[0], p3[1] - p2[1]
        cross = dx1 * dy2 - dy1 * dx2
        dot = dx1 * dx2 + dy1 * dy2
        angle_deg = math.degrees(math.atan2(cross, dot))

        if abs(angle_deg) < 25:
            action = "straight"
            text = f"Continue straight past {_human_node_label(curr_node)} ({seg_dist} m)"
        elif angle_deg >= 25 and angle_deg <= 155:
            action = "right"
            text = f"Turn right at {_human_node_label(curr_node)} toward {_human_node_label(next_node)} ({seg_dist} m)"
        elif angle_deg <= -25 and angle_deg >= -155:
            action = "left"
            text = f"Turn left at {_human_node_label(curr_node)} toward {_human_node_label(next_node)} ({seg_dist} m)"
        else:
            action = "u_turn"
            text = f"Turn around at {_human_node_label(curr_node)} ({seg_dist} m)"

        directions.append(
            {
                "instruction": text,
                "distance_m": seg_dist,
                "action": action,
            }
        )

    dest_text = dest_label or _human_node_label(path[-1])
    directions.append(
        {
            "instruction": f"You have arrived at {dest_text} ({floor_label})",
            "distance_m": 0.0,
            "action": "arrive",
        }
    )
    return directions


def generate_floor2_dataset() -> Dict[str, Any]:
    """Generate the complete Second Floor dataset for backend integration."""
    verified_rooms = get_all_verified_rooms("2")
    departments = sorted({r.get("department", "Unknown") for r in FLOOR2_ROOMS.values()})
    return {
        "floor": 2,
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
                "floor": info.get("floor", "Second Floor"),
            }
            for room_num, info in sorted(FLOOR2_ROOMS.items())
        },
        "node_coordinates": {
            node: {"x": round(x), "y": round(y)}
            for node, (x, y) in FLOOR2_NODE_COORDS.items()
        },
    }
