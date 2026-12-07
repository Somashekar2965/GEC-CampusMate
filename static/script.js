// CampusMate VTU Student Portal - Client Application

let currentView = 'home';
let lastNonContactView = 'home';
let activeCategory = null;
let activeLocationCategory = 'all';
let sessionHistory = [];
let currentDeleteFilename = '';
let adminAuthenticated = false;
let adminAuthToken = '';

let documentsCache = [];
let vtuCircularsCache = [];
let vtuPinnedCollapsed = false;
let postedCircularIdsInSession = new Set();
let activeAutocompleteIndex = -1;
let searchDebounceTimer = null;

const ADMIN_TOKEN_STORAGE_KEY = 'campusmate-admin-token';
const SEEN_CIRCULARS_KEY = 'campusmate-seen-vtu-circulars';
let VTU_NOTIFICATIONS_URL = 'https://vtucircle.com/';

const CATEGORY_CHIPS = {
  locations: [
    "Where is the Principal office and Chamber?",
    "Where is the Examination Section and Student Section?",
    "Where is the CSE Department and Programming Lab?",
    "Where is the Central Library and Digital Library?",
    "Where is the College Canteen and Boys/Girls Hostels?"
  ],
  'first-year': [
    "What subjects are in Physics Cycle vs Chemistry Cycle?",
    "What scientific calculators are allowed in VTU exams?",
    "How does branch change work after 1st year?",
    "What happens during mandatory Student Induction Program?"
  ],
  academics: [
    "What is the minimum attendance requirement at GEC Hassan?",
    "What are the passing criteria for CIE and SEE?",
    "What is the VTU vertical progression and backlog rule?",
    "How do I apply for revaluation and answer script photocopy?"
  ],
  scholarships: [
    "How to apply for SSP Post-Matric Scholarship?",
    "What documents are required for SSP Karnataka?",
    "What are the benefits under the SNQ fee quota?",
    "What central scholarships are on National Scholarship Portal?"
  ],
  transport: [
    "How do I apply for KSRTC student bus pass on Seva Sindhu?",
    "What are the college bus timings and routes in Hassan?",
    "What are the hostel room rent and mess fees?"
  ]
};

const CALCULATOR_TOOLS = [
  {
    id: 'calc-passing',
    title: 'CIE / SEE Passing Marks Calculator',
    subtitle: 'Calculate required SEE marks and aggregate passing threshold (VTU rules)',
    keywords: 'cie see passing marks calculator internals exam aggregate 40 18 20',
    focusId: 'cieInput'
  },
  {
    id: 'calc-cgpa',
    title: 'VTU CGPA to Percentage Converter',
    subtitle: 'Convert cumulative CGPA to percentage and class (FCD / FC / SC)',
    keywords: 'cgpa percentage converter sgpa marks class distinction',
    focusId: 'cgpaInput'
  },
  {
    id: 'calc-rules',
    title: 'VTU Passing & Attendance Rules Table',
    subtitle: 'Official thresholds for CIE (20/50), SEE (18/50), Aggregate (40/100), Attendance (85%)',
    keywords: 'vtu passing rules attendance 85% 75% nsar detention regulation',
    focusId: 'cieInput'
  }
];

// ------------------------------------------------------------
// Multi-Floor Indoor Wayfinding Engine (Horizontal Layout 1600x920)
// ------------------------------------------------------------

const DIR_SCALE_M_PER_UNIT = 0.05;

function computeDoorAndEntry(info) {
  const { x, y, w, h } = info.rect;
  const side = info.doorSide;
  const cCoord = info.corridorCoord;
  let door;
  let entry;

  if (side === 'top') {
    door = { x: Math.round((x + w / 2) * 10) / 10, y };
    entry = { x: door.x, y: cCoord };
  } else if (side === 'bottom') {
    door = { x: Math.round((x + w / 2) * 10) / 10, y: y + h };
    entry = { x: door.x, y: cCoord };
  } else if (side === 'left') {
    door = { x, y: Math.round((y + h / 2) * 10) / 10 };
    entry = { x: cCoord, y: door.y };
  } else {
    door = { x: x + w, y: Math.round((y + h / 2) * 10) / 10 };
    entry = { x: cCoord, y: door.y };
  }

  if (info.entryOverride) {
    entry = { x: info.entryOverride[0], y: info.entryOverride[1] };
  }
  return { door, entry };
}

function pointOnOrthoSegment(px, py, x1, y1, x2, y2, tol = 1.5) {
  if (Math.abs(x1 - x2) <= tol && Math.abs(px - x1) <= tol) {
    return py >= Math.min(y1, y2) - tol && py <= Math.max(y1, y2) + tol;
  }
  if (Math.abs(y1 - y2) <= tol && Math.abs(py - y1) <= tol) {
    return px >= Math.min(x1, x2) - tol && px <= Math.max(x1, x2) + tol;
  }
  return false;
}

function rotate180Blueprint(skeletonNodes, roomsRaw, width = 1600, height = 920) {
  const flip = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };
  const rotNodes = {};
  Object.entries(skeletonNodes).forEach(([k, v]) => {
    rotNodes[k] = { ...v, x: width - v.x, y: height - v.y };
  });
  const rotRooms = {};
  Object.entries(roomsRaw).forEach(([k, v]) => {
    const r = v.rect;
    const ns = flip[v.doorSide];
    const nc = (ns === 'left' || ns === 'right') ? (width - v.corridorCoord) : (height - v.corridorCoord);
    const item = {
      ...v,
      rect: { x: width - (r.x + r.w), y: height - (r.y + r.h), w: r.w, h: r.h },
      doorSide: ns,
      corridorCoord: nc
    };
    if (v.entryOverride) {
      item.entryOverride = [width - v.entryOverride[0], height - v.entryOverride[1]];
    }
    rotRooms[k] = item;
  });
  return { skeletonNodes: rotNodes, roomsRaw: rotRooms };
}

function buildFloorWithRoomEntries(skeletonNodes, skeletonSegments, roomsRaw) {
  const rotated = rotate180Blueprint(skeletonNodes, roomsRaw);
  skeletonNodes = rotated.skeletonNodes;
  roomsRaw = rotated.roomsRaw;
  const coords = {};
  Object.entries(skeletonNodes).forEach(([k, v]) => { coords[k] = { ...v }; });
  const rooms = {};

  Object.entries(roomsRaw).forEach(([roomNum, raw]) => {
    const { door, entry } = computeDoorAndEntry(raw);
    const entryId = `entry_${roomNum}`;
    coords[entryId] = {
      x: entry.x,
      y: entry.y,
      type: 'room_entry',
      room: roomNum,
      label: `Room ${roomNum} doorway`
    };
    rooms[roomNum] = {
      ...raw,
      room_number: roomNum,
      node: entryId,
      door,
      entry
    };
  });

  const edges = {};
  Object.keys(coords).forEach(k => { edges[k] = []; });

  skeletonSegments.forEach(([u, v]) => {
    if (!coords[u] || !coords[v]) return;
    const x1 = coords[u].x;
    const y1 = coords[u].y;
    const x2 = coords[v].x;
    const y2 = coords[v].y;
    const onSeg = [];

    Object.entries(coords).forEach(([nid, c]) => {
      if (pointOnOrthoSegment(c.x, c.y, x1, y1, x2, y2)) {
        onSeg.push({ proj: Math.hypot(c.x - x1, c.y - y1), nid });
      }
    });

    onSeg.sort((a, b) => a.proj - b.proj);
    for (let i = 0; i < onSeg.length - 1; i++) {
      const a = onSeg[i].nid;
      const b = onSeg[i + 1].nid;
      if (a === b) continue;
      if (!edges[a].includes(b)) edges[a].push(b);
      if (!edges[b].includes(a)) edges[b].push(a);
    }
  });

  return { graph: { nodes: coords, edges }, rooms, coords };
}

// ── Second Floor (Floor 2) Horizontal Blueprint (1600x920) ──
const FLOOR2_SKELETON_NODES = {
  entrance_rotunda: { x: 115, y: 460, type: 'entry', label: 'Main Entrance Rotunda' },
  front_gallery_top_ext: { x: 185, y: 95, type: 'hall', label: 'Front-Top Corridor' },
  nw_corner: { x: 185, y: 145, type: 'hall', label: 'Top-Left Corridor Corner' },
  front_gallery_top: { x: 185, y: 294, type: 'hall', label: 'Front Upper Gallery' },
  front_gallery_mid: { x: 185, y: 460, type: 'hall', label: 'Entrance Rotunda Gallery' },
  front_gallery_bot: { x: 185, y: 626, type: 'hall', label: 'Front Lower Gallery' },
  sw_corner: { x: 185, y: 775, type: 'hall', label: 'Bottom-Left Corridor Corner' },
  front_gallery_bot_ext: { x: 185, y: 825, type: 'hall', label: 'Front-Bottom Corridor' },
  stair_top_front: { x: 235, y: 294, type: 'stairwell', label: 'Top-Front Staircase' },
  stair_a: { x: 235, y: 626, type: 'stairwell', label: 'Stair-A (Bottom-Front)' },
  top_rotunda_cross: { x: 340, y: 145, type: 'hall', label: 'Top Wing Rotunda Junction' },
  rotunda_lobby: { x: 340, y: 460, type: 'hall', label: 'Central Circular Lobby' },
  bot_rotunda_cross: { x: 340, y: 775, type: 'hall', label: 'Bottom Wing Rotunda Junction' },
  top_cross_ext: { x: 530, y: 79, type: 'hall', label: 'Library Bay Corridor' },
  top_cross_junction: { x: 530, y: 145, type: 'hall', label: 'Top Wing Cross Junction' },
  south_wing_bridge: { x: 530, y: 460, type: 'hall', label: 'South Wing Connector' },
  bot_cross_junction: { x: 530, y: 775, type: 'hall', label: 'Bottom Wing Cross Junction' },
  top_bridge_junction: { x: 1060, y: 145, type: 'hall', label: 'Top Mid-Bridge Junction' },
  lower_bridge_mid: { x: 1060, y: 460, type: 'hall', label: 'Mid-Building Connector' },
  bot_bridge_junction: { x: 1060, y: 775, type: 'hall', label: 'Bottom Mid-Bridge Junction' },
  ne_top_ext: { x: 1445, y: 106, type: 'hall', label: 'North-Top Wing End' },
  ne_corner: { x: 1445, y: 145, type: 'hall', label: 'Top-Right North Wing Corner' },
  north_wing_mid: { x: 1445, y: 460, type: 'hall', label: 'North Wing Center Corridor' },
  se_corner: { x: 1445, y: 775, type: 'hall', label: 'Bottom-Right North Wing Corner' },
  se_bot_ext: { x: 1445, y: 814, type: 'hall', label: 'North-Bottom Wing End' }
};

const FLOOR2_SKELETON_SEGMENTS = [
  ['entrance_rotunda', 'front_gallery_mid'],
  ['front_gallery_mid', 'rotunda_lobby'],
  ['rotunda_lobby', 'south_wing_bridge'],
  ['front_gallery_top_ext', 'front_gallery_bot_ext'],
  ['front_gallery_top', 'stair_top_front'],
  ['front_gallery_bot', 'stair_a'],
  ['nw_corner', 'ne_corner'],
  ['sw_corner', 'se_corner'],
  ['top_rotunda_cross', 'bot_rotunda_cross'],
  ['top_cross_ext', 'bot_cross_junction'],
  ['top_bridge_junction', 'bot_bridge_junction'],
  ['lower_bridge_mid', 'north_wing_mid'],
  ['ne_top_ext', 'se_bot_ext']
];

// Unverified remaining room slots (318-339) grouped cleanly in one place for easy future updates
const FLOOR2_UNVERIFIED_RAW = {
  '318': { name: 'Room 318 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 620, y: 64, w: 78, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '319': { name: 'Room 319 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 702, y: 64, w: 78, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '320': { name: 'Room 320 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 784, y: 64, w: 78, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '321': { name: 'Room 321 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 866, y: 64, w: 84, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '322': { name: 'Room 322 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 954, y: 64, w: 86, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '323': { name: 'Room 323 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1080, y: 64, w: 110, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '324': { name: 'Room 324 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1194, y: 64, w: 112, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '325': { name: 'Room 325 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1310, y: 64, w: 115, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '326': { name: 'Room 326 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 64, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '327': { name: 'Room 327 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 152, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '328': { name: 'Room 328 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 240, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '329': { name: 'Room 329 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 328, w: 60, h: 86 }, doorSide: 'left', corridorCoord: 1445 },
  '330': { name: 'Room 330 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 418, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '331': { name: 'Room 331 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 506, w: 60, h: 86 }, doorSide: 'left', corridorCoord: 1445 },
  '332': { name: 'Room 332 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 596, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '333': { name: 'Room 333 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 684, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '334': { name: 'Room 334 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1464, y: 772, w: 60, h: 84 }, doorSide: 'left', corridorCoord: 1445 },
  '335': { name: 'Room 335 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1310, y: 794, w: 115, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '336': { name: 'Room 336 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1194, y: 794, w: 112, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '337': { name: 'Room 337 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 1080, y: 794, w: 110, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '338': { name: 'Room 338 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 840, y: 794, w: 200, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '339': { name: 'Room 339 (Unassigned)', department: 'Unassigned', verified: false, rect: { x: 620, y: 794, w: 214, h: 62 }, doorSide: 'top', corridorCoord: 775 }
};

const FLOOR2_ROOMS_RAW = {
  // Verified Second Floor Rooms (13)
  '316': { name: 'CSE HOD Room', department: 'CSE', verified: true, rect: { x: 465, y: 267, w: 49, h: 68 }, doorSide: 'right', corridorCoord: 530, directions: 'Top Cross-Corridor, inner wing' },
  '317': { name: 'CSE & AIML Staff Room', department: 'CSE / AIML', verified: true, rect: { x: 465, y: 195, w: 49, h: 68 }, doorSide: 'right', corridorCoord: 530, directions: 'Adjacent to CSE HOD Room 316' },
  '310': { name: 'CSE & AIML Staff Room', department: 'CSE / AIML', verified: true, rect: { x: 466, y: 96, w: 48, h: 30 }, doorSide: 'bottom', corridorCoord: 145, directions: 'Top Wing corner beside 311' },
  '311': { name: 'CSE Library', department: 'CSE', verified: true, rect: { x: 466, y: 64, w: 48, h: 30 }, doorSide: 'right', corridorCoord: 530, directions: 'Top Wing outer bay beside 310' },
  '312': { name: 'CSE & AIML Staff Room', department: 'CSE / AIML', verified: true, rect: { x: 546, y: 64, w: 68, h: 62 }, doorSide: 'bottom', corridorCoord: 145, directions: 'Top Wing past cross junction' },
  '313': { name: 'CSE & AIML Staff Room', department: 'CSE / AIML', verified: true, rect: { x: 546, y: 185, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530, directions: 'Cross-Corridor, courtyard side' },
  '314': { name: 'CSE Office Room', department: 'CSE', verified: true, rect: { x: 546, y: 241, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530, directions: 'Between Rooms 313 and 315' },
  '344': { name: 'AIML HOD Room', department: 'AIML', verified: true, rect: { x: 465, y: 585, w: 49, h: 64 }, doorSide: 'right', corridorCoord: 530, directions: 'Lower Cross-Corridor near South Wing' },
  '345': { name: 'NSS Co-ordinator Room', department: 'Common', verified: true, rect: { x: 546, y: 571, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530, directions: 'Opposite AIML HOD Room 344' },
  '342': { name: 'Physics HOD Room', department: 'Physics', verified: true, rect: { x: 448, y: 794, w: 66, h: 62 }, doorSide: 'top', corridorCoord: 775, directions: 'Bottom Wing before cross junction' },
  '340': { name: 'Physics Staff Room', department: 'Physics', verified: true, rect: { x: 546, y: 794, w: 68, h: 62 }, doorSide: 'top', corridorCoord: 775, directions: 'Bottom Wing past cross junction' },
  '348': { name: 'Physics Lab 1', department: 'Physics', verified: true, rect: { x: 358, y: 794, w: 86, h: 62 }, doorSide: 'top', corridorCoord: 775, directions: 'Bottom Wing beside Physics HOD Room' },
  '350': { name: 'Physics Lab 2', department: 'Physics', verified: true, rect: { x: 262, y: 824, w: 90, h: 32 }, doorSide: 'top', corridorCoord: 775, entryOverride: [354, 775], directions: 'Bottom Wing outer bay beside Stairs' },

  // Other Visible Numbered Rooms from Sheet (20)
  '301': { name: 'Classroom 301', department: 'Academic', verified: false, rect: { x: 98, y: 262, w: 66, h: 64 }, doorSide: 'right', corridorCoord: 185 },
  '302': { name: 'Classroom 302', department: 'Academic', verified: false, rect: { x: 98, y: 196, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '303': { name: 'Staff / Utility Space 303', department: 'Academic', verified: false, rect: { x: 204, y: 196, w: 62, h: 62 }, doorSide: 'left', corridorCoord: 185, entryOverride: [185, 244] },
  '304': { name: 'Classroom 304', department: 'Academic', verified: false, rect: { x: 98, y: 130, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '305': { name: 'Corner Hall 305', department: 'Academic', verified: false, rect: { x: 98, y: 64, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '306': { name: 'Classroom 306', department: 'Academic', verified: false, rect: { x: 204, y: 64, w: 54, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '307': { name: 'Classroom 307', department: 'Academic', verified: false, rect: { x: 262, y: 64, w: 80, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '308': { name: 'Room 308 (Near Stairs)', department: 'Academic', verified: false, rect: { x: 346, y: 96, w: 58, h: 30 }, doorSide: 'bottom', corridorCoord: 145 },
  '309': { name: 'Classroom 309', department: 'Academic', verified: false, rect: { x: 408, y: 64, w: 54, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '315': { name: 'Room 315', department: 'CSE', verified: false, rect: { x: 546, y: 297, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530 },
  '343': { name: 'Room 343', department: 'AIML', verified: false, rect: { x: 465, y: 653, w: 49, h: 86 }, doorSide: 'right', corridorCoord: 530 },
  '346': { name: 'Room 346', department: 'Common', verified: false, rect: { x: 546, y: 627, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530 },
  '347': { name: 'Room 347', department: 'Physics', verified: false, rect: { x: 546, y: 683, w: 48, h: 52 }, doorSide: 'left', corridorCoord: 530 },
  '349': { name: 'Room 349 (Near Stairs)', department: 'Physics', verified: false, rect: { x: 326, y: 794, w: 26, h: 28 }, doorSide: 'top', corridorCoord: 775 },
  '351': { name: 'Room 351', department: 'Physics', verified: false, rect: { x: 204, y: 794, w: 54, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '352': { name: 'Corner Room 352', department: 'Academic', verified: false, rect: { x: 98, y: 794, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '353': { name: 'Classroom 353', department: 'Academic', verified: false, rect: { x: 98, y: 728, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '354': { name: 'Classroom 354', department: 'Academic', verified: false, rect: { x: 98, y: 662, w: 66, h: 62 }, doorSide: 'right', corridorCoord: 185 },
  '355': { name: 'Classroom 355', department: 'Academic', verified: false, rect: { x: 98, y: 594, w: 66, h: 64 }, doorSide: 'right', corridorCoord: 185 },
  '356': { name: 'Room 356 (Near Stair-A)', department: 'Academic', verified: false, rect: { x: 204, y: 662, w: 62, h: 62 }, doorSide: 'left', corridorCoord: 185, entryOverride: [185, 706] },
  ...FLOOR2_UNVERIFIED_RAW
};

const FLOOR2_BUILT = buildFloorWithRoomEntries(FLOOR2_SKELETON_NODES, FLOOR2_SKELETON_SEGMENTS, FLOOR2_ROOMS_RAW);
const FLOOR2_GRAPH = FLOOR2_BUILT.graph;
const FLOOR2_ROOMS = FLOOR2_BUILT.rooms;
const FLOOR2_NODE_COORDS = FLOOR2_BUILT.coords;

// ── Ground Floor (Floor 0) Horizontal Blueprint ──
const FLOOR0_SKELETON_NODES = {
  entrance_rotunda: { x: 115, y: 460, type: 'entry', label: 'Main Entrance Portico' },
  nw_corner: { x: 185, y: 145, type: 'hall', label: 'Top-Left Corridor Corner' },
  front_gallery_top: { x: 185, y: 294, type: 'hall', label: 'Front Upper Gallery' },
  front_gallery_mid: { x: 185, y: 460, type: 'hall', label: 'Main Entrance Gallery' },
  front_gallery_bot: { x: 185, y: 626, type: 'hall', label: 'Front Lower Gallery' },
  sw_corner: { x: 185, y: 775, type: 'hall', label: 'Bottom-Left Corridor Corner' },
  stair_g1: { x: 235, y: 294, type: 'stairwell', label: 'Ground Stair-A (Top)' },
  stair_g2: { x: 235, y: 626, type: 'stairwell', label: 'Ground Stair-B (Bottom)' },
  top_rotunda_cross: { x: 340, y: 145, type: 'hall', label: 'Top Lobby Junction' },
  rotunda_lobby: { x: 340, y: 460, type: 'hall', label: 'Central Visitor Lobby' },
  bot_rotunda_cross: { x: 340, y: 775, type: 'hall', label: 'Bottom Lobby Junction' },
  top_cross_junction: { x: 530, y: 145, type: 'hall', label: 'Top Wing Cross Junction' },
  south_wing_bridge: { x: 530, y: 460, type: 'hall', label: 'South Wing Connector' },
  bot_cross_junction: { x: 530, y: 775, type: 'hall', label: 'Bottom Wing Cross Junction' },
  top_mid_wing: { x: 980, y: 145, type: 'hall', label: 'Top East Wing End' },
  bot_mid_wing: { x: 980, y: 775, type: 'hall', label: 'Bottom East Wing End' }
};

const FLOOR0_SKELETON_SEGMENTS = [
  ['entrance_rotunda', 'front_gallery_mid'],
  ['front_gallery_mid', 'rotunda_lobby'],
  ['rotunda_lobby', 'south_wing_bridge'],
  ['nw_corner', 'sw_corner'],
  ['front_gallery_top', 'stair_g1'],
  ['front_gallery_bot', 'stair_g2'],
  ['nw_corner', 'top_mid_wing'],
  ['sw_corner', 'bot_mid_wing'],
  ['top_rotunda_cross', 'bot_rotunda_cross'],
  ['top_cross_junction', 'bot_cross_junction'],
  ['top_mid_wing', 'bot_mid_wing']
];

const FLOOR0_ROOMS_RAW = {
  '101': { name: "Principal's Office & Chamber", department: 'Admin', verified: true, rect: { x: 210, y: 64, w: 110, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '102': { name: 'Main Foyer & Helpdesk', department: 'Admin', verified: true, rect: { x: 225, y: 395, w: 90, h: 46 }, doorSide: 'bottom', corridorCoord: 460 },
  '103': { name: 'Accounts & Student Section', department: 'Admin', verified: true, rect: { x: 360, y: 64, w: 145, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '105': { name: 'Examination Section', department: 'Admin', verified: true, rect: { x: 550, y: 64, w: 140, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '108': { name: 'Student Welfare Officer (SWO)', department: 'Admin', verified: true, rect: { x: 210, y: 794, w: 130, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '110': { name: 'Faculty Board & Conference Hall', department: 'Admin', verified: true, rect: { x: 360, y: 794, w: 150, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '112': { name: 'ECE HOD Chamber', department: 'ECE', verified: true, rect: { x: 462, y: 230, w: 52, h: 95 }, doorSide: 'right', corridorCoord: 530 },
  '115': { name: 'Analog & Digital Electronics Lab', department: 'ECE', verified: true, rect: { x: 710, y: 64, w: 190, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '118': { name: 'Microcontroller & Embedded Lab', department: 'ECE', verified: false, rect: { x: 550, y: 794, w: 190, h: 62 }, doorSide: 'top', corridorCoord: 775 }
};

const FLOOR0_BUILT = buildFloorWithRoomEntries(FLOOR0_SKELETON_NODES, FLOOR0_SKELETON_SEGMENTS, FLOOR0_ROOMS_RAW);
const FLOOR0_GRAPH = FLOOR0_BUILT.graph;
const FLOOR0_ROOMS = FLOOR0_BUILT.rooms;
const FLOOR0_NODE_COORDS = FLOOR0_BUILT.coords;

// ── First Floor (Floor 1) Horizontal Blueprint ──
const FLOOR1_SKELETON_NODES = {
  ...FLOOR0_SKELETON_NODES,
  entrance_rotunda: { x: 115, y: 460, type: 'entry', label: 'First Floor Central Landing' },
  stair_g1: { x: 235, y: 294, type: 'stairwell', label: 'First Floor Stair-A (Top)' },
  stair_g2: { x: 235, y: 626, type: 'stairwell', label: 'First Floor Stair-B (Bottom)' }
};

const FLOOR1_ROOMS_RAW = {
  '201': { name: 'Training & Placement Cell (TPC)', department: 'Admin', verified: true, rect: { x: 210, y: 64, w: 125, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '204': { name: 'Central Server & Network Centre', department: 'Admin', verified: true, rect: { x: 360, y: 64, w: 145, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '206': { name: 'Chemistry Dept HOD & Staff', department: 'Chemistry', verified: true, rect: { x: 210, y: 794, w: 130, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '208': { name: 'Mathematics Department', department: 'Maths', verified: true, rect: { x: 360, y: 794, w: 150, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '210': { name: 'CSE Seminar & Lecture Hall', department: 'CSE', verified: true, rect: { x: 462, y: 230, w: 52, h: 95 }, doorSide: 'right', corridorCoord: 530 },
  '212': { name: 'Computer Center Lab 1', department: 'CSE', verified: true, rect: { x: 550, y: 64, w: 145, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '214': { name: 'Advanced Programming Lab', department: 'CSE', verified: true, rect: { x: 710, y: 64, w: 190, h: 62 }, doorSide: 'bottom', corridorCoord: 145 },
  '216': { name: 'DBMS & Web Tech Lab', department: 'CSE', verified: true, rect: { x: 550, y: 794, w: 190, h: 62 }, doorSide: 'top', corridorCoord: 775 },
  '220': { name: 'Digital Library & e-Learning Hall', department: 'Library', verified: true, rect: { x: 225, y: 395, w: 90, h: 46 }, doorSide: 'bottom', corridorCoord: 460 }
};

const FLOOR1_BUILT = buildFloorWithRoomEntries(FLOOR1_SKELETON_NODES, FLOOR0_SKELETON_SEGMENTS, FLOOR1_ROOMS_RAW);
const FLOOR1_GRAPH = FLOOR1_BUILT.graph;
const FLOOR1_ROOMS = FLOOR1_BUILT.rooms;
const FLOOR1_NODE_COORDS = FLOOR1_BUILT.coords;

// ── State & DOM Helpers (Null-Safe) ──
const appState = {
  currentFloor: '2',
  mapClickMode: 'start',
  startRoom: null,
  destRoom: null,
  startNode: null,
  destNode: null,
  focusedRoom: null,
  pathData: null,
  turnDirections: [],
  stepNodeToTurnIdx: [],
  isNavigating: false,
  autoWalkInterval: null,
  autoWalkSpeed: 1050,
  voiceMuted: false,
  lastSpokenStep: -1,
  lastSpokenText: '',
  lastSpokenAt: 0,
  pathProgress: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  searchFilter: '',
  activeSuggestionIdx: -1
};

function getDirEl(id) {
  return document.getElementById(id);
}

function getActiveGraph() {
  if (appState.currentFloor === '0') return FLOOR0_GRAPH;
  if (appState.currentFloor === '1') return FLOOR1_GRAPH;
  return FLOOR2_GRAPH;
}

function getActiveRooms() {
  if (appState.currentFloor === '0') return FLOOR0_ROOMS;
  if (appState.currentFloor === '1') return FLOOR1_ROOMS;
  return FLOOR2_ROOMS;
}

function getActiveCoords() {
  if (appState.currentFloor === '0') return FLOOR0_NODE_COORDS;
  if (appState.currentFloor === '1') return FLOOR1_NODE_COORDS;
  return FLOOR2_NODE_COORDS;
}

function getCurrentFloorLabel() {
  return { '0': 'Ground Floor', '1': 'First Floor', '2': 'Second Floor' }[appState.currentFloor] || 'Second Floor';
}

function getNodeLabel(nodeId) {
  const coords = getActiveCoords();
  return (coords[nodeId] && coords[nodeId].label) || String(nodeId).replace(/_/g, ' ');
}

function getEdgeDistanceMeters(u, v) {
  const coords = getActiveCoords();
  const c1 = coords[u];
  const c2 = coords[v];
  if (!c1 || !c2) return 4.0;
  return Math.max(0.8, Math.round(Math.hypot(c2.x - c1.x, c2.y - c1.y) * DIR_SCALE_M_PER_UNIT * 10) / 10);
}

function getRoomInfo(ident) {
  if (!ident) return null;
  const key = String(ident).trim();
  const rooms = getActiveRooms();
  const coords = getActiveCoords();
  if (rooms[key]) return rooms[key];
  if (coords[key]) {
    return { room_number: key, name: getNodeLabel(key), node: key, verified: false, department: 'Corridor' };
  }
  return null;
}

// ── Dijkstra Shortest Path (Weighted Corridor Graph) ──
function dijkstraShortestPath(startNode, destNode) {
  const graph = getActiveGraph();
  if (!startNode || !destNode || !graph.nodes[startNode] || !graph.nodes[destNode]) {
    return { success: false, error: 'Please choose valid start and destination locations.' };
  }

  if (startNode === destNode) {
    return {
      success: true,
      path: [startNode],
      total_distance_m: 2.0,
      via_nodes: [],
      adjacentSameNode: true
    };
  }

  const dist = { [startNode]: 0 };
  const prev = {};
  const visited = new Set();
  const pq = [{ node: startNode, d: 0 }];

  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const { node, d } = pq.shift();
    if (visited.has(node)) continue;
    visited.add(node);
    if (node === destNode) break;

    const neighbors = graph.edges[node] || [];
    for (const nbr of neighbors) {
      if (visited.has(nbr)) continue;
      const nd = d + getEdgeDistanceMeters(node, nbr);
      if (dist[nbr] === undefined || nd < dist[nbr]) {
        dist[nbr] = nd;
        prev[nbr] = node;
        pq.push({ node: nbr, d: nd });
      }
    }
  }

  if (prev[destNode] === undefined) {
    return { success: false, error: 'No corridor path found between those rooms.' };
  }

  const path = [];
  let curr = destNode;
  while (curr) {
    path.unshift(curr);
    curr = prev[curr];
  }

  return {
    success: true,
    path,
    total_distance_m: Math.round((dist[destNode] || 0) * 10) / 10,
    via_nodes: path.slice(1, -1),
    adjacentSameNode: false
  };
}

// ── Orthogonal Turn Angle Classification & Simplified Waypoint Directions ──
function classifyTurnAngle(p1, p2, p3) {
  const dx1 = p2.x - p1.x;
  const dy1 = p2.y - p1.y;
  const dx2 = p3.x - p2.x;
  const dy2 = p3.y - p2.y;
  const angleDeg = (Math.atan2(dx1 * dy2 - dy1 * dx2, dx1 * dx2 + dy1 * dy2) * 180) / Math.PI;
  if (Math.abs(angleDeg) < 25) return 'straight';
  if (angleDeg >= 25 && angleDeg <= 155) return 'right';
  if (angleDeg <= -25 && angleDeg >= -155) return 'left';
  return 'u_turn';
}

function generateTurnByTurnDirections(pathData) {
  const path = (pathData && pathData.path) || [];
  const coords = getActiveCoords();
  const floorLabel = getCurrentFloorLabel();
  const startLabel = appState.startRoom && appState.startRoom.room_number && /^\d+$/.test(appState.startRoom.room_number)
    ? `Room ${appState.startRoom.room_number} (${appState.startRoom.name})`
    : getNodeLabel(path[0]);
  const destLabel = appState.destRoom && appState.destRoom.room_number && /^\d+$/.test(appState.destRoom.room_number)
    ? `Room ${appState.destRoom.room_number} (${appState.destRoom.name})`
    : getNodeLabel(path[path.length - 1]);

  if (path.length === 0) {
    appState.stepNodeToTurnIdx = [];
    return [];
  }
  if (path.length === 1) {
    appState.stepNodeToTurnIdx = [0];
    return [
      { action: 'straight', icon: '⬆️', instruction: `Walk 2.0 m to ${destLabel}`, distance_m: 2.0, pathIndex: 0 },
      { action: 'arrive', icon: '🎯', instruction: `Arrive at ${destLabel} (${floorLabel})`, distance_m: 0, pathIndex: 0 }
    ];
  }

  // Extract major turn waypoints while keeping exact node index mapping for step-by-step playback
  const waypoints = [{ pathIdx: 0, node: path[0], distFromPrev: 0 }];
  let accum = 0;
  for (let i = 1; i < path.length - 1; i++) {
    accum += getEdgeDistanceMeters(path[i - 1], path[i]);
    const turn = classifyTurnAngle(coords[path[i - 1]], coords[path[i]], coords[path[i + 1]]);
    if (turn !== 'straight') {
      waypoints.push({ pathIdx: i, node: path[i], distFromPrev: Math.round(accum * 10) / 10 });
      accum = 0;
    }
  }
  accum += getEdgeDistanceMeters(path[path.length - 2], path[path.length - 1]);
  waypoints.push({ pathIdx: path.length - 1, node: path[path.length - 1], distFromPrev: Math.round(accum * 10) / 10 });

  const turns = [];
  if (waypoints.length >= 2) {
    const legDist = waypoints[1].distFromPrev;
    turns.push({
      action: 'straight',
      icon: '⬆️',
      instruction: `Exit ${startLabel} and head straight toward ${getNodeLabel(waypoints[1].node)} (${legDist} m)`,
      distance_m: legDist,
      pathIndex: 0
    });
  }

  for (let w = 1; w < waypoints.length - 1; w++) {
    const p1 = coords[waypoints[w - 1].node];
    const p2 = coords[waypoints[w].node];
    const p3 = coords[waypoints[w + 1].node];
    const action = classifyTurnAngle(p1, p2, p3);
    const legDist = waypoints[w + 1].distFromPrev;
    const landmark = getNodeLabel(waypoints[w].node);
    const nextTarget = w + 1 === waypoints.length - 1 ? destLabel : getNodeLabel(waypoints[w + 1].node);

    let icon = '⬆️';
    let text = `Continue straight past ${landmark} (${legDist} m)`;
    if (action === 'right') {
      icon = '➡️';
      text = `Turn right at ${landmark} toward ${nextTarget} (${legDist} m)`;
    } else if (action === 'left') {
      icon = '⬅️';
      text = `Turn left at ${landmark} toward ${nextTarget} (${legDist} m)`;
    } else if (action === 'u_turn') {
      icon = '🔄';
      text = `Turn around at ${landmark} (${legDist} m)`;
    }

    turns.push({ action, icon, instruction: text, distance_m: legDist, pathIndex: waypoints[w].pathIdx });
  }

  turns.push({
    action: 'arrive',
    icon: '🎯',
    instruction: `Arrive at ${destLabel} (${floorLabel})`,
    distance_m: 0,
    pathIndex: path.length - 1
  });

  // Map every node index along path[] to its corresponding active turn index
  const mapIdx = new Array(path.length).fill(0);
  for (let p = 0; p < path.length; p++) {
    let activeTurn = 0;
    for (let t = 0; t < turns.length; t++) {
      if (turns[t].pathIndex <= p) activeTurn = t;
    }
    mapIdx[p] = activeTurn;
  }
  appState.stepNodeToTurnIdx = mapIdx;

  return turns;
}

// ── Speech Synthesis (with Mute Toggle & Safe Fallback) ──
let preloadedVoice = null;

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const pick = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      preloadedVoice = voices.find(v => v.lang && v.lang.startsWith('en-IN'))
        || voices.find(v => v.lang && v.lang.startsWith('en'))
        || voices[0]
        || null;
    };
    pick();
    window.speechSynthesis.onvoiceschanged = pick;
  } catch (e) {}
}

function speakInstruction(text) {
  if (appState.voiceMuted) return;
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = String(text).trim();
  if (!clean) return;
  const now = Date.now();
  if (clean === appState.lastSpokenText && now - appState.lastSpokenAt < 900) return;

  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.lang = 'en-IN';
    if (preloadedVoice) utterance.voice = preloadedVoice;
    appState.lastSpokenText = clean;
    appState.lastSpokenAt = now;
    window.speechSynthesis.speak(utterance);
  } catch (e) {}
}

function getSpeakerSvgMarkup(muted) {
  if (muted) {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  }
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
}

function syncVoiceButtons() {
  const muted = appState.voiceMuted;
  const topBtn = getDirEl('voiceMuteTopBtn');
  const trackerBtn = getDirEl('voiceMuteBtn');

  if (topBtn) {
    topBtn.classList.toggle('muted', muted);
    topBtn.innerHTML = `${getSpeakerSvgMarkup(muted)}<span id="voiceMuteTopLabel">${muted ? 'Voice: Muted' : 'Voice: On'}</span>`;
  }
  if (trackerBtn) {
    trackerBtn.classList.toggle('muted', muted);
    trackerBtn.innerHTML = getSpeakerSvgMarkup(muted);
    trackerBtn.title = muted ? 'Unmute voice guidance' : 'Mute voice guidance';
  }
}

function toggleVoiceMute() {
  appState.voiceMuted = !appState.voiceMuted;
  appState.lastSpokenText = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  syncVoiceButtons();
  showToast(`Voice guidance ${appState.voiceMuted ? 'muted' : 'enabled'}`, 'info');
}

// ── Horizontal Architectural Blueprint Renderer (1600x920) ──
function createSvgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, String(v)));
  return el;
}

function renderBuildingArchitecture(group) {
  if (!group) return;
  group.innerHTML = '';

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const wallFill = isDark ? '#1e293b' : '#ffffff';
  const wallStroke = isDark ? '#475569' : '#64748b';
  const courtyardFill = isDark ? '#0f291e' : '#ecfdf5';
  const courtyardStroke = isDark ? '#065f46' : '#a7f3d0';
  const labelColor = isDark ? '#94a3b8' : '#64748b';
  const stairFill = isDark ? '#451a03' : '#fef3c7';
  const stairStroke = '#d97706';
  const floor = appState.currentFloor;

  // Main building shell (rotated 180 degrees: Entrance on Right, North Wing & Amphitheater on Left)
  if (floor === '2') {
    group.appendChild(createSvgEl('rect', { x: 66, y: 54, width: 1446, height: 812, rx: 10, fill: wallFill, stroke: wallStroke, 'stroke-width': 3 }));
    // Projecting Side Porch (EAST WING on reference sheet, now at top)
    group.appendChild(createSvgEl('rect', { x: 712, y: 12, width: 108, height: 42, rx: 4, fill: wallFill, stroke: wallStroke, 'stroke-width': 2.5 }));
    group.appendChild(createSvgEl('text', { x: 766, y: 37, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: labelColor })).textContent = 'EAST WING';
  } else {
    group.appendChild(createSvgEl('rect', { x: 592, y: 54, width: 920, height: 812, rx: 10, fill: wallFill, stroke: wallStroke, 'stroke-width': 3 }));
  }

  // Right Entrance Portico + Steps
  group.appendChild(createSvgEl('rect', { x: 1532, y: 382, width: 42, height: 156, rx: 4, fill: wallFill, stroke: wallStroke, 'stroke-width': 2.5 }));
  [1550, 1558, 1566].forEach(sx => {
    group.appendChild(createSvgEl('line', { x1: sx, y1: 394, x2: sx, y2: 526, stroke: wallStroke, 'stroke-width': 1 }));
  });
  group.appendChild(createSvgEl('text', { x: 1539, y: 460, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: wallStroke, transform: 'rotate(90 1539 460)' })).textContent = 'ENTRANCE';

  // Semicircular Rotunda Foyer (opening left) + Central Circular Lobby
  group.appendChild(createSvgEl('path', { d: 'M 1532 345 A 118 115 0 0 0 1532 575 Z', fill: isDark ? '#172554' : '#eff6ff', stroke: wallStroke, 'stroke-width': 2.5 }));
  group.appendChild(createSvgEl('path', { d: 'M 1532 386 A 78 74 0 0 0 1532 534', fill: 'none', stroke: wallStroke, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
  group.appendChild(createSvgEl('circle', { cx: 1260, cy: 460, r: 44, fill: isDark ? '#172554' : '#eff6ff', stroke: wallStroke, 'stroke-width': 2.5 }));
  group.appendChild(createSvgEl('text', { x: 1260, y: 464, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: labelColor })).textContent = 'ROTUNDA';

  // South Wing Connector Box
  group.appendChild(createSvgEl('rect', { x: 1044, y: 416, width: 52, height: 88, rx: 4, fill: isDark ? '#1e293b' : '#f8fafc', stroke: wallStroke, 'stroke-width': 1.5 }));
  group.appendChild(createSvgEl('text', { x: 1070, y: 460, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: labelColor, transform: 'rotate(-90 1070 460)' })).textContent = 'SOUTH WING';

  // Central Open Courtyard
  const cyW = floor === '2' ? 440 : 350;
  const cyX = 1600 - (604 + cyW);
  group.appendChild(createSvgEl('rect', { x: cyX, y: 162, width: cyW, height: 596, rx: 8, fill: courtyardFill, stroke: courtyardStroke, 'stroke-width': 2 }));
  group.appendChild(createSvgEl('text', { x: cyX + cyW / 2, y: 452, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: isDark ? '#34d399' : '#047857' })).textContent = 'CENTRAL COURTYARD';
  group.appendChild(createSvgEl('text', { x: cyX + cyW / 2, y: 472, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: labelColor })).textContent = '(OPEN COURTYARD)';

  // Second Floor Left Twin Courtyards + Open Amphitheater
  if (floor === '2') {
    group.appendChild(createSvgEl('rect', { x: 172, y: 162, width: 350, height: 280, rx: 6, fill: courtyardFill, stroke: courtyardStroke, 'stroke-width': 2 }));
    group.appendChild(createSvgEl('rect', { x: 172, y: 478, width: 350, height: 280, rx: 6, fill: courtyardFill, stroke: courtyardStroke, 'stroke-width': 2 }));
    group.appendChild(createSvgEl('text', { x: 347, y: 618, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: labelColor })).textContent = 'COURTYARD';

    // Open Amphitheater quarter-circle tiers (top-left corner of upper-left courtyard)
    [135, 112, 89, 66, 43].forEach(r => {
      group.appendChild(createSvgEl('path', {
        d: `M ${176 + r} 166 A ${r} ${r} 0 0 1 176 ${166 + r}`,
        fill: 'none',
        stroke: isDark ? '#475569' : '#94a3b8',
        'stroke-width': 2
      }));
    });
    group.appendChild(createSvgEl('text', { x: 265, y: 225, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: labelColor })).textContent = 'OPEN AMPHITHEATER';
    group.appendChild(createSvgEl('text', { x: 46, y: 460, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: labelColor, transform: 'rotate(-90 46 460)' })).textContent = 'NORTH WING';
  }

  // Staircases with architectural step lines (rotated 180 degrees)
  const stairs = [
    { x: 1334, y: 594, w: 62, h: 64, label: 'Stairs' },
    { x: 1334, y: 262, w: 62, h: 64, label: 'Stair-A' }
  ];
  if (floor === '2') {
    stairs.push(
      { x: 1196, y: 826, w: 58, h: 30, label: 'Stairs' },
      { x: 1276, y: 98, w: 62, h: 28, label: 'Stairs' }
    );
  }
  stairs.forEach(s => {
    group.appendChild(createSvgEl('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: 3, fill: stairFill, stroke: stairStroke, 'stroke-width': 1.5 }));
    for (let sx = s.x + 7; sx < s.x + s.w - 4; sx += 7) {
      group.appendChild(createSvgEl('line', { x1: sx, y1: s.y + 3, x2: sx, y2: s.y + s.h - 3, stroke: stairStroke, 'stroke-width': 0.9, opacity: 0.7 }));
    }
    group.appendChild(createSvgEl('text', { x: s.x + s.w / 2, y: s.y + s.h / 2 + 3, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#92400e' })).textContent = s.label;
  });
}

// ── Render Full Horizontal Floor SVG Map ──
function renderSvgMap() {
  const graph = getActiveGraph();
  const coords = getActiveCoords();
  const rooms = getActiveRooms();

  const archGroup = getDirEl('building-architecture');
  const corridorGroup = getDirEl('corridor-lines');
  const roomBlocksGroup = getDirEl('room-blocks');
  const doorwayGroup = getDirEl('doorway-markers');
  const roomLabelsGroup = getDirEl('room-labels');
  const junctionGroup = getDirEl('junction-dots');
  const focusGroup = getDirEl('room-focus-ring');

  if (!corridorGroup || !roomBlocksGroup || !roomLabelsGroup || !junctionGroup) return;

  renderBuildingArchitecture(archGroup);
  corridorGroup.innerHTML = '';
  roomBlocksGroup.innerHTML = '';
  if (doorwayGroup) doorwayGroup.innerHTML = '';
  roomLabelsGroup.innerHTML = '';
  junctionGroup.innerHTML = '';
  if (focusGroup) focusGroup.innerHTML = '';

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const corridorBg = isDark ? '#334155' : '#e2e8f0';
  const corridorCenter = isDark ? '#64748b' : '#94a3b8';

  // Draw corridor bands + dashed centerlines
  const drawn = new Set();
  Object.entries(graph.edges).forEach(([u, nbrs]) => {
    const c1 = coords[u];
    if (!c1) return;
    nbrs.forEach(v => {
      const key = u < v ? `${u}|${v}` : `${v}|${u}`;
      if (drawn.has(key)) return;
      drawn.add(key);
      const c2 = coords[v];
      if (!c2) return;

      corridorGroup.appendChild(createSvgEl('line', {
        x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y,
        stroke: corridorBg, 'stroke-width': 18, 'stroke-linecap': 'round'
      }));
      corridorGroup.appendChild(createSvgEl('line', {
        x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y,
        stroke: corridorCenter, 'stroke-width': 1.3, 'stroke-dasharray': '4 4'
      }));
    });
  });

  // Draw skeleton junction nodes and per-room doorway/entry anchors
  Object.entries(graph.nodes).forEach(([nodeId, node]) => {
    const c = coords[nodeId];
    if (!c) return;
    if (node.type === 'room_entry') {
      const anchor = createSvgEl('circle', {
        cx: c.x, cy: c.y, r: 2.8,
        fill: '#64748b', opacity: 0.75,
        'data-node': nodeId,
        style: 'cursor: pointer;'
      });
      anchor.addEventListener('click', (e) => {
        e.stopPropagation();
        if (node.room) handleMapSelection(node.room);
      });
      junctionGroup.appendChild(anchor);
      return;
    }

    const isEntry = node.type === 'entry';
    const isStair = node.type === 'stairwell';
    const dot = createSvgEl('circle', {
      cx: c.x, cy: c.y,
      r: isEntry ? 7 : isStair ? 5 : 4,
      fill: isEntry ? '#10b981' : isStair ? '#d97706' : '#475569',
      stroke: '#ffffff', 'stroke-width': 1.3,
      'data-node': nodeId,
      style: 'cursor: pointer;'
    });
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      handleMapSelection(nodeId);
    });
    dot.addEventListener('mouseenter', (e) => showMapTooltip(e, getNodeLabel(nodeId), `Corridor node (${nodeId}) — Click to select`));
    dot.addEventListener('mouseleave', hideMapTooltip);
    junctionGroup.appendChild(dot);
  });

  // Draw clickable room boxes, doorway stubs, and room labels
  const filterText = (appState.searchFilter || '').toLowerCase().trim();
  Object.entries(rooms).forEach(([roomNum, info]) => {
    if (!info.rect) return;
    const { x, y, w, h } = info.rect;
    const isStart = appState.startRoom && appState.startRoom.room_number === roomNum;
    const isDest = appState.destRoom && appState.destRoom.room_number === roomNum;
    const isFocused = appState.focusedRoom === roomNum;
    const matchesSearch = filterText && (
      roomNum.toLowerCase().includes(filterText) ||
      (info.name || '').toLowerCase().includes(filterText) ||
      (info.department || '').toLowerCase().includes(filterText)
    );

    let fill = info.verified
      ? (isDark ? '#1e3a8a' : '#dbeafe')
      : (isDark ? '#1e293b' : '#f1f5f9');
    let stroke = info.verified ? '#2563eb' : (isDark ? '#475569' : '#94a3b8');
    if (matchesSearch || isFocused) {
      fill = isDark ? '#78350f' : '#fef3c7';
      stroke = '#f59e0b';
    }

    const rectClass = [
      'dir-room-rect',
      isStart ? 'dir-room-selected-start' : '',
      isDest ? 'dir-room-selected-dest' : ''
    ].filter(Boolean).join(' ');

    const rect = createSvgEl('rect', {
      x, y, width: w, height: h, rx: 3,
      fill, stroke, 'stroke-width': (matchesSearch || isFocused) ? 2.4 : 1.4,
      class: rectClass,
      'data-room': roomNum
    });

    rect.addEventListener('click', (e) => {
      e.stopPropagation();
      handleMapSelection(roomNum);
    });
    rect.addEventListener('mouseenter', (e) => {
      const badge = info.verified ? 'Verified' : 'Floor Room';
      showMapTooltip(e, `Room ${roomNum} — ${info.name}`, `${info.department} • ${badge} • Click to set ${appState.mapClickMode === 'start' ? 'Start' : 'Destination'}`);
    });
    rect.addEventListener('mouseleave', hideMapTooltip);
    roomBlocksGroup.appendChild(rect);

    // Draw doorway connector stub from room wall to corridor entry anchor
    if (doorwayGroup && info.door && info.entry) {
      doorwayGroup.appendChild(createSvgEl('line', {
        x1: info.door.x, y1: info.door.y,
        x2: info.entry.x, y2: info.entry.y,
        stroke: isStart ? '#10b981' : isDest ? '#ef4444' : (isDark ? '#64748b' : '#94a3b8'),
        'stroke-width': 2.2,
        'stroke-linecap': 'round'
      }));
      doorwayGroup.appendChild(createSvgEl('circle', {
        cx: info.door.x, cy: info.door.y, r: 2.5,
        fill: isStart ? '#10b981' : isDest ? '#ef4444' : '#3b82f6'
      }));
    }

    const text = createSvgEl('text', {
      x: x + w / 2,
      y: y + h / 2 + 3.5,
      'text-anchor': 'middle',
      'font-size': Math.min(w, h) < 32 ? 9 : 11,
      'font-weight': info.verified ? 700 : 600,
      fill: isDark ? '#f8fafc' : '#0f172a',
      style: 'pointer-events: none;'
    });
    text.textContent = roomNum;
    roomLabelsGroup.appendChild(text);

    if (info.verified) {
      roomLabelsGroup.appendChild(createSvgEl('circle', {
        cx: x + w - 5, cy: y + 5, r: 2.5,
        fill: '#10b981', style: 'pointer-events: none;'
      }));
    }

    if (isFocused && focusGroup) {
      focusGroup.appendChild(createSvgEl('rect', {
        x: x - 4, y: y - 4, width: w + 8, height: h + 8, rx: 6,
        fill: 'none', stroke: '#f59e0b', class: 'dir-focus-ring',
        style: 'pointer-events: none;'
      }));
    }
  });

  positionMarkers();
  updateFloorMetadata();
  if (appState.pathData && appState.pathData.success) {
    renderPathOnSvg(appState.pathData);
  }
}

let dirTooltipHideTimer = null;

function showMapTooltip(event, title, text) {
  const tooltip = getDirEl('svgTooltip');
  if (!tooltip) return;
  if (dirTooltipHideTimer) {
    clearTimeout(dirTooltipHideTimer);
    dirTooltipHideTimer = null;
  }

  const titleEl = tooltip.querySelector('.tooltip-title');
  const textEl = tooltip.querySelector('.tooltip-text');
  if (titleEl && titleEl.textContent !== title) titleEl.textContent = title;
  if (textEl && textEl.textContent !== text) textEl.textContent = text;
  tooltip.style.display = 'block';
}

function hideMapTooltip() {
  const tooltip = getDirEl('svgTooltip');
  if (!tooltip) return;
  if (dirTooltipHideTimer) clearTimeout(dirTooltipHideTimer);
  dirTooltipHideTimer = setTimeout(() => {
    tooltip.style.display = 'none';
  }, 70);
}

function setMapClickMode(mode) {
  appState.mapClickMode = mode === 'dest' ? 'dest' : 'start';
  const startBtn = getDirEl('clickModeStartBtn');
  const destBtn = getDirEl('clickModeDestBtn');
  if (startBtn) startBtn.classList.toggle('active', appState.mapClickMode === 'start');
  if (destBtn) destBtn.classList.toggle('active', appState.mapClickMode === 'dest');
}

function focusRoomOnMap(roomNum) {
  const rooms = getActiveRooms();
  const info = rooms[roomNum];
  if (!info || !info.rect) return;
  appState.focusedRoom = roomNum;
  if (appState.zoom > 1) {
    const cx = info.rect.x + info.rect.w / 2;
    const cy = info.rect.y + info.rect.h / 2;
    appState.panX = (800 - cx) * 0.5;
    appState.panY = (460 - cy) * 0.5;
    applyMapTransform();
  }
  renderSvgMap();
}

function handleMapSelection(ident, explicitTarget = null) {
  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  const info = getRoomInfo(ident);
  if (!info) return;

  // Toggle deselect when clicking an already-selected Start or Destination on the map
  if (!explicitTarget) {
    if (startSel && startSel.value === ident) {
      startSel.value = '';
      updateStartLocation();
      setMapClickMode('start');
      showToast('Start location deselected', 'info');
      return;
    }
    if (destSel && destSel.value === ident) {
      destSel.value = '';
      updateDestination();
      setMapClickMode('dest');
      showToast('Destination deselected', 'info');
      return;
    }
  }

  const target = explicitTarget || appState.mapClickMode;
  if (info.room_number && getActiveRooms()[info.room_number]) {
    appState.focusedRoom = info.room_number;
  }

  if (target === 'start') {
    if (startSel) startSel.value = ident;
    updateStartLocation();
    showToast(`Start set to ${info.room_number && /^\d+$/.test(info.room_number) ? 'Room ' + info.room_number + ' (' + info.name + ')' : info.name}`, 'info');
    if (!explicitTarget && destSel && !destSel.value) {
      setMapClickMode('dest');
    }
  } else {
    if (destSel) destSel.value = ident;
    updateDestination();
    showToast(`Destination set to ${info.room_number && /^\d+$/.test(info.room_number) ? 'Room ' + info.room_number + ' (' + info.name + ')' : info.name}`, 'info');
  }

  if (startSel && startSel.value && destSel && destSel.value) {
    calculateRoute();
  } else {
    renderSvgMap();
  }
}

function positionMarkers() {
  const coords = getActiveCoords();
  const startMarker = getDirEl('start-marker');
  const destMarker = getDirEl('dest-marker');

  if (startMarker) {
    const c = appState.startRoom && appState.startRoom.door
      ? appState.startRoom.door
      : (appState.startNode ? coords[appState.startNode] : null);
    if (c) {
      startMarker.setAttribute('transform', `translate(${c.x}, ${c.y})`);
      startMarker.style.display = 'block';
    } else {
      startMarker.style.display = 'none';
    }
  }

  if (destMarker) {
    const c = appState.destRoom && appState.destRoom.door
      ? appState.destRoom.door
      : (appState.destNode ? coords[appState.destNode] : null);
    if (c) {
      destMarker.setAttribute('transform', `translate(${c.x}, ${c.y})`);
      destMarker.style.display = 'block';
    } else {
      destMarker.style.display = 'none';
    }
  }
}

function positionUserMarker(nodeId) {
  const coords = getActiveCoords();
  const userSvg = getDirEl('user-marker-svg');
  const c = nodeId ? coords[nodeId] : null;
  if (userSvg) {
    if (c) {
      userSvg.setAttribute('transform', `translate(${c.x}, ${c.y})`);
      userSvg.style.display = 'block';
    } else {
      userSvg.style.display = 'none';
    }
  }

  const labelEl = getDirEl('userMarkerLabel');
  if (labelEl && nodeId) {
    labelEl.textContent = `At ${getNodeLabel(nodeId)}`;
  }
}

// ── Path Highlight & Behind-User Path Erasing (with Doorway Snap) ──
function renderPathOnSvg(pathData) {
  const highlightGroup = getDirEl('path-highlight');
  if (!highlightGroup) return;
  highlightGroup.innerHTML = '';

  const path = (pathData && pathData.path) || [];
  if (path.length === 0) return;

  const coords = getActiveCoords();
  const remaining = path.slice(appState.pathProgress);
  const points = [];

  // Include Start doorway threshold when at step 0
  if (appState.pathProgress === 0 && appState.startRoom && appState.startRoom.door) {
    points.push(appState.startRoom.door);
  }
  remaining.forEach(n => {
    if (coords[n]) points.push(coords[n]);
  });
  // Include Destination doorway threshold at end of route
  if (appState.destRoom && appState.destRoom.door && remaining.length > 0) {
    points.push(appState.destRoom.door);
  }

  if (points.length >= 2) {
    const dStr = points.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
    highlightGroup.appendChild(createSvgEl('path', {
      d: dStr,
      stroke: 'rgba(37, 99, 235, 0.25)',
      'stroke-width': 11,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none'
    }));
    highlightGroup.appendChild(createSvgEl('path', {
      d: dStr,
      stroke: '#2563eb',
      'stroke-width': 5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '10 6',
      fill: 'none',
      filter: 'url(#dirGlow)'
    }));
  }

  remaining.forEach((nodeId, idx) => {
    const c = coords[nodeId];
    if (!c) return;
    highlightGroup.appendChild(createSvgEl('circle', {
      cx: c.x,
      cy: c.y,
      r: idx === 0 ? 5.5 : 3.8,
      fill: idx === remaining.length - 1 ? '#ef4444' : '#3b82f6',
      stroke: '#ffffff',
      'stroke-width': 1.5
    }));
  });
}

function updateUserPathHighlight() {
  if (!appState.pathData || !appState.pathData.path) return;
  renderPathOnSvg(appState.pathData);
}

// ── Live Search Suggestions Dropdown ──
function getMatchingSearchItems(query) {
  const q = (query || '').toLowerCase().trim();
  if (!q) return [];

  const rooms = getActiveRooms();
  const graph = getActiveGraph();
  const results = [];

  Object.entries(rooms).forEach(([roomNum, info]) => {
    const hay = `${roomNum} ${info.name} ${info.department}`.toLowerCase();
    if (!hay.includes(q)) return;
    let score = 0;
    if (roomNum.toLowerCase() === q) score = 100;
    else if (roomNum.toLowerCase().startsWith(q)) score = 80;
    else if ((info.name || '').toLowerCase().startsWith(q)) score = 60;
    else if (info.verified) score = 40;
    else score = 20;
    results.push({
      id: roomNum,
      title: info.name,
      department: info.department,
      verified: Boolean(info.verified),
      isRoom: true,
      score
    });
  });

  Object.entries(graph.nodes).forEach(([nodeId, node]) => {
    if (node.type !== 'entry' && node.type !== 'stairwell') return;
    const label = getNodeLabel(nodeId);
    if (`${nodeId} ${label}`.toLowerCase().includes(q)) {
      results.push({
        id: nodeId,
        title: label,
        department: node.type === 'stairwell' ? 'Staircase' : 'Entrance',
        verified: true,
        isRoom: false,
        score: 30
      });
    }
  });

  return results
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 10);
}

function hideDirSuggestions() {
  const box = getDirEl('dirSearchSuggestions');
  if (box) box.style.display = 'none';
  appState.activeSuggestionIdx = -1;
}

function renderDirSuggestions(query) {
  const box = getDirEl('dirSearchSuggestions');
  if (!box) return;
  const q = (query || '').trim();
  if (!q) {
    hideDirSuggestions();
    return;
  }

  const matches = getMatchingSearchItems(q);
  if (matches.length === 0) {
    box.innerHTML = `<div class="dir-suggestion-empty">No rooms or locations found for "${escapeHtml(q)}" on ${escapeHtml(getCurrentFloorLabel())}.</div>`;
    box.style.display = 'block';
    return;
  }

  box.innerHTML = '';
  matches.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'dir-suggestion-item' + (idx === appState.activeSuggestionIdx ? ' active' : '');
    row.setAttribute('role', 'option');
    row.setAttribute('data-id', item.id);

    row.innerHTML = `
      <div class="dir-suggestion-main">
        <span class="dir-suggestion-num ${item.verified ? '' : 'unverified'}">${escapeHtml(item.isRoom ? item.id : 'NODE')}</span>
        <div class="dir-suggestion-text">
          <span class="dir-suggestion-name">${escapeHtml(item.title)}</span>
          <span class="dir-suggestion-meta">${escapeHtml(item.department)}${item.verified ? ' • Verified' : ''}</span>
        </div>
      </div>
      <div class="dir-suggestion-actions">
        <button type="button" class="dir-sug-btn start">Start</button>
        <button type="button" class="dir-sug-btn dest">Dest</button>
      </div>
    `;

    row.querySelector('.dir-suggestion-main').addEventListener('click', () => {
      if (item.isRoom) focusRoomOnMap(item.id);
      handleMapSelection(item.id);
      hideDirSuggestions();
    });
    row.querySelector('.dir-sug-btn.start').addEventListener('click', (e) => {
      e.stopPropagation();
      if (item.isRoom) focusRoomOnMap(item.id);
      handleMapSelection(item.id, 'start');
      hideDirSuggestions();
    });
    row.querySelector('.dir-sug-btn.dest').addEventListener('click', (e) => {
      e.stopPropagation();
      if (item.isRoom) focusRoomOnMap(item.id);
      handleMapSelection(item.id, 'dest');
      hideDirSuggestions();
    });

    box.appendChild(row);
  });
  box.style.display = 'block';
}

// ── Dropdowns & Floor Metadata Population (Always Keeps All Floor Rooms Selectable) ──
function populateDirectionsDropdowns() {
  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  if (!startSel || !destSel) return;

  const rooms = getActiveRooms();
  const graph = getActiveGraph();
  const floorLabel = getCurrentFloorLabel();
  const prevStart = startSel.value;
  const prevDest = destSel.value;

  startSel.innerHTML = '<option value="">Select a starting room or location...</option>';
  destSel.innerHTML = '<option value="">Select a destination room...</option>';

  const sVerified = document.createElement('optgroup');
  sVerified.label = 'Verified Rooms';
  const sStairs = document.createElement('optgroup');
  sStairs.label = 'Entrances & Staircases';
  const sOther = document.createElement('optgroup');
  sOther.label = `Other ${floorLabel} Rooms`;

  const dVerified = document.createElement('optgroup');
  dVerified.label = 'Verified Rooms';
  const dOther = document.createElement('optgroup');
  dOther.label = `Other ${floorLabel} Rooms`;

  Object.keys(rooms).sort().forEach(roomNum => {
    const info = rooms[roomNum];
    const opt = document.createElement('option');
    opt.value = roomNum;
    opt.textContent = `${roomNum} — ${info.name} (${info.department})`;

    if (info.verified) {
      sVerified.appendChild(opt.cloneNode(true));
      dVerified.appendChild(opt);
    } else {
      sOther.appendChild(opt.cloneNode(true));
      dOther.appendChild(opt);
    }
  });

  Object.entries(graph.nodes).forEach(([nodeId, node]) => {
    if (node.type === 'entry' || node.type === 'stairwell') {
      const opt = document.createElement('option');
      opt.value = nodeId;
      opt.textContent = getNodeLabel(nodeId);
      sStairs.appendChild(opt);
    }
  });

  if (sVerified.children.length) startSel.appendChild(sVerified);
  if (sStairs.children.length) startSel.appendChild(sStairs);
  if (sOther.children.length) startSel.appendChild(sOther);
  if (dVerified.children.length) destSel.appendChild(dVerified);
  if (dOther.children.length) destSel.appendChild(dOther);

  if (prevStart && [...startSel.options].some(o => o.value === prevStart)) startSel.value = prevStart;
  if (prevDest && [...destSel.options].some(o => o.value === prevDest)) destSel.value = prevDest;

  updateFloorMetadata();
}

function updateFloorMetadata() {
  const rooms = getActiveRooms();
  const totalCount = Object.keys(rooms).length;
  const verifiedCount = Object.values(rooms).filter(r => r.verified).length;
  const floorLabel = getCurrentFloorLabel();

  const floorBadge = getDirEl('floorBadge');
  const routeFloorBadge = getDirEl('routeFloorBadge');
  const floorMetaLabel = getDirEl('floorMetaLabel');

  if (floorBadge) floorBadge.textContent = floorLabel;
  if (routeFloorBadge) routeFloorBadge.textContent = floorLabel;
  if (floorMetaLabel) floorMetaLabel.textContent = `${totalCount} Rooms • ${verifiedCount} Verified • Corridor Graph`;
}

function clearActiveNavigationVisuals() {
  stopAutoWalk();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  appState.isNavigating = false;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;
  appState.lastSpokenText = '';
  appState.pathData = null;
  appState.turnDirections = [];
  appState.stepNodeToTurnIdx = [];

  const routeCard = getDirEl('routeCard');
  const liveTrackerCard = getDirEl('liveTrackerCard');
  const highlightGroup = getDirEl('path-highlight');
  const userSvg = getDirEl('user-marker-svg');
  const startNavBtn = getDirEl('startNavBtn');
  const nextStepBtn = getDirEl('nextStepBtn');
  const autoWalkBtn = getDirEl('autoWalkBtn');
  const resetBtn = getDirEl('resetBtn');

  if (routeCard) routeCard.style.display = 'none';
  if (liveTrackerCard) liveTrackerCard.style.display = 'none';
  if (highlightGroup) highlightGroup.innerHTML = '';
  if (userSvg) userSvg.style.display = 'none';
  if (startNavBtn) { startNavBtn.disabled = true; startNavBtn.textContent = 'Start Navigation'; }
  if (nextStepBtn) nextStepBtn.disabled = true;
  if (autoWalkBtn) { autoWalkBtn.disabled = true; autoWalkBtn.textContent = 'Auto-Walk'; autoWalkBtn.classList.remove('paused'); }
  if (resetBtn) resetBtn.disabled = !(appState.startNode || appState.destNode);
}

function updateStartLocation() {
  const startSel = getDirEl('startLocationSelect');
  if (!startSel) return;
  const val = startSel.value.trim();
  if (!val) {
    appState.startRoom = null;
    appState.startNode = null;
    clearActiveNavigationVisuals();
    renderSvgMap();
    return;
  }
  const info = getRoomInfo(val);
  if (info) {
    appState.startRoom = info;
    appState.startNode = info.node;
    renderSvgMap();
  }
}

function updateDestination() {
  const destSel = getDirEl('destinationSelect');
  if (!destSel) return;
  const val = destSel.value.trim();
  if (!val) {
    appState.destRoom = null;
    appState.destNode = null;
    clearActiveNavigationVisuals();
    renderSvgMap();
    return;
  }
  const info = getRoomInfo(val);
  if (info) {
    appState.destRoom = info;
    appState.destNode = info.node;
    renderSvgMap();
  }
}

function swapLocations() {
  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  if (!startSel || !destSel) return;
  const sVal = startSel.value;
  const dVal = destSel.value;
  if (!sVal && !dVal) return;
  startSel.value = dVal;
  destSel.value = sVal;
  updateStartLocation();
  updateDestination();
  if (startSel.value && destSel.value) {
    calculateRoute();
  }
}

// ── Route Calculation & Navigation Controls ──
function calculateRoute() {
  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  if (!startSel || !destSel) return;

  let startVal = startSel.value.trim();
  const destVal = destSel.value.trim();

  if (!destVal) {
    showToast('Please select a destination room first', 'warning');
    return;
  }

  if (!startVal) {
    startVal = 'entrance_rotunda';
    startSel.value = startVal;
  }

  const startInfo = getRoomInfo(startVal);
  const destInfo = getRoomInfo(destVal);
  if (!startInfo || !destInfo) {
    showToast('Selected start or destination is invalid on this floor', 'error');
    return;
  }

  stopAutoWalk();
  appState.isNavigating = false;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;
  appState.startRoom = startInfo;
  appState.destRoom = destInfo;
  appState.startNode = startInfo.node;
  appState.destNode = destInfo.node;

  const pathData = dijkstraShortestPath(startInfo.node, destInfo.node);
  if (!pathData.success) {
    showToast(pathData.error || 'Could not find corridor route', 'error');
    return;
  }

  appState.pathData = pathData;
  appState.turnDirections = generateTurnByTurnDirections(pathData);

  const routeCard = getDirEl('routeCard');
  const liveTrackerCard = getDirEl('liveTrackerCard');
  const routeHeaderTitle = getDirEl('routeHeaderTitle');
  const routeDistance = getDirEl('routeDistance');
  const startNavBtn = getDirEl('startNavBtn');
  const resetBtn = getDirEl('resetBtn');
  const nextStepBtn = getDirEl('nextStepBtn');
  const autoWalkBtn = getDirEl('autoWalkBtn');

  if (routeCard) routeCard.style.display = 'block';
  if (liveTrackerCard) liveTrackerCard.style.display = 'block';
  if (routeHeaderTitle) {
    const sLabel = startInfo.room_number && /^\d+$/.test(startInfo.room_number) ? `Room ${startInfo.room_number}` : startInfo.name;
    const dLabel = destInfo.room_number && /^\d+$/.test(destInfo.room_number) ? `Room ${destInfo.room_number}` : destInfo.name;
    routeHeaderTitle.textContent = `Route from ${sLabel} to ${dLabel}`;
  }
  if (routeDistance) routeDistance.textContent = `${pathData.total_distance_m} m`;

  if (startNavBtn) {
    startNavBtn.disabled = false;
    startNavBtn.textContent = 'Start Navigation';
  }
  if (resetBtn) resetBtn.disabled = false;
  if (nextStepBtn) nextStepBtn.disabled = false;
  if (autoWalkBtn) {
    autoWalkBtn.disabled = false;
    autoWalkBtn.textContent = 'Auto-Walk';
    autoWalkBtn.classList.remove('paused');
  }

  renderTurnList();
  renderSvgMap();
  positionUserMarker(pathData.path[0]);
  updateTrackerDisplay();

  showToast(`Route calculated (${pathData.total_distance_m} m)`, 'success');
}

function getActiveTurnIndex() {
  if (!appState.stepNodeToTurnIdx || appState.stepNodeToTurnIdx.length === 0) return 0;
  return appState.stepNodeToTurnIdx[Math.min(appState.pathProgress, appState.stepNodeToTurnIdx.length - 1)] || 0;
}

function renderTurnList() {
  const turnList = getDirEl('turnList');
  if (!turnList) return;
  const activeTurnIdx = getActiveTurnIndex();
  turnList.innerHTML = appState.turnDirections.map((turn, idx) => {
    const isActive = idx === activeTurnIdx;
    const isDone = idx < activeTurnIdx;
    const cls = ['turn-item', isActive ? 'active-turn' : '', isDone ? 'done-turn' : ''].filter(Boolean).join(' ');
    const distTag = turn.distance_m > 0 ? `<span class="turn-distance">${turn.distance_m} m</span>` : '';
    return `<div class="${cls}">
      <span class="turn-number">${turn.icon || '•'}</span>
      <span class="turn-instruction">${escapeHtml(turn.instruction)}</span>
      ${distTag}
    </div>`;
  }).join('');
}

function getRemainingDistanceMeters() {
  if (!appState.pathData || !appState.pathData.path) return 0;
  const path = appState.pathData.path;
  if (path.length <= 1) return appState.pathProgress === 0 ? 2.0 : 0;
  let rem = 0;
  for (let i = appState.pathProgress; i < path.length - 1; i++) {
    rem += getEdgeDistanceMeters(path[i], path[i + 1]);
  }
  return Math.round(rem * 10) / 10;
}

function updateTrackerDisplay() {
  const turns = appState.turnDirections;
  const turnIdx = Math.min(getActiveTurnIndex(), Math.max(0, turns.length - 1));
  const currentTurn = turns[turnIdx] || { icon: '🧭', instruction: 'Ready to navigate' };
  const remDist = getRemainingDistanceMeters();

  const stepCounter = getDirEl('trackerStepCounter');
  const turnBadge = getDirEl('trackerTurnBadge');
  const nextInst = getDirEl('nextInstruction');
  const remEl = getDirEl('remainingDistance');
  const crumb = getDirEl('completedBreadcrumb');

  if (stepCounter) stepCounter.textContent = `Step ${Math.min(turnIdx + 1, turns.length)} of ${turns.length}`;
  if (turnBadge) turnBadge.textContent = currentTurn.icon || '🧭';
  if (nextInst) nextInst.textContent = currentTurn.instruction;
  if (remEl) remEl.textContent = `${remDist} m remaining`;
  if (crumb) {
    crumb.style.display = appState.pathProgress > 0 ? 'block' : 'none';
    crumb.innerHTML = appState.pathProgress >= (appState.pathData?.path.length || 1) - 1
      ? '<p>🎯 Destination reached! Full route completed.</p>'
      : `<p>Erased ${appState.pathProgress} completed corridor segment(s) behind marker.</p>`;
  }

  renderTurnList();
}

function speakCurrentTurnIfNew() {
  const turnIdx = getActiveTurnIndex();
  if (turnIdx === appState.lastSpokenStep) return;
  appState.lastSpokenStep = turnIdx;
  const turn = appState.turnDirections[turnIdx];
  if (turn) speakInstruction(turn.instruction);
}

function startNavigation() {
  if (!appState.pathData || !appState.pathData.success) {
    showToast('Calculate a route first', 'warning');
    return;
  }
  appState.isNavigating = true;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;
  positionUserMarker(appState.pathData.path[0]);
  updateUserPathHighlight();
  updateTrackerDisplay();

  const startNavBtn = getDirEl('startNavBtn');
  if (startNavBtn) {
    startNavBtn.disabled = true;
    startNavBtn.textContent = 'Navigating...';
  }

  speakCurrentTurnIfNew();
  startAutoWalk();
}

function navigateStep() {
  if (!appState.pathData || !appState.pathData.path) return;
  const path = appState.pathData.path;

  if (appState.pathProgress >= path.length - 1) {
    arriveAtDestination();
    return;
  }

  appState.pathProgress += 1;
  const currentNode = path[appState.pathProgress];
  positionUserMarker(currentNode);
  updateUserPathHighlight();
  updateTrackerDisplay();
  speakCurrentTurnIfNew();

  if (appState.pathProgress >= path.length - 1) {
    arriveAtDestination();
  }
}

function nextStep() {
  if (!appState.pathData || !appState.pathData.success) {
    showToast('Calculate a route first', 'warning');
    return;
  }
  stopAutoWalk();
  appState.isNavigating = true;
  navigateStep();
}

function startAutoWalk() {
  stopAutoWalk();
  if (!appState.pathData || !appState.pathData.path) return;

  const autoBtn = getDirEl('autoWalkBtn');
  if (autoBtn) {
    autoBtn.textContent = 'Pause Auto-Walk';
    autoBtn.classList.add('paused');
  }

  appState.autoWalkInterval = setInterval(() => {
    navigateStep();
  }, appState.autoWalkSpeed);
}

function stopAutoWalk() {
  if (appState.autoWalkInterval) {
    clearInterval(appState.autoWalkInterval);
    appState.autoWalkInterval = null;
  }
  const autoBtn = getDirEl('autoWalkBtn');
  if (autoBtn) {
    autoBtn.textContent = 'Auto-Walk';
    autoBtn.classList.remove('paused');
  }
}

function toggleAutoWalk() {
  if (!appState.pathData || !appState.pathData.success) {
    showToast('Calculate a route first', 'warning');
    return;
  }
  if (appState.autoWalkInterval) {
    stopAutoWalk();
    showToast('Auto-walk paused', 'info');
  } else {
    if (appState.pathProgress >= appState.pathData.path.length - 1) {
      appState.pathProgress = 0;
      appState.lastSpokenStep = -1;
      positionUserMarker(appState.pathData.path[0]);
      updateUserPathHighlight();
      updateTrackerDisplay();
    }
    appState.isNavigating = true;
    speakCurrentTurnIfNew();
    startAutoWalk();
    showToast('Auto-walk started', 'info');
  }
}

function arriveAtDestination() {
  stopAutoWalk();
  appState.isNavigating = false;
  const startNavBtn = getDirEl('startNavBtn');
  if (startNavBtn) {
    startNavBtn.disabled = false;
    startNavBtn.textContent = 'Replay Navigation';
  }
  showToast('You have arrived at your destination!', 'success');
}

function cancelNavigationTracker() {
  clearActiveNavigationVisuals();
  renderSvgMap();
  showToast('Navigation cancelled and tracker closed', 'info');
}

function resetTracker() {
  stopAutoWalk();
  appState.isNavigating = false;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;
  if (appState.pathData && appState.pathData.path && appState.pathData.path.length) {
    positionUserMarker(appState.pathData.path[0]);
    updateUserPathHighlight();
    updateTrackerDisplay();
    const startNavBtn = getDirEl('startNavBtn');
    if (startNavBtn) {
      startNavBtn.disabled = false;
      startNavBtn.textContent = 'Start Navigation';
    }
  }
  showToast('Tracker reset to start', 'info');
}

function resetRoute() {
  stopAutoWalk();
  appState.startRoom = null;
  appState.destRoom = null;
  appState.startNode = null;
  appState.destNode = null;
  appState.focusedRoom = null;
  appState.pathData = null;
  appState.turnDirections = [];
  appState.stepNodeToTurnIdx = [];
  appState.isNavigating = false;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;

  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  const routeCard = getDirEl('routeCard');
  const liveTrackerCard = getDirEl('liveTrackerCard');
  const highlightGroup = getDirEl('path-highlight');
  const userSvg = getDirEl('user-marker-svg');
  const startNavBtn = getDirEl('startNavBtn');
  const resetBtn = getDirEl('resetBtn');
  const nextStepBtn = getDirEl('nextStepBtn');
  const autoWalkBtn = getDirEl('autoWalkBtn');

  if (startSel) startSel.value = '';
  if (destSel) destSel.value = '';
  if (routeCard) routeCard.style.display = 'none';
  if (liveTrackerCard) liveTrackerCard.style.display = 'none';
  if (highlightGroup) highlightGroup.innerHTML = '';
  if (userSvg) userSvg.style.display = 'none';
  if (startNavBtn) { startNavBtn.disabled = true; startNavBtn.textContent = 'Start Navigation'; }
  if (resetBtn) resetBtn.disabled = true;
  if (nextStepBtn) nextStepBtn.disabled = true;
  if (autoWalkBtn) { autoWalkBtn.disabled = true; autoWalkBtn.textContent = 'Auto-Walk'; autoWalkBtn.classList.remove('paused'); }

  setMapClickMode('start');
  renderSvgMap();
  showToast('Route cleared', 'info');
}

// ── Zoom & Pan Controls (1600x920 center) ──
function applyMapTransform() {
  const vp = getDirEl('map-viewport');
  const label = getDirEl('zoomLevelLabel');
  if (vp) {
    const cx = 800;
    const cy = 460;
    vp.setAttribute('transform', `translate(${cx + appState.panX}, ${cy + appState.panY}) scale(${appState.zoom}) translate(${-cx}, ${-cy})`);
  }
  if (label) {
    label.textContent = `${Math.round(appState.zoom * 100)}%`;
  }
}

function adjustMapZoom(delta, reset = false) {
  if (reset) {
    appState.zoom = 1;
    appState.panX = 0;
    appState.panY = 0;
  } else {
    appState.zoom = Math.min(2.6, Math.max(0.75, Math.round((appState.zoom + delta) * 100) / 100));
  }
  applyMapTransform();
}

function setupMapZoomAndPan() {
  const svg = getDirEl('floor2Svg');
  const zoomInBtn = getDirEl('zoomInBtn');
  const zoomOutBtn = getDirEl('zoomOutBtn');
  const zoomResetBtn = getDirEl('zoomResetBtn');

  if (zoomInBtn) zoomInBtn.addEventListener('click', () => adjustMapZoom(0.2));
  if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => adjustMapZoom(-0.2));
  if (zoomResetBtn) zoomResetBtn.addEventListener('click', () => adjustMapZoom(0, true));

  if (!svg) return;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  svg.addEventListener('mousedown', (e) => {
    if (e.target.closest('.dir-room-rect') || e.target.closest('[data-node]')) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = 1600 / (rect.width || 1600);
    const scaleY = 920 / (rect.height || 920);
    appState.panX += (e.clientX - lastX) * scaleX;
    appState.panY += (e.clientY - lastY) * scaleY;
    lastX = e.clientX;
    lastY = e.clientY;
    applyMapTransform();
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
  });
}

function switchFloor(floor) {
  stopAutoWalk();
  appState.currentFloor = String(floor);
  appState.startRoom = null;
  appState.destRoom = null;
  appState.startNode = null;
  appState.destNode = null;
  appState.focusedRoom = null;
  appState.pathData = null;
  appState.turnDirections = [];
  appState.stepNodeToTurnIdx = [];
  appState.isNavigating = false;
  appState.pathProgress = 0;
  appState.lastSpokenStep = -1;

  const startSel = getDirEl('startLocationSelect');
  const destSel = getDirEl('destinationSelect');
  const routeCard = getDirEl('routeCard');
  const liveTrackerCard = getDirEl('liveTrackerCard');
  const highlightGroup = getDirEl('path-highlight');
  const userSvg = getDirEl('user-marker-svg');
  const startNavBtn = getDirEl('startNavBtn');
  const resetBtn = getDirEl('resetBtn');
  const nextStepBtn = getDirEl('nextStepBtn');
  const autoWalkBtn = getDirEl('autoWalkBtn');

  if (startSel) startSel.value = '';
  if (destSel) destSel.value = '';
  if (routeCard) routeCard.style.display = 'none';
  if (liveTrackerCard) liveTrackerCard.style.display = 'none';
  if (highlightGroup) highlightGroup.innerHTML = '';
  if (userSvg) userSvg.style.display = 'none';
  if (startNavBtn) { startNavBtn.disabled = true; startNavBtn.textContent = 'Start Navigation'; }
  if (resetBtn) resetBtn.disabled = true;
  if (nextStepBtn) nextStepBtn.disabled = true;
  if (autoWalkBtn) { autoWalkBtn.disabled = true; autoWalkBtn.textContent = 'Auto-Walk'; autoWalkBtn.classList.remove('paused'); }

  document.querySelectorAll('#directionsView .floor-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-floor') === appState.currentFloor);
  });

  adjustMapZoom(0, true);
  hideDirSuggestions();
  populateDirectionsDropdowns();
  renderSvgMap();
  showToast(`Switched to ${getCurrentFloorLabel()}`, 'info');
}

function initDirectionsModule() {
  if (initDirectionsModule._initialized) return;
  initDirectionsModule._initialized = true;

  loadVoices();
  syncVoiceButtons();
  populateDirectionsDropdowns();
  renderSvgMap();
  setupMapZoomAndPan();

  const calcBtn = getDirEl('calculateRouteBtn');
  const startNavBtn = getDirEl('startNavBtn');
  const resetBtn = getDirEl('resetBtn');
  const nextStepBtn = getDirEl('nextStepBtn');
  const autoWalkBtn = getDirEl('autoWalkBtn');
  const resetTrackerBtn = getDirEl('resetTrackerBtn');
  const swapBtn = getDirEl('swapLocationsBtn');
  const modeStartBtn = getDirEl('clickModeStartBtn');
  const modeDestBtn = getDirEl('clickModeDestBtn');
  const searchInput = getDirEl('roomQuickSearch');
  const clearSearchBtn = getDirEl('clearRoomSearchBtn');

  if (calcBtn) calcBtn.addEventListener('click', calculateRoute);
  if (startNavBtn) startNavBtn.addEventListener('click', startNavigation);
  if (resetBtn) resetBtn.addEventListener('click', resetRoute);
  if (nextStepBtn) nextStepBtn.addEventListener('click', nextStep);
  if (autoWalkBtn) autoWalkBtn.addEventListener('click', toggleAutoWalk);
  if (resetTrackerBtn) resetTrackerBtn.addEventListener('click', resetTracker);
  if (swapBtn) swapBtn.addEventListener('click', swapLocations);
  if (modeStartBtn) modeStartBtn.addEventListener('click', () => setMapClickMode('start'));
  if (modeDestBtn) modeDestBtn.addEventListener('click', () => setMapClickMode('dest'));

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      appState.searchFilter = searchInput.value || '';
      appState.activeSuggestionIdx = -1;
      if (clearSearchBtn) clearSearchBtn.style.display = appState.searchFilter ? 'inline-block' : 'none';
      renderDirSuggestions(appState.searchFilter);
      renderSvgMap();
    });

    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) {
        renderDirSuggestions(searchInput.value);
      }
    });

    searchInput.addEventListener('keydown', (e) => {
      const box = getDirEl('dirSearchSuggestions');
      if (!box || box.style.display === 'none') return;
      const items = box.querySelectorAll('.dir-suggestion-item');
      if (e.key === 'Escape') {
        hideDirSuggestions();
        return;
      }
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        appState.activeSuggestionIdx = (appState.activeSuggestionIdx + 1) % items.length;
        renderDirSuggestions(searchInput.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        appState.activeSuggestionIdx = (appState.activeSuggestionIdx - 1 + items.length) % items.length;
        renderDirSuggestions(searchInput.value);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const targetIdx = appState.activeSuggestionIdx >= 0 ? appState.activeSuggestionIdx : 0;
        const chosen = items[targetIdx];
        const id = chosen ? chosen.getAttribute('data-id') : null;
        if (id) {
          if (getActiveRooms()[id]) focusRoomOnMap(id);
          handleMapSelection(id);
          hideDirSuggestions();
        }
      }
    });
  }

  document.addEventListener('click', (e) => {
    const searchBox = e.target.closest ? e.target.closest('.dir-search-box') : null;
    if (!searchBox) hideDirSuggestions();
  });

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      appState.searchFilter = '';
      appState.focusedRoom = null;
      clearSearchBtn.style.display = 'none';
      hideDirSuggestions();
      renderSvgMap();
    });
  }

  if (typeof MutationObserver !== 'undefined') {
    const themeObserver = new MutationObserver(() => renderSvgMap());
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
}

// ── Toast Notification System ──
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.textContent = message;

  const colors = {
    success: { bg: '#10b981', icon: '✓' },
    error:   { bg: '#ef4444', icon: '✕' },
    warning: { bg: '#f59e0b', icon: '⚠' },
    info:    { bg: '#3b82f6', icon: 'ℹ' }
  };
  const style = colors[type] || colors.info;

  toast.style.cssText = [
    'position: fixed',
    'bottom: 24px',
    'left: 50%',
    'transform: translateX(-50%)',
    'background: ' + style.bg,
    'color: #ffffff',
    'padding: 12px 20px',
    'border-radius: 10px',
    'box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25)',
    'z-index: 10000',
    'font-size: 14px',
    'font-weight: 500',
    'display: flex',
    'align-items: center',
    'gap: 8px',
    'opacity: 0',
    'transition: opacity 0.3s ease, transform 0.3s ease',
    'max-width: 90%',
    'white-space: nowrap',
    'overflow: hidden',
    'text-overflow: ellipsis'
  ].join('; ');
  toast.textContent = style.icon + '  ' + message;

  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

const CAMPUS_LOCATIONS = [
  {
    name: "Principal's Office & Chamber",
    category: "admin",
    block: "Administrative Block (Main Building)",
    floor: "Ground Floor",
    room: "Room 101",
    directions: "Enter through Main Gate 1, walk straight along the main central avenue (~80m) to the Administrative Portico. Turn immediate right inside the main lobby."
  },
  {
    name: "Examination Section & VTU Evaluation Centre",
    category: "admin",
    block: "Administrative Block",
    floor: "Ground Floor",
    room: "Room 105",
    directions: "From the Administrative foyer, proceed to the end of the right corridor past the student fee counter."
  },
  {
    name: "Student Administrative & Accounts Section",
    category: "admin",
    block: "Administrative Block",
    floor: "Ground Floor",
    room: "Room 103 & 106",
    directions: "Right corridor of the main building. Handles admission documentation, Bonafide/Study certificates, and fee challans."
  },
  {
    name: "Student Welfare Officer (SWO) Office",
    category: "admin",
    block: "Administrative Block",
    floor: "Ground Floor",
    room: "Room 108",
    directions: "Left corridor of the Administrative Block ground floor."
  },
  {
    name: "Training & Placement Cell (TPC)",
    category: "admin",
    block: "Administrative Block",
    floor: "First Floor",
    room: "Room 201",
    directions: "Take the central stairs in the main building to the 1st floor; turn right towards the interview and seminar suites."
  },
  {
    name: "Main College Auditorium & Seminar Hall",
    category: "admin",
    block: "Administrative Block",
    floor: "Second Floor",
    room: "Room 301 (Auditorium)",
    directions: "Take the main building stairs to the 2nd floor. Central double doors lead into the 450-seat acoustic auditorium."
  },
  {
    name: "Computer Science & Engineering (CSE) Department",
    category: "academic1",
    block: "Academic Block 1 (East Wing)",
    floor: "First Floor",
    room: "Room 210 (HOD Chamber)",
    directions: "Take the covered eastern walkway from Admin Block to Academic Block 1. Go up 1 flight of stairs to the 1st floor; HOD cabin and faculty rooms are on the left."
  },
  {
    name: "Advanced Programming & Data Structures Lab",
    category: "academic1",
    block: "Academic Block 1",
    floor: "First Floor",
    room: "Room 214",
    directions: "Located adjacent to the CSE Department faculty wing on the 1st floor."
  },
  {
    name: "AI, Machine Learning & Cloud Computing Lab",
    category: "academic1",
    block: "Academic Block 1",
    floor: "Second Floor",
    room: "Room 312",
    directions: "Second floor of Academic Block 1, north wing."
  },
  {
    name: "Electronics & Communication Engineering (ECE)",
    category: "academic1",
    block: "Academic Block 1",
    floor: "Ground Floor",
    room: "Room 112 (HOD Chamber)",
    directions: "Ground floor of Academic Block 1, immediate right past the east entrance foyer."
  },
  {
    name: "Microcontroller & Embedded Systems Lab",
    category: "academic1",
    block: "Academic Block 1",
    floor: "Ground Floor",
    room: "Room 118",
    directions: "Ground floor of Academic Block 1, corridor opposite the ECE HOD chamber."
  },
  {
    name: "Civil Engineering Department & Labs",
    category: "academic2",
    block: "Academic Block 2 (West Wing)",
    floor: "Ground Floor",
    room: "Room C-101 (HOD) & C-104 (Survey Lab)",
    directions: "Take the central western walkway from Admin Block to Academic Block 2 ground floor."
  },
  {
    name: "Basic Sciences & Humanities (Physics/Chem/Maths)",
    category: "academic2",
    block: "Academic Block 2",
    floor: "First Floor",
    room: "Rooms C-201, C-205 (Physics Lab), C-208 (Chemistry Lab)",
    directions: "First floor of Academic Block 2. First-year labs and faculty cabins are situated along the central gallery."
  },
  {
    name: "Mechanical Engineering Department & CADD Lab",
    category: "academic2",
    block: "Academic Block 2",
    floor: "Second Floor",
    room: "Room M-301 (HOD) & M-305 (CAD/CAM Lab)",
    directions: "Second floor of Academic Block 2, accessible via the west stairwell."
  },
  {
    name: "Central Library & Book Bank Section",
    category: "library",
    block: "Library Building (Central Quadrangle)",
    floor: "Ground Floor",
    room: "Circulation Desk & Stacks",
    directions: "Located centrally between Academic Block 1 and Academic Block 2. Enter through the main glass doors facing the central lawn."
  },
  {
    name: "Digital Library & VTU e-Learning Terminals",
    category: "library",
    block: "Library Building",
    floor: "First Floor",
    room: "Digital Resource Center",
    directions: "First floor of the Library Building with 40 high-speed multimedia terminals accessing IEEE Xplore."
  },
  {
    name: "College Canteen / Cafeteria",
    category: "amenities",
    block: "Canteen Complex",
    floor: "Ground Floor",
    room: "Dining Hall",
    directions: "Located along the paved pathway connecting the Academic Blocks to the Mechanical Workshops."
  },
  {
    name: "Boys' Hostel",
    category: "amenities",
    block: "North-West Campus Sector",
    floor: "Multi-Storey Residential Blocks",
    room: "Warden Office at Entrance",
    directions: "Walk past Academic Block 2 towards the rear gate (approx. 200m). Features attached mess and volleyball ground."
  },
  {
    name: "Girls' Hostel",
    category: "amenities",
    block: "Eastern Campus Perimeter",
    floor: "Secure Residential Enclosure",
    room: "Security Checkpoint & Warden Desk",
    directions: "Located in a gated enclosure adjacent to staff quarters on the eastern boundary with 24/7 security."
  },
  {
    name: "Transit: From Hassan Central KSRTC Bus Stand",
    category: "transit",
    block: "B.M. Road Route (~4 km)",
    floor: "City Transit",
    room: "GEC Hassan Bus Stop",
    directions: "Board any town bus towards B.M. Road / Shantigrama or take an auto-rickshaw (~10-12 mins) to GEC College gate."
  },
  {
    name: "Transit: From Hassan Junction Railway Station",
    category: "transit",
    block: "Station Road to B.M. Road (~5 km)",
    floor: "City Transit",
    room: "GEC Hassan Stop",
    directions: "Auto-rickshaws available 24/7 directly from station exit (~12 mins) to campus gate."
  }
];
// ── Theme Management ──
let isDarkTheme = false;

function toggleTheme() {
  isDarkTheme = !isDarkTheme;
  applyTheme();
  localStorage.setItem('campusmate-dark-theme', isDarkTheme.toString());
}

function initTheme() {
  isDarkTheme = localStorage.getItem('campusmate-dark-theme') === 'true';
  applyTheme();
}

function applyTheme() {
  const html = document.documentElement;
  const toggleBtn = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');

  if (isDarkTheme) {
    html.setAttribute('data-theme', 'dark');
    if (toggleBtn) toggleBtn.classList.add('active');
    if (themeIcon) {
      themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 0112.79 21c-5.52 0-10-4.48-10-10 0-2.65 1.05-5.05 2.77-6.77A9 9 0 0112.79 21z"/>';
    }
  } else {
    html.removeAttribute('data-theme');
    if (toggleBtn) toggleBtn.classList.remove('active');
    if (themeIcon) {
      themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="2" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="6.76" y2="6.76"></line><line x1="17.24" y1="17.24" x2="19.07" y2="18.87"></line><line x1="4.93" y1="21.07" x2="6.76" y2="19.24"></line><line x1="17.24" y1="2.76" x2="19.07" y2="4.59"></line><line x1="2" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="22" y2="12"></line>';
    }
  }
}

// ── Responsive Sidebar & View Navigation ──
function toggleMobileSidebar() {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!sidebar || !backdrop) return;
  sidebar.classList.toggle('mobile-open');
  backdrop.classList.toggle('show');
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.remove('mobile-open');
  if (backdrop) backdrop.classList.remove('show');
}

function switchView(viewName) {
  if (viewName !== 'contact' && currentView !== 'contact') {
    lastNonContactView = currentView;
  } else if (viewName === 'contact' && currentView !== 'contact') {
    lastNonContactView = currentView;
  }
  currentView = viewName;

  document.querySelectorAll('.view-section').forEach(section => {
    section.classList.remove('active');
  });

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-view') === viewName);
  });

  const activeSection = document.getElementById(viewName + 'View');
  if (activeSection) {
    activeSection.classList.add('active');
  }

  const mainContent = document.getElementById('mainContent');
  if (mainContent) {
    mainContent.scrollTop = 0;
  }

  const statusText = document.getElementById('statusText');
  if (statusText) {
    const statusMap = {
      home: 'Verified Knowledge Base',
      chat: 'Student Chat & VTU Feed',
      directions: 'Campus Location Guide',
      calc: 'VTU Regulation Tools',
      admin: adminAuthenticated ? 'Documents (Admin Mode)' : 'Documents Library (Public)',
      contact: 'Official Contact Directory'
    };
    statusText.textContent = statusMap[viewName] || 'Verified Knowledge Base';
  }

  if (viewName === 'chat') {
    const badge = document.getElementById('circularUnreadBadge');
    if (badge) badge.style.display = 'none';
    const chatBox = document.getElementById('chatMessages');
    if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
  } else if (viewName === 'admin') {
    loadAdminStats();
    loadDocumentsList();
  }

  closeMobileSidebar();
}

function toggleContactView() {
  if (currentView === 'contact') {
    switchView(lastNonContactView || 'home');
  } else {
    lastNonContactView = currentView || 'home';
    switchView('contact');
  }
}

// ── Scroll-Based Section Navigation (With Boundary & Nested-Scroll Guardrails) ──
const SECTION_ORDER = ['home', 'chat', 'directions', 'calc', 'admin', 'contact'];
let isSwitchingLocked = false;
let touchStartY = 0;
let boundaryWheelAccum = 0;
let boundaryWheelTimer = null;

function getSectionElement(viewName) {
  return document.getElementById(viewName + 'View');
}

function isNestedScrollConsumer(target, deltaY) {
  if (!target || !target.closest) return false;
  if (target.closest('select, input, textarea')) return true;

  // Never jump views while interacting with a zoomed Directions map
  if (target.closest('#dirSvgStage') && typeof appState !== 'undefined' && appState.zoom > 1) {
    return true;
  }

  const scrollableSelectors = '#chatMessages, #turnList, #dirSearchSuggestions, .autocomplete-dropdown, .table-scroll-wrap, .vtu-pinned-list';
  const nested = target.closest(scrollableSelectors);
  if (!nested) return false;

  const canScroll = nested.scrollHeight > nested.clientHeight + 2;
  if (!canScroll) return false;

  if (deltaY > 0 && nested.scrollTop + nested.clientHeight < nested.scrollHeight - 3) return true;
  if (deltaY < 0 && nested.scrollTop > 3) return true;
  return false;
}

function setupSectionScrollHandlers() {
  const mainContent = document.getElementById('mainContent');
  if (!mainContent) return;

  mainContent.addEventListener('wheel', function(e) {
    if (isSwitchingLocked) return;
    if (isNestedScrollConsumer(e.target, e.deltaY)) return;

    const currentIndex = SECTION_ORDER.indexOf(currentView);
    if (currentIndex === -1) return;

    const scrollTop = mainContent.scrollTop;
    const scrollHeight = mainContent.scrollHeight;
    const clientHeight = mainContent.clientHeight;
    const atBottom = scrollTop + clientHeight >= scrollHeight - 6;
    const atTop = scrollTop <= 6;

    const goingDown = e.deltaY > 0 && atBottom && currentIndex < SECTION_ORDER.length - 1;
    const goingUp = e.deltaY < 0 && atTop && currentIndex > 0;
    if (!goingDown && !goingUp) {
      boundaryWheelAccum = 0;
      return;
    }

    // Require deliberate scroll gesture at boundary (prevents micro-inertia jitter)
    boundaryWheelAccum += Math.abs(e.deltaY);
    clearTimeout(boundaryWheelTimer);
    boundaryWheelTimer = setTimeout(() => { boundaryWheelAccum = 0; }, 220);

    if (Math.abs(e.deltaY) < 24 && boundaryWheelAccum < 48) return;
    boundaryWheelAccum = 0;

    e.preventDefault();
    isSwitchingLocked = true;

    if (goingDown) {
      const nextView = SECTION_ORDER[currentIndex + 1];
      switchView(nextView);
      mainContent.scrollTop = 0;
    } else {
      const prevView = SECTION_ORDER[currentIndex - 1];
      switchView(prevView);
      mainContent.scrollTop = mainContent.scrollHeight;
    }

    setTimeout(() => {
      isSwitchingLocked = false;
    }, 420);
  }, { passive: false });

  // Touch support for mobile devices
  mainContent.addEventListener('touchstart', function(e) {
    if (e.touches && e.touches.length > 0) {
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  mainContent.addEventListener('touchend', function(e) {
    if (isSwitchingLocked) return;
    if (!e.changedTouches || e.changedTouches.length === 0) return;

    const touchEndY = e.changedTouches[0].clientY;
    const deltaY = touchStartY - touchEndY;
    if (isNestedScrollConsumer(e.target, deltaY)) return;

    const currentIndex = SECTION_ORDER.indexOf(currentView);
    if (currentIndex === -1) return;

    const scrollTop = mainContent.scrollTop;
    const scrollHeight = mainContent.scrollHeight;
    const clientHeight = mainContent.clientHeight;
    const atBottom = scrollTop + clientHeight >= scrollHeight - 6;
    const atTop = scrollTop <= 6;

    if (deltaY > 55 && atBottom && currentIndex < SECTION_ORDER.length - 1) {
      isSwitchingLocked = true;
      const nextView = SECTION_ORDER[currentIndex + 1];
      switchView(nextView);
      mainContent.scrollTop = 0;
      setTimeout(() => { isSwitchingLocked = false; }, 420);
    } else if (deltaY < -55 && atTop && currentIndex > 0) {
      isSwitchingLocked = true;
      const prevView = SECTION_ORDER[currentIndex - 1];
      switchView(prevView);
      mainContent.scrollTop = mainContent.scrollHeight;
      setTimeout(() => { isSwitchingLocked = false; }, 420);
    }
  }, { passive: true });
}

// ── Initialization ──
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initAutocomplete();
  initSessionHistory();
  renderQuickChipsList('locations');
  renderLocations();
  initCampusMap();
  setupDropZone();

  await restoreAdminSession();
  await Promise.all([
    loadAdminStats(),
    loadDocumentsList(),
    refreshVtuCirculars(false)
  ]);

  setInterval(() => refreshVtuCirculars(false), 5 * 60 * 1000);

  // Periodically check for new VTU circulars every 5 minutes

  const hashView = window.location.hash ? window.location.hash.substring(1) : '';
  if (hashView && document.getElementById(hashView + 'View')) {
    switchView(hashView);
  } else {
    switchView('home');
  }

  setupSectionScrollHandlers();
});

// ── Global Cross-Section Search & Debounced Autocomplete ──
function debounce(fn, delay) {
  return function(...args) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function buildSearchCorpus() {
  const items = [];

  documentsCache.forEach(doc => {
    items.push({
      type: 'Document',
      tagClass: 'tag-document',
      title: doc.title || doc.name,
      subtitle: `${doc.name} • ${doc.type} (${doc.size_kb} KB)`,
      searchText: `${doc.title || ''} ${doc.name} ${doc.category || ''} ${doc.description || ''} ${doc.type}`.toLowerCase(),
      action: 'document',
      payload: doc
    });
  });

  CAMPUS_LOCATIONS.forEach(loc => {
    items.push({
      type: 'Location',
      tagClass: 'tag-location',
      title: loc.name,
      subtitle: `${loc.block} • ${loc.floor} (${loc.room})`,
      searchText: `${loc.name} ${loc.block} ${loc.floor} ${loc.room} ${loc.directions} ${loc.category}`.toLowerCase(),
      action: 'location',
      payload: loc
    });
  });

  vtuCircularsCache.forEach(circ => {
    items.push({
      type: 'Notification',
      tagClass: 'tag-notification',
      title: circ.title,
      subtitle: `${circ.date || 'VTU Circular'} • ${circ.category || 'Official Feed'}`,
      searchText: `${circ.title} ${circ.date || ''} ${circ.category || ''} ${circ.summary || ''} vtu circular notification`.toLowerCase(),
      action: 'notification',
      payload: circ
    });
  });

  CALCULATOR_TOOLS.forEach(tool => {
    items.push({
      type: 'Calculator',
      tagClass: 'tag-calculator',
      title: tool.title,
      subtitle: tool.subtitle,
      searchText: `${tool.title} ${tool.subtitle} ${tool.keywords}`.toLowerCase(),
      action: 'calculator',
      payload: tool
    });
  });

  const allTopics = new Set();
  Object.values(CATEGORY_CHIPS).forEach(list => list.forEach(q => allTopics.add(q)));
  allTopics.forEach(q => {
    items.push({
      type: 'Chat Topic',
      tagClass: 'tag-chat',
      title: q,
      subtitle: 'Ask CampusMate AI in Student Chat',
      searchText: q.toLowerCase(),
      action: 'chat',
      payload: q
    });
  });

  return items;
}

function searchPortalItems(query, isChatInput = false) {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const corpus = buildSearchCorpus();

  const matches = [];
  for (const item of corpus) {
    if (isChatInput && item.action !== 'chat' && item.action !== 'notification' && item.action !== 'document') {
      continue;
    }
    const titleLower = item.title.toLowerCase();
    const matchesAllTokens = tokens.every(tok => item.searchText.includes(tok));
    if (!matchesAllTokens) continue;

    let score = 0;
    if (titleLower.startsWith(q)) score += 100;
    else if (titleLower.includes(q)) score += 60;
    else score += 25;

    if (item.action === 'notification') score += 5;
    if (item.action === 'document') score += 4;
    matches.push({ item, score });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 10).map(m => m.item);
}

function highlightMatch(text, query) {
  const safeText = escapeHtml(text || '');
  const q = query.trim();
  if (!q) return safeText;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return safeText.replace(regex, '<mark>$1</mark>');
}

let currentDropdownItems = [];

function initAutocomplete() {
  const homeInput = document.getElementById('userInput');
  const chatInput = document.getElementById('chatInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  const debouncedSearch = debounce((val, inputEl) => {
    showAutocomplete(val, inputEl);
  }, 200);

  if (homeInput) {
    homeInput.addEventListener('input', function() {
      if (clearSearchBtn) {
        clearSearchBtn.style.display = this.value.length > 0 ? 'flex' : 'none';
      }
      debouncedSearch(this.value, this);
    });
  }

  if (chatInput) {
    chatInput.addEventListener('input', function() {
      debouncedSearch(this.value, this);
    });
  }

  [homeInput, chatInput].forEach(input => {
    if (!input) return;
    input.addEventListener('keydown', function(e) {
      const dropdown = getDropdownForInput(input);
      const isOpen = dropdown && dropdown.style.display === 'block';

      if (e.key === 'ArrowDown' && isOpen) {
        e.preventDefault();
        navigateAutocomplete(1, dropdown);
      } else if (e.key === 'ArrowUp' && isOpen) {
        e.preventDefault();
        navigateAutocomplete(-1, dropdown);
      } else if (e.key === 'Escape') {
        hideAutocomplete();
      } else if (e.key === 'Enter') {
        if (isOpen && activeAutocompleteIndex >= 0 && currentDropdownItems[activeAutocompleteIndex]) {
          e.preventDefault();
          selectAutocompleteItem(currentDropdownItems[activeAutocompleteIndex]);
        } else if (input === homeInput) {
          e.preventDefault();
          handleSendMessageHome();
        }
      }
    });
  });

  document.addEventListener('click', function(e) {
    if (!e.target.closest('.search-container') && !e.target.closest('.chat-input-container')) {
      hideAutocomplete();
    }
  });
}

function getDropdownForInput(inputEl) {
  if (inputEl && inputEl.id === 'chatInput') {
    return document.getElementById('chatAutocompleteDropdown');
  }
  return document.getElementById('autocompleteDropdown');
}

function showAutocomplete(query, targetInput) {
  const dropdown = getDropdownForInput(targetInput);
  if (!dropdown) return;

  dropdown.innerHTML = '';
  activeAutocompleteIndex = -1;
  currentDropdownItems = [];

  const trimmed = (query || '').trim();
  if (!trimmed) {
    dropdown.style.display = 'none';
    return;
  }

  const isChat = targetInput && targetInput.id === 'chatInput';
  const results = searchPortalItems(trimmed, isChat);
  currentDropdownItems = results;

  if (results.length === 0) {
    dropdown.innerHTML = `
      <div class="autocomplete-empty">
        No matching documents, locations, or circulars found for "<strong>${escapeHtml(trimmed)}</strong>".
        Press <strong>Enter</strong> to ask CampusMate AI.
      </div>
    `;
    dropdown.style.display = 'block';
    return;
  }

  results.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'autocomplete-item';
    row.setAttribute('role', 'option');
    row.dataset.index = String(idx);

    row.innerHTML = `
      <div class="autocomplete-item-main">
        <div class="autocomplete-item-title">${highlightMatch(item.title, trimmed)}</div>
        <div class="autocomplete-item-sub">${highlightMatch(item.subtitle, trimmed)}</div>
      </div>
      <span class="autocomplete-tag ${item.tagClass}">[${escapeHtml(item.type)}]</span>
    `;

    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      selectAutocompleteItem(item);
    });
    dropdown.appendChild(row);
  });

  dropdown.style.display = 'block';
}

function navigateAutocomplete(direction, dropdown) {
  const items = dropdown.querySelectorAll('.autocomplete-item');
  if (items.length === 0) return;

  if (activeAutocompleteIndex >= 0 && items[activeAutocompleteIndex]) {
    items[activeAutocompleteIndex].classList.remove('active');
  }

  activeAutocompleteIndex += direction;
  if (activeAutocompleteIndex >= items.length) activeAutocompleteIndex = 0;
  if (activeAutocompleteIndex < 0) activeAutocompleteIndex = items.length - 1;

  items[activeAutocompleteIndex].classList.add('active');
  items[activeAutocompleteIndex].scrollIntoView({ block: 'nearest' });
}

function selectAutocompleteItem(item) {
  hideAutocomplete();
  if (!item) return;

  if (item.action === 'document') {
    switchView('admin');
    const docSearch = document.getElementById('docSearchInput');
    if (docSearch) {
      docSearch.value = item.payload.name;
      filterDocumentsTable();
    }
    openPreviewModal(item.payload.name);
  } else if (item.action === 'location') {
    switchView('directions');
    activeLocationCategory = 'all';
    document.querySelectorAll('.l-pill').forEach(btn => {
      btn.classList.toggle('active', btn.textContent.trim() === 'All');
    });
    const locInput = document.getElementById('locationSearchInput');
    if (locInput) {
      locInput.value = item.payload.name;
      filterLocations();
    }
  } else if (item.action === 'calculator') {
    switchView('calc');
    const focusEl = document.getElementById(item.payload.focusId);
    if (focusEl) setTimeout(() => focusEl.focus(), 80);
  } else if (item.action === 'notification') {
    switchView('chat');
    appendVtuCircularMessage(item.payload, true);
  } else if (item.action === 'chat') {
    const q = typeof item.payload === 'string' ? item.payload : item.title;
    if (currentView === 'home') {
      window.location.href = `/search-chat?q=${encodeURIComponent(q)}`;
    } else {
      sendQueryToChat(q);
    }
  }
}

function hideAutocomplete() {
  const homeDrop = document.getElementById('autocompleteDropdown');
  const chatDrop = document.getElementById('chatAutocompleteDropdown');
  if (homeDrop) homeDrop.style.display = 'none';
  if (chatDrop) chatDrop.style.display = 'none';
  activeAutocompleteIndex = -1;
}

function clearHomeSearch() {
  const homeInput = document.getElementById('userInput');
  const clearBtn = document.getElementById('clearSearchBtn');
  if (homeInput) {
    homeInput.value = '';
    homeInput.focus();
  }
  if (clearBtn) clearBtn.style.display = 'none';
  hideAutocomplete();
}

const TOPIC_INFO_PANELS = {
  locations: {
    heading: 'Location & Indoor Directions — GEC Hassan (4GH)',
    cards: [
      {
        badge: 'Ground & 1st Floor',
        title: 'Admin, Exam & Placement Offices',
        points: [
          'Principal Chamber (101), Accounts/Student Section (103), Exam Section (105), SWO (108) on Ground Floor.',
          'Training & Placement Cell (201) and Digital Library (220) on First Floor.'
        ],
        actionLabel: 'Open Campus Map',
        action: () => switchView('directions')
      },
      {
        badge: 'Second Floor',
        title: 'CSE, AIML & Physics Wings',
        points: [
          'CSE HOD (316), CSE Office (314), CSE Library (311), CSE & AIML Staff (310, 312, 313, 317).',
          'AIML HOD (344), NSS Co-ordinator (345), Physics HOD (342), Staff (340), Labs (348, 350).'
        ],
        actionLabel: 'Navigate 2nd Floor',
        action: () => { switchView('directions'); switchFloor('2'); }
      }
    ]
  },
  'first-year': {
    heading: '1st Year B.E. & Induction Highlights',
    cards: [
      {
        badge: 'Induction (SIP)',
        title: 'Mandatory Student Induction',
        points: [
          '2–3 week AICTE/VTU orientation covering campus labs, mentorship, UHV, sports, and local visits.',
          'Groups split into Physics Cycle and Chemistry Cycle and swap in 2nd semester.'
        ],
        actionLabel: 'Ask Induction Guide',
        action: () => sendQueryToChat('What happens during the mandatory 1st year Student Induction Program?')
      },
      {
        badge: 'Exam Rules',
        title: 'Calculators & Branch Change',
        points: [
          'Only non-programmable scientific calculators (e.g. Casio fx-991ES Plus, fx-82MS) are allowed.',
          'Branch change after 1st year follows VTU merit and seat vacancy norms.'
        ],
        actionLabel: 'Ask 1st Year Rules',
        action: () => sendQueryToChat('How does branch change work after 1st year at GEC Hassan?')
      }
    ]
  },
  academics: {
    heading: 'Attendance & VTU Passing Rules',
    cards: [
      {
        badge: 'Attendance',
        title: '85% Mandatory / 75% Condonation',
        points: [
          'Students must maintain 85% attendance per subject; 75%–84% requires valid medical/condonation approval.',
          'Below 75% leads to NSAR detention from SEE examinations.'
        ],
        actionLabel: 'Open VTU Calculator',
        action: () => switchView('calc')
      },
      {
        badge: 'CIE & SEE',
        title: 'VTU Evaluation & Progression',
        points: [
          'Minimum 20/50 in CIE, 18/50 in SEE, and 40/100 aggregate required to pass each theory course.',
          'Use the VTU Calculator to compute required SEE marks or CGPA percentage.'
        ],
        actionLabel: 'Check Passing Marks',
        action: () => switchView('calc')
      }
    ]
  },
  scholarships: {
    heading: 'SSP Scholarships, SNQ Quota & College Fees',
    cards: [
      {
        badge: 'SSP Karnataka',
        title: 'Post-Matric Scholarship Portal',
        points: [
          'Available for SC, ST, Minorities, and OBC (Cat-1, 2A, 2B, 3A, 3B) Karnataka domicile students.',
          'Keep Aadhaar, Caste/Income certificate, Fee Receipt, and NPCI-seeded bank passbook ready.'
        ],
        actionLabel: 'Ask SSP Documents',
        action: () => sendQueryToChat('What documents are required for SSP Karnataka scholarship?')
      },
      {
        badge: 'Fees & SNQ',
        title: 'Subsidized Govt. & SNQ Fees',
        points: [
          'General/OBC KCET tuition & college fee is govt.-subsidized (~₹38,000–₹43,000/yr).',
          'SNQ quota students receive full tuition fee waiver (paying nominal ~₹4,000–₹6,000/yr).'
        ],
        actionLabel: 'Ask Fee & NSP Info',
        action: () => sendQueryToChat('What are the benefits under SNQ quota and NSP scholarships?')
      }
    ]
  },
  transport: {
    heading: 'Bus Pass, College Buses & Hostels',
    cards: [
      {
        badge: 'KSRTC Bus Pass',
        title: 'Seva Sindhu Concessional Pass',
        points: [
          'Apply online on Seva Sindhu with USN, GEC Hassan selection, and current fee receipt.',
          'Student Section (Room 103) verifies within 2–3 working days for KSRTC smart card collection.'
        ],
        actionLabel: 'Ask Bus Timings',
        action: () => sendQueryToChat('What are the college bus timings and routes in Hassan?')
      },
      {
        badge: 'Hostels',
        title: 'Boys & Girls Hostel Facilities',
        points: [
          'Separate Boys Hostel (NW sector) and secure Girls Hostel (eastern campus) with mess facility.',
          'Annual hostel rent/maintenance ~₹18,000–₹22,000 plus monthly dividing mess bill.'
        ],
        actionLabel: 'Ask Hostel Details',
        action: () => sendQueryToChat('What are the hostel room rent, mess fees, and facilities?')
      }
    ]
  }
};

function renderQuickChipsList(category) {
  const container = document.getElementById('homeQuickChips');
  if (!container) return;
  const list = CATEGORY_CHIPS[category] || CATEGORY_CHIPS.locations;
  container.innerHTML = '';
  list.forEach(question => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = question;
    chip.onclick = () => {
      window.location.href = `/search-chat?q=${encodeURIComponent(question)}`;
    };
    container.appendChild(chip);
  });
}

function renderTopicInfoPanel(category) {
  const panel = document.getElementById('homeTopicInfoPanel');
  const defaultCards = document.getElementById('homeDefaultFeatureCards');
  if (!panel || !defaultCards) return;

  if (!category || !TOPIC_INFO_PANELS[category]) {
    panel.style.display = 'none';
    panel.innerHTML = '';
    defaultCards.style.display = '';
    return;
  }

  const data = TOPIC_INFO_PANELS[category];
  defaultCards.style.display = 'none';
  panel.style.display = 'block';
  panel.innerHTML = `
    <div class="home-topic-panel-header">
      <h3 class="home-topic-panel-title">${escapeHtml(data.heading)}</h3>
      <button type="button" class="home-topic-deselect-btn" onclick="filterChips('${escapeAttribute(category)}')">✕ Deselect</button>
    </div>
    <div class="home-topic-grid"></div>
  `;
  const grid = panel.querySelector('.home-topic-grid');
  data.cards.forEach(cardData => {
    const card = document.createElement('div');
    card.className = 'home-topic-card';
    const pointsHtml = cardData.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('');
    card.innerHTML = `
      <span class="home-topic-badge">${escapeHtml(cardData.badge)}</span>
      <h4>${escapeHtml(cardData.title)}</h4>
      <ul class="home-topic-points">${pointsHtml}</ul>
      <button type="button" class="home-topic-action">${escapeHtml(cardData.actionLabel)}</button>
    `;
    card.querySelector('.home-topic-action').onclick = cardData.action;
    grid.appendChild(card);
  });
}

function filterChips(category) {
  // Toggle deselect if clicking the currently active pill
  if (activeCategory === category) {
    activeCategory = null;
    document.querySelectorAll('.topic-pill').forEach(btn => btn.classList.remove('active'));
    renderQuickChipsList('locations');
    renderTopicInfoPanel(null);
    return;
  }

  activeCategory = category;
  document.querySelectorAll('.topic-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-topic') === category);
  });

  renderQuickChipsList(category);
  renderTopicInfoPanel(category);
}

// ── Student Chat & VTU Circulars Integration ──
async function refreshVtuCirculars(force = false) {
  const badge = document.getElementById('circularsStatusBadge');
  const refreshBtn = document.getElementById('refreshCircularsBtn');
  const metaEl = document.getElementById('vtuPinnedMeta');

  if (refreshBtn) refreshBtn.disabled = true;
  if (badge) badge.textContent = 'VTU Feed: Syncing...';

  try {
    const res = await fetch(`/api/vtu-circulars?force=${force ? 'true' : 'false'}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.source_url) {
      VTU_NOTIFICATIONS_URL = data.source_url;
    }
    const portalLink = document.getElementById('vtuPortalLink');
    if (portalLink) {
      portalLink.href = VTU_NOTIFICATIONS_URL;
    }

    vtuCircularsCache = Array.isArray(data.circulars) ? data.circulars : [];
    renderPinnedCirculars(vtuCircularsCache, data);
    processNewCircularsInChat(vtuCircularsCache, force);

    const statusLabel = data.status === 'live'
      ? 'Live from VTU Circle'
      : data.status === 'cached'
        ? 'Synced (Cached)'
        : 'VTU Circle Portal';

    if (badge) badge.textContent = `VTU Feed: ${statusLabel}`;
    if (metaEl) {
      const timeStr = data.fetched_at ? new Date(data.fetched_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      metaEl.textContent = `${vtuCircularsCache.length} notifications • Updated ${timeStr}`;
    }
  } catch (err) {
    console.error('VTU circulars fetch error:', err);
    if (badge) badge.textContent = 'VTU Feed: VTU Circle Portal';
    if (metaEl) metaEl.textContent = 'Open VTU Circle directly';
    const listEl = document.getElementById('vtuPinnedList');
    if (listEl) {
      listEl.innerHTML = `
        <div class="vtu-pinned-item">
          <div class="vtu-pinned-item-info">
            <div class="vtu-pinned-item-title">VTU Circle — Official VTU Notifications Portal</div>
            <div class="vtu-pinned-item-date">Open directly on vtucircle.com</div>
          </div>
          <a class="vtu-open-link" href="${escapeAttribute(VTU_NOTIFICATIONS_URL)}" target="_blank" rel="noopener noreferrer">Open Official VTU Notifications ↗</a>
        </div>
      `;
    }
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

function renderPinnedCirculars(circulars, meta) {
  const listEl = document.getElementById('vtuPinnedList');
  if (!listEl) return;

  if (!circulars || circulars.length === 0) {
    listEl.innerHTML = '<div class="vtu-circular-loading">No circulars available right now.</div>';
    return;
  }

  listEl.innerHTML = circulars.slice(0, 5).map(circ => {
    const link = circ.pdf_url || circ.url || VTU_NOTIFICATIONS_URL;
    return `
      <div class="vtu-pinned-item">
        <div class="vtu-pinned-item-info">
          <div class="vtu-pinned-item-title">${escapeHtml(circ.title)}</div>
          <div class="vtu-pinned-item-date">${escapeHtml(circ.date || 'Recent')} • ${escapeHtml(circ.category || 'VTU Circular')}</div>
        </div>
        <a class="vtu-open-link" href="${escapeAttribute(link)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
      </div>
    `;
  }).join('');

  if (meta && meta.error) {
    const note = document.createElement('div');
    note.className = 'vtu-pinned-item-date';
    note.textContent = meta.error;
    listEl.appendChild(note);
  }
}

function togglePinnedCirculars() {
  vtuPinnedCollapsed = !vtuPinnedCollapsed;
  const listEl = document.getElementById('vtuPinnedList');
  const btn = document.getElementById('vtuCollapseBtn');
  if (listEl) listEl.classList.toggle('collapsed', vtuPinnedCollapsed);
  if (btn) btn.textContent = vtuPinnedCollapsed ? 'Show' : 'Hide';
}

function processNewCircularsInChat(circulars, isManualRefresh) {
  if (!circulars || circulars.length === 0) return;

  let seenIds = [];
  try {
    seenIds = JSON.parse(localStorage.getItem(SEEN_CIRCULARS_KEY) || '[]');
  } catch {
    seenIds = [];
  }
  const seenSet = new Set(seenIds);
  const newOnes = circulars.filter(c => !seenSet.has(c.id));

  // Post up to 2 unseen circulars chronologically into the chat feed (or latest on manual refresh if none posted yet)
  const toPost = newOnes.length > 0
    ? newOnes.slice(0, 2)
    : (isManualRefresh && !postedCircularIdsInSession.has(circulars[0].id) ? [circulars[0]] : []);

  if (toPost.length > 0) {
    toPost.forEach(c => appendVtuCircularMessage(c, true));
    if (currentView !== 'chat') {
      const badge = document.getElementById('circularUnreadBadge');
      if (badge) {
        badge.textContent = String(toPost.length);
        badge.style.display = 'inline-block';
      }
    }
  }

  circulars.forEach(c => seenSet.add(c.id));
  localStorage.setItem(SEEN_CIRCULARS_KEY, JSON.stringify(Array.from(seenSet).slice(-50)));
}

function appendVtuCircularMessage(circular, forceScroll = true) {
  const container = document.getElementById('chatMessages');
  if (!container || !circular) return;
  if (postedCircularIdsInSession.has(circular.id) && !forceScroll) return;
  postedCircularIdsInSession.add(circular.id);

  const link = circular.pdf_url || circular.url || VTU_NOTIFICATIONS_URL;
  const msgDiv = document.createElement('div');
  msgDiv.className = 'message vtu-circular-msg';
  msgDiv.innerHTML = `
    <div class="avatar vtu-avatar">VTU</div>
    <div class="message-content">
      <div class="message-header">
        <strong>📢 Official VTU Circular Notification</strong>
        <span class="time-label">${escapeHtml(circular.date || 'Recent')}</span>
      </div>
      <div class="message-body">
        <p><strong>${escapeHtml(circular.title)}</strong></p>
        ${circular.summary ? `<p>${escapeHtml(circular.summary)}</p>` : ''}
        <p style="margin-top: 8px;">
          <a class="vtu-open-link" href="${escapeAttribute(link)}" target="_blank" rel="noopener noreferrer">Open Official VTU Circular / PDF ↗</a>
        </p>
      </div>
    </div>
  `;
  container.appendChild(msgDiv);
  if (forceScroll) {
    container.scrollTop = container.scrollHeight;
  }
}

// ── Chat Messaging ──
function handleSendMessageHome() {
  const input = document.getElementById('userInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  hideAutocomplete();
  window.location.href = `/search-chat?q=${encodeURIComponent(text)}`;
}

function sendQueryToChat(queryText) {
  switchView('chat');
  setTimeout(() => {
    const chatInputEl = document.getElementById('chatInput');
    if (chatInputEl) chatInputEl.value = '';
    submitChatQuery(queryText);
  }, 50);
}

async function handleSendMessage(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('chatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  hideAutocomplete();
  input.value = '';
  await submitChatQuery(text);
}

async function submitChatQuery(text) {
  appendUserMessage(text);
  const loadingId = appendLoadingMessage();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: text, top_k: 4 })
    });

    const data = await response.json();
    removeMessage(loadingId);

    if (data && data.answer) {
      appendBotMessage(data.answer, data.sources, data.confidence, data.grounded);
    } else {
      appendBotMessage("An error occurred: Invalid response from backend.", [], 0, false);
    }

    if (data && data.confidence > 0) {
      sessionHistory.push({
        question: text,
        answer: data.answer,
        confidence: data.confidence,
        timestamp: new Date().toISOString()
      });
      if (sessionHistory.length > 10) {
        sessionHistory = sessionHistory.slice(-10);
      }
      saveSessionHistory();
    }
  } catch (error) {
    removeMessage(loadingId);
    appendBotMessage("An error occurred while connecting to the CampusMate RAG backend. Please try again.", [], 0, false);
    console.error(error);
  }
}

function appendUserMessage(text) {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  const msgDiv = document.createElement('div');
  msgDiv.className = 'message user-message';
  msgDiv.innerHTML = `
    <div class="avatar user-avatar">YOU</div>
    <div class="message-content">
      <div class="message-header">
        <strong>Student</strong>
        <span class="time-label">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div class="message-body">
        <p>${escapeHtml(text)}</p>
      </div>
    </div>
  `;
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
}

function appendLoadingMessage() {
  const container = document.getElementById('chatMessages');
  if (!container) return 'loading_null';
  const msgDiv = document.createElement('div');
  const id = 'loading_' + Date.now();
  msgDiv.id = id;
  msgDiv.className = 'message bot-message';
  msgDiv.innerHTML = `
    <div class="avatar bot-avatar">CM</div>
    <div class="message-content">
      <div class="message-header">
        <strong>CampusMate Assistant</strong>
        <span class="time-label">Retrieving verified facts...</span>
      </div>
      <div class="message-body">
        <div class="typing-dots">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
      </div>
    </div>
  `;
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeMessage(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function appendBotMessage(answer, sources, confidence, grounded) {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  const msgDiv = document.createElement('div');
  const msgId = 'botmsg_' + Date.now();
  msgDiv.id = msgId;
  msgDiv.className = 'message bot-message';

  const renderedHtml = window.marked
    ? marked.parse(answer)
    : `<p>${escapeHtml(answer).replace(/\n/g, '<br>')}</p>`;

  let citationsHtml = '';
  if (sources && sources.length > 0) {
    const listId = 'cit_' + Date.now();
    citationsHtml = `
      <div class="citations-wrapper">
        <div class="citations-toggle" onclick="toggleCitations('${listId}')">
          <span>📚 Verified Institutional Sources (${sources.length} passages • ${confidence}% Match)</span>
          <span>▾</span>
        </div>
        <div class="citations-list" id="${listId}">
          ${sources.map((s, idx) => {
            const srcLabel = typeof s.source === 'string' ? s.source : (s.filename || 'Document');
            const simVal = typeof s.similarity === 'number' ? s.similarity : 0;
            return `
              <div class="citation-item">
                <div class="citation-item-header">
                  <span>[#${idx + 1}] ${escapeHtml(srcLabel)}</span>
                  <span>${simVal}% relevance</span>
                </div>
                <div class="citation-item-text">${escapeHtml((s.text || '').trim())}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  msgDiv.innerHTML = `
    <div class="avatar bot-avatar">CM</div>
    <div class="message-content">
      <div class="message-header">
        <strong>CampusMate Assistant</strong>
        <div class="msg-actions">
          <button type="button" class="btn-msg-action" onclick="copyResponseText('${msgId}')" title="Copy answer">📋 Copy</button>
          <button type="button" class="btn-msg-action" onclick="speakResponseText('${msgId}')" title="Listen to answer">🔊 Listen</button>
          <span class="time-label">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
      <div class="message-body" id="body_${msgId}">
        ${renderedHtml}
        ${citationsHtml}
      </div>
    </div>
  `;

  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
}

function toggleCitations(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('show');
}

function copyResponseText(msgId) {
  const body = document.getElementById('body_' + msgId);
  if (!body) return;
  const text = body.innerText.replace(/📚 Verified Institutional Sources[\s\S]*/, '').trim();
  navigator.clipboard.writeText(text).catch(err => console.error('Copy failed', err));
}

function speakResponseText(msgId) {
  if (!('speechSynthesis' in window)) {
    alert('Text-to-speech is not supported by your browser.');
    return;
  }
  const body = document.getElementById('body_' + msgId);
  if (!body) return;
  const text = body.innerText.replace(/📚 Verified Institutional Sources[\s\S]*/, '').trim();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
}

function handleVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert('Voice recognition is not supported in this browser. Please use Chrome or Edge.');
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.onstart = () => {
    const input = document.getElementById('userInput');
    if (input) input.placeholder = 'Listening... speak now...';
  };
  recognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    const input = document.getElementById('userInput');
    if (input) {
      input.value = text;
      input.placeholder = 'Search documents, locations, VTU circulars, calculators, or ask a question...';
    }
    handleSendMessageHome();
  };
  recognition.start();
}

// ── Session History ──
function initSessionHistory() {
  try {
    sessionHistory = JSON.parse(localStorage.getItem('campusmate-session-history') || '[]');
  } catch {
    sessionHistory = [];
  }
}

function saveSessionHistory() {
  localStorage.setItem('campusmate-session-history', JSON.stringify(sessionHistory));
}

function toggleSessionHistory() {
  const panel = document.getElementById('sessionHistoryPanel');
  if (!panel) return;
  panel.classList.toggle('show');
  renderSessionHistory();
}

function renderSessionHistory() {
  const historyContainer = document.getElementById('sessionHistoryContent');
  if (!historyContainer) return;

  if (sessionHistory.length === 0) {
    historyContainer.innerHTML = '<div style="padding: 12px; color: var(--text-muted); font-style: italic;">No session history yet.</div>';
    return;
  }

  historyContainer.innerHTML = '';
  sessionHistory.slice().reverse().forEach(entry => {
    const item = document.createElement('div');
    item.style.cssText = 'margin-bottom: 10px; padding: 10px; background: var(--gray-100); border-radius: 8px; cursor: pointer;';
    const time = entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : '';
    item.innerHTML = `
      <div style="font-weight: 600; font-size: 0.88rem; color: var(--text-main);">${escapeHtml(entry.question)}</div>
      <div style="font-size: 0.76rem; color: var(--text-muted); margin-top: 3px;">${entry.confidence}% match • ${escapeHtml(time)}</div>
    `;
    item.onclick = () => {
      toggleSessionHistory();
      sendQueryToChat(entry.question);
    };
    historyContainer.appendChild(item);
  });
}

function clearChatHistory() {
  sessionHistory = [];
  saveSessionHistory();
  renderSessionHistory();
}

function clearChat() {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  postedCircularIdsInSession.clear();
  container.innerHTML = `
    <div class="message bot-message">
      <div class="avatar bot-avatar">CM</div>
      <div class="message-content">
        <div class="message-header">
          <strong>CampusMate Assistant</strong>
          <span class="time-label">Just now</span>
        </div>
        <div class="message-body">
          <p>Chat cleared. Ask any question about GEC Hassan or refresh VTU circulars above!</p>
        </div>
      </div>
    </div>
  `;
}

// ── Campus Directions ──
function filterLocationCategory(cat) {
  activeLocationCategory = cat;
  document.querySelectorAll('.l-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('onclick')?.includes(`'${cat}'`));
  });
  renderLocations();
}

function filterLocations() {
  renderLocations();
}

function renderLocations() {
  const grid = document.getElementById('locationsGrid');
  if (!grid) return;
  const search = (document.getElementById('locationSearchInput')?.value || '').toLowerCase().trim();

  const filtered = CAMPUS_LOCATIONS.filter(item => {
    const matchCat = activeLocationCategory === 'all' || item.category === activeLocationCategory;
    const matchSearch = !search ||
      item.name.toLowerCase().includes(search) ||
      item.block.toLowerCase().includes(search) ||
      item.directions.toLowerCase().includes(search) ||
      item.room.toLowerCase().includes(search);
    return matchCat && matchSearch;
  });

  grid.innerHTML = '';
  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 30px; color: var(--text-muted);">
        No campus locations match "<strong>${escapeHtml(search)}</strong>". Try "Principal", "CSE", "Library", or "Hostel".
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'location-card';
    card.innerHTML = `
      <div class="loc-card-top">
        <span class="loc-badge">${escapeHtml(item.category)}</span>
        <span class="loc-floor">📍 ${escapeHtml(item.floor)}</span>
      </div>
      <div class="loc-name">${escapeHtml(item.name)}</div>
      <div class="loc-details">
        <div><strong>Block:</strong> ${escapeHtml(item.block)}</div>
        <div><strong>Room / Wing:</strong> <code>${escapeHtml(item.room)}</code></div>
      </div>
      <div class="loc-directions">
        <strong>Walking Directions:</strong><br>${escapeHtml(item.directions)}
      </div>
      <button type="button" class="loc-btn">Ask AI about this location</button>
    `;
    card.querySelector('.loc-btn').onclick = () => sendQueryToChat(`Where is ${item.name} and how do I reach it?`);
    grid.appendChild(card);
  });
}

function initCampusMap() {
  const svg = document.getElementById('campusSvg');
  const tooltip = document.getElementById('tooltip');
  if (!svg || !tooltip) return;

  const buildings = [
    { x: 90, y: 65, w: 130, h: 95, name: 'Admin Block', question: 'Where is the Administrative Block and Principal office?' },
    { x: 280, y: 65, w: 130, h: 95, name: 'Academic Block 1', question: 'Where is the CSE and ECE Department in Academic Block 1?' },
    { x: 470, y: 65, w: 130, h: 95, name: 'Academic Block 2', question: 'Where is Civil and Mechanical Engineering in Academic Block 2?' },
    { cx: 660, cy: 230, r: 80, name: 'Central Library', question: 'Where is the Central Library and Digital Library?' },
    { x: 280, y: 275, w: 130, h: 80, name: 'Canteen', question: 'Where is the College Canteen?' },
    { x: 90, y: 275, w: 130, h: 80, name: 'Boys Hostel', question: 'Where is the Boys Hostel?' },
    { x: 570, y: 320, w: 130, h: 80, name: 'Girls Hostel', question: 'Where is the Girls Hostel?' },
    { cx: 55, cy: 400, r: 24, name: 'Gate', question: 'How do I reach GEC Hassan Main Gate?' }
  ];

  svg.addEventListener('click', (e) => {
    const svgRect = svg.getBoundingClientRect();
    const scaleX = 800 / svgRect.width;
    const scaleY = 460 / svgRect.height;
    const clickX = (e.clientX - svgRect.left) * scaleX;
    const clickY = (e.clientY - svgRect.top) * scaleY;

    const match = buildings.find(b => {
      if (b.w !== undefined) {
        return clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;
      }
      const dx = clickX - b.cx;
      const dy = clickY - b.cy;
      return Math.sqrt(dx * dx + dy * dy) <= b.r;
    });

    if (!match) {
      tooltip.style.display = 'none';
      return;
    }

    tooltip.querySelector('.tooltip-title').textContent = match.name;
    tooltip.querySelector('.tooltip-text').textContent = match.question;
    tooltip.style.left = Math.min(e.offsetX + 12, svgRect.width - 250) + 'px';
    tooltip.style.top = Math.max(e.offsetY - 10, 10) + 'px';
    tooltip.style.display = 'block';
  });
}

// ── VTU Calculator ──
function calculatePassing() {
  const cieVal = parseFloat(document.getElementById('cieInput')?.value);
  const resultBox = document.getElementById('passResult');
  if (!resultBox) return;

  if (isNaN(cieVal) || cieVal < 0 || cieVal > 50) {
    resultBox.className = 'result-card result-box';
    resultBox.innerHTML = '<div class="result-title">Please enter a valid CIE score between 0 and 50.</div>';
    return;
  }

  if (cieVal < 20) {
    resultBox.className = 'result-card result-box fail';
    resultBox.innerHTML = `
      <div class="result-title">Detention Alert: Not Eligible for SEE</div>
      <p>Under VTU regulations, you must secure at least <strong>20 out of 50 (40%)</strong> in CIE to appear for SEE.</p>
    `;
    return;
  }

  const minSeeScaled = Math.max(18, 40 - cieVal);
  const minSeeWritten = Math.ceil(minSeeScaled * 2);
  resultBox.className = 'result-card result-box pass';
  resultBox.innerHTML = `
    <div class="result-title">Eligible for SEE Exam</div>
    <p>• Minimum Marks needed in SEE: <strong>${minSeeScaled} / 50</strong></p>
    <p>• Written Exam Score needed: <strong>${minSeeWritten} / 100</strong></p>
    <p>• Minimum Aggregate Total: <strong>${(cieVal + minSeeScaled).toFixed(1)} / 100 (Pass)</strong></p>
  `;
}

// VTU Scheme-specific CGPA conversion formulas
const VTU_SCHEMES = {
  legacy: {
    name: '2015-2018 (Legacy)',
    formula: '(CGPA - 0.75) × 10',
    convertToPercentage: (cgpa) => Math.round(Math.max(0, (cgpa - 0.75) * 10) * 100) / 100
  },
  '2022': {
    name: '2022 Scheme',
    formula: '(CGPA - 0.50) × 10',
    convertToPercentage: (cgpa) => Math.round(Math.max(0, (cgpa - 0.50) * 10) * 100) / 100
  },
  '2025': {
    name: '2025 Scheme',
    formula: 'CGPA × 10 - 50',
    convertToPercentage: (cgpa) => Math.round(Math.max(0, cgpa * 10 - 50) * 100) / 100
  },
  '2026': {
    name: '2026 Scheme',
    formula: '(CGPA × 9.5) - 45',
    convertToPercentage: (cgpa) => Math.round(Math.max(0, cgpa * 9.5 - 45) * 100) / 100
  }
};

function calculatePercentage() {
  const cgpa = parseFloat(document.getElementById('cgpaInput')?.value);
  const schemeSelect = document.getElementById('schemeSelect');
  const resultBox = document.getElementById('cgpaResult');
  if (!resultBox) return;

  if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    resultBox.className = 'result-card result-box';
    resultBox.innerHTML = '<div class="result-title">Please enter a valid CGPA between 0 and 10.</div>';
    return;
  }

  const selectedScheme = schemeSelect?.value || 'legacy';
  const schemeData = VTU_SCHEMES[selectedScheme] || VTU_SCHEMES.legacy;
  const percentage = schemeData.convertToPercentage(cgpa);

  let classification = 'Pass Class';
  if (cgpa >= 7.75) classification = 'First Class with Distinction (FCD)';
  else if (cgpa >= 6.75) classification = 'First Class (FC)';
  else if (cgpa >= 5.75) classification = 'Second Class (SC)';

  resultBox.className = 'result-card result-box pass';
  resultBox.innerHTML = `
    <div class="result-title">${schemeData.name}: ${percentage}%</div>
    <p>• Class: <strong>${classification}</strong></p>
    <p>• Formula: <code>${schemeData.formula.replace('CGPA', cgpa)} = ${percentage}%</code></p>
  `;
}

// ── Documents Library (Public Read + Admin RBAC) ──
async function restoreAdminSession() {
  const storedToken = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  if (!storedToken) {
    setAdminState(false, '');
    return;
  }
  try {
    const res = await fetch('/api/verify-admin', {
      headers: { 'X-Admin-Token': storedToken }
    });
    const data = await res.json();
    if (res.ok && data.authenticated) {
      setAdminState(true, storedToken);
    } else {
      setAdminState(false, '');
    }
  } catch {
    setAdminState(false, '');
  }
}

function setAdminState(isAdmin, token) {
  adminAuthenticated = Boolean(isAdmin && token);
  adminAuthToken = adminAuthenticated ? token : '';

  if (adminAuthenticated) {
    sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, adminAuthToken);
  } else {
    sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  }

  updateAdminUI();
}

function updateAdminUI() {
  const toggleBtn = document.getElementById('adminToggleBtn');
  const badge = document.getElementById('adminModeBadge');
  const uploadCard = document.getElementById('adminUploadCard');
  const rebuildBtn = document.getElementById('rebuildBtn');
  const contentGrid = document.getElementById('documentsContentGrid');

  if (toggleBtn) {
    toggleBtn.innerHTML = adminAuthenticated ? '<span>🚪 Exit Admin Mode</span>' : '<span>🔐 Admin Login</span>';
    toggleBtn.classList.toggle('active', adminAuthenticated);
  }
  if (badge) badge.style.display = adminAuthenticated ? 'inline-flex' : 'none';
  if (uploadCard) uploadCard.style.display = adminAuthenticated ? 'block' : 'none';
  if (rebuildBtn) rebuildBtn.style.display = adminAuthenticated ? 'inline-flex' : 'none';
  if (contentGrid) contentGrid.classList.toggle('with-upload', adminAuthenticated);

  if (currentView === 'admin') {
    const statusText = document.getElementById('statusText');
    if (statusText) {
      statusText.textContent = adminAuthenticated ? 'Documents (Admin Mode)' : 'Documents Library (Public)';
    }
  }

  renderDocumentsTable(documentsCache);
}

function handleAdminModeToggle() {
  if (adminAuthenticated) {
    setAdminState(false, '');
  } else {
    openAdminAuthModal();
  }
}

function openAdminAuthModal() {
  const modal = document.getElementById('passcodeModal');
  const input = document.getElementById('passcodeInput');
  const errEl = document.getElementById('passcodeError');
  if (errEl) {
    errEl.style.display = 'none';
    errEl.textContent = '';
  }
  if (input) input.value = '';
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
    setTimeout(() => input?.focus(), 60);
  }
}

async function verifyPasscodeAndProceed() {
  const input = document.getElementById('passcodeInput');
  const errEl = document.getElementById('passcodeError');
  const passcode = input ? input.value : '';

  if (!passcode.trim()) {
    if (errEl) {
      errEl.textContent = 'Please enter the administrator password.';
      errEl.style.display = 'block';
    }
    return;
  }

  try {
    const res = await fetch('/api/authenticate-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ admin_password: passcode })
    });
    const data = await res.json();

    if (res.ok && data.status === 'authorized' && data.token) {
      setAdminState(true, data.token);
      closeModal('passcodeModal');
      loadAdminStats();
      loadDocumentsList();
    } else {
      if (errEl) {
        errEl.textContent = data.detail || 'Invalid administrator password.';
        errEl.style.display = 'block';
      }
      if (input) input.value = '';
    }
  } catch (err) {
    if (errEl) {
      errEl.textContent = 'Authentication request failed. Please try again.';
      errEl.style.display = 'block';
    }
  }
}

async function loadAdminStats() {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) return;
    const data = await res.json();
    const statDocs = document.getElementById('statDocs');

    if (statDocs) statDocs.textContent = data.total_documents ?? data.total_documents_in_dir ?? 0;
  } catch (err) {
    console.error('Failed to load stats', err);
  }
}

async function loadDocumentsList() {
  const tbody = document.getElementById('documentsTableBody');
  try {
    const res = await fetch('/api/documents');
    if (!res.ok) return;
    const data = await res.json();
    documentsCache = Array.isArray(data.documents) ? data.documents : [];
    renderDocumentsTable(documentsCache);
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = '<tr class="table-empty-state"><td colspan="4">Error loading documents.</td></tr>';
    }
  }
}

function filterDocumentsTable() {
  renderDocumentsTable(documentsCache);
}

function renderDocumentsTable(docs) {
  const tbody = document.getElementById('documentsTableBody');
  const countSub = document.getElementById('docCountSub');
  if (!tbody) return;

  const q = (document.getElementById('docSearchInput')?.value || '').toLowerCase().trim();
  const typeFilter = document.getElementById('docTypeFilter')?.value || 'ALL';

  const filtered = (docs || []).filter(doc => {
    const matchType = typeFilter === 'ALL' || doc.type === typeFilter;
    const hay = `${doc.title || ''} ${doc.name} ${doc.category || ''} ${doc.description || ''}`.toLowerCase();
    const matchText = !q || hay.includes(q);
    return matchType && matchText;
  });

  if (countSub) {
    countSub.textContent = `Showing ${filtered.length} of ${docs.length} documents (Public read access).`;
  }

  tbody.innerHTML = '';
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr class="table-empty-state"><td colspan="4">No documents match your filter.</td></tr>';
    return;
  }

  filtered.forEach(doc => {
    const tr = document.createElement('tr');
    const encoded = encodeURIComponent(doc.name);
    const downloadUrl = doc.download_url || `/api/documents/${encoded}/download`;

    tr.innerHTML = `
      <td>
        <div class="doc-title-cell">${escapeHtml(doc.title || doc.name)}</div>
        <div class="doc-filename-sub">${escapeHtml(doc.name)} • ${escapeHtml(doc.category || 'Institutional Document')}</div>
        ${doc.description ? `<div class="doc-desc-sub">${escapeHtml(doc.description)}</div>` : ''}
      </td>
      <td><span class="file-type-badge ${escapeHtml(doc.type)}">${escapeHtml(doc.type)}</span></td>
      <td>${doc.size_kb} KB</td>
      <td>
        <div class="doc-actions-cell">
          <button type="button" class="doc-action-btn preview-btn">👁 Preview</button>
          <a class="doc-action-btn download" href="${escapeAttribute(downloadUrl)}" download>⬇ Download</a>
          ${adminAuthenticated ? `
            <button type="button" class="doc-action-btn edit edit-btn">✏️ Edit</button>
            <button type="button" class="doc-action-btn delete delete-btn">🗑 Delete</button>
          ` : ''}
        </div>
      </td>
    `;

    tr.querySelector('.preview-btn').onclick = () => openPreviewModal(doc.name);
    if (adminAuthenticated) {
      tr.querySelector('.edit-btn').onclick = () => openEditModal(doc);
      tr.querySelector('.delete-btn').onclick = () => showDeleteModal(doc.name);
    }

    tbody.appendChild(tr);
  });
}

async function openPreviewModal(filename) {
  const modal = document.getElementById('docPreviewModal');
  const titleEl = document.getElementById('previewModalTitle');
  const bodyEl = document.getElementById('previewModalBody');
  const downloadEl = document.getElementById('previewDownloadLink');
  if (!modal || !bodyEl) return;

  const encoded = encodeURIComponent(filename);
  if (titleEl) titleEl.textContent = `Preview: ${filename}`;
  if (downloadEl) downloadEl.href = `/api/documents/${encoded}/download`;
  bodyEl.innerHTML = 'Loading document preview...';

  modal.classList.add('show');
  modal.style.display = 'flex';

  try {
    const res = await fetch(`/api/documents/${encoded}/preview`);
    if (!res.ok) throw new Error('Could not load preview');
    const data = await res.json();

    if (data.type === 'PDF' && data.raw_url) {
      bodyEl.innerHTML = `<iframe class="preview-pdf-frame" src="${escapeAttribute(data.raw_url)}" title="PDF Preview"></iframe>`;
    } else if (data.type === 'MD' && window.marked) {
      bodyEl.innerHTML = `<div class="message-body">${marked.parse(data.content || '')}</div>`;
    } else {
      bodyEl.innerHTML = `<pre>${escapeHtml(data.content || '(Empty document)')}</pre>`;
    }
  } catch (err) {
    bodyEl.innerHTML = `<div class="modal-error">Unable to preview this file. Use the Download button below.</div>`;
  }
}

function setupDropZone() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  if (!dropZone || !fileInput) return;

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.style.background = 'var(--blue-light)';
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.style.background = '';
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.style.background = '';
    if (e.dataTransfer?.files?.length) {
      fileInput.files = e.dataTransfer.files;
      updateFileNameDisplay();
    }
  });
}

function updateFileNameDisplay() {
  const fileInput = document.getElementById('fileInput');
  const label = document.getElementById('selectedFileName');
  if (!fileInput || !label) return;
  if (fileInput.files.length > 0) {
    label.textContent = `Selected: ${fileInput.files[0].name} (${Math.round(fileInput.files[0].size / 1024)} KB)`;
  } else {
    label.textContent = '';
  }
}

async function handleFileUpload(e) {
  if (e) e.preventDefault();
  if (!adminAuthenticated) {
    openAdminAuthModal();
    return;
  }

  const fileInput = document.getElementById('fileInput');
  if (!fileInput || fileInput.files.length === 0) {
    alert('Please select a file to upload.');
    return;
  }

  const formData = new FormData();
  formData.append('file', fileInput.files[0]);
  const titleVal = document.getElementById('uploadDocTitle')?.value.trim();
  const catVal = document.getElementById('uploadDocCategory')?.value.trim();
  const descVal = document.getElementById('uploadDocDescription')?.value.trim();
  if (titleVal) formData.append('title', titleVal);
  if (catVal) formData.append('category', catVal);
  if (descVal) formData.append('description', descVal);

  const uploadBtn = document.getElementById('uploadBtn');
  const origText = uploadBtn ? uploadBtn.textContent : 'Upload & Auto-Index';
  if (uploadBtn) {
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading & Indexing...';
  }

  try {
    const res = await fetch('/api/upload-with-auth', {
      method: 'POST',
      headers: { 'X-Admin-Token': adminAuthToken },
      body: formData
    });
    const result = await res.json();

    if (res.status === 401) {
      setAdminState(false, '');
      openAdminAuthModal();
      return;
    }

    if (res.ok) {
      document.getElementById('uploadForm')?.reset();
      const label = document.getElementById('selectedFileName');
      if (label) label.textContent = '';
      await Promise.all([loadAdminStats(), loadDocumentsList()]);
      alert(result.message || 'Document uploaded and indexed successfully!');
    } else {
      alert('Upload failed: ' + (result.detail || 'Server error'));
    }
  } catch (err) {
    alert('Upload error: ' + err.message);
  } finally {
    if (uploadBtn) {
      uploadBtn.disabled = false;
      uploadBtn.textContent = origText;
    }
  }
}

function openEditModal(doc) {
  if (!adminAuthenticated) {
    openAdminAuthModal();
    return;
  }
  document.getElementById('editOriginalFilename').value = doc.name;
  document.getElementById('editDocTitle').value = doc.title || doc.name;
  document.getElementById('editDocCategory').value = doc.category || 'Institutional Document';
  document.getElementById('editDocDescription').value = doc.description || '';
  document.getElementById('editDocNewFilename').value = doc.name;
  document.getElementById('editDocFile').value = '';

  const modal = document.getElementById('docEditModal');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
}

async function submitDocumentEdit(e) {
  if (e) e.preventDefault();
  if (!adminAuthenticated) {
    openAdminAuthModal();
    return;
  }

  const formData = new FormData();
  formData.append('filename', document.getElementById('editOriginalFilename').value);
  formData.append('new_filename', document.getElementById('editDocNewFilename').value.trim());
  formData.append('title', document.getElementById('editDocTitle').value.trim());
  formData.append('category', document.getElementById('editDocCategory').value.trim());
  formData.append('description', document.getElementById('editDocDescription').value.trim());

  const fileInput = document.getElementById('editDocFile');
  if (fileInput?.files?.length) {
    formData.append('file', fileInput.files[0]);
  }

  const saveBtn = document.getElementById('saveEditBtn');
  if (saveBtn) saveBtn.disabled = true;

  try {
    const res = await fetch('/api/documents/update', {
      method: 'POST',
      headers: { 'X-Admin-Token': adminAuthToken },
      body: formData
    });
    const data = await res.json();

    if (res.status === 401) {
      closeModal('docEditModal');
      setAdminState(false, '');
      openAdminAuthModal();
      return;
    }

    if (res.ok) {
      closeModal('docEditModal');
      await Promise.all([loadAdminStats(), loadDocumentsList()]);
    } else {
      alert('Update failed: ' + (data.detail || 'Server error'));
    }
  } catch (err) {
    alert('Update error: ' + err.message);
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

function showDeleteModal(filename) {
  if (!adminAuthenticated) {
    openAdminAuthModal();
    return;
  }
  currentDeleteFilename = filename;
  const modal = document.getElementById('deleteModalOverlay');
  const filenameEl = document.getElementById('modalDeleteFilename');
  if (filenameEl) filenameEl.textContent = filename;
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
}

async function confirmDelete() {
  if (!adminAuthenticated) {
    closeModal('deleteModalOverlay');
    openAdminAuthModal();
    return;
  }
  if (!currentDeleteFilename) {
    closeModal('deleteModalOverlay');
    return;
  }

  try {
    const res = await fetch('/api/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': adminAuthToken
      },
      body: JSON.stringify({ filename: currentDeleteFilename })
    });
    const result = await res.json();

    if (res.status === 401) {
      closeModal('deleteModalOverlay');
      setAdminState(false, '');
      openAdminAuthModal();
      return;
    }

    if (res.ok) {
      await Promise.all([loadAdminStats(), loadDocumentsList()]);
    } else {
      alert('Delete failed: ' + (result.detail || 'Server error'));
    }
  } catch (err) {
    alert('Delete error: ' + err.message);
  } finally {
    closeModal('deleteModalOverlay');
  }
}

async function rebuildIndex() {
  if (!adminAuthenticated) {
    openAdminAuthModal();
    return;
  }

  const btn = document.getElementById('rebuildBtn');
  if (!btn) return;
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>🔄 Re-indexing...</span>';

  try {
    const res = await fetch('/api/rebuild-index', {
      method: 'POST',
      headers: { 'X-Admin-Token': adminAuthToken }
    });
    const data = await res.json();

    if (res.status === 401) {
      setAdminState(false, '');
      openAdminAuthModal();
      return;
    }

    if (res.ok) {
      await Promise.all([loadAdminStats(), loadDocumentsList()]);
      alert(`Re-indexing completed! Processed ${data.total_documents ?? data.total_files ?? 0} files and ${data.total_chunks ?? 0} chunks.`);
    } else {
      alert('Re-indexing failed: ' + (data.detail || 'Server error'));
    }
  } catch (err) {
    alert('Re-indexing error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

// ── Modals & Utilities ──
function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
}

function togglePasswordVisibility() {
  const input = document.getElementById('passcodeInput');
  const eyeIcon = document.getElementById('eyeIcon');
  if (!input || !eyeIcon) return;

  const isPwd = input.getAttribute('type') === 'password';
  input.setAttribute('type', isPwd ? 'text' : 'password');
}

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function escapeAttribute(text) {
  return escapeHtml(text).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ── Initialize Multi-Floor Campus Directions ──
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDirectionsModule);
} else {
  initDirectionsModule();
}

window.calculateRoute = calculateRoute;
window.startNavigation = startNavigation;
window.nextStep = nextStep;
window.toggleAutoWalk = toggleAutoWalk;
window.resetRoute = resetRoute;
window.resetTracker = resetTracker;
window.cancelNavigationTracker = cancelNavigationTracker;
window.toggleContactView = toggleContactView;
window.toggleVoiceMute = toggleVoiceMute;
window.speakInstruction = speakInstruction;
window.switchFloor = switchFloor;
window.updateStartLocation = updateStartLocation;
window.updateDestination = updateDestination;
window.renderSvgMap = renderSvgMap;
