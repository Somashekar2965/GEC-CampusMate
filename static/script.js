// CampusMate VTU Student Portal - Client Application

let currentView = 'home';
let activeCategory = 'locations';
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
      admin: adminAuthenticated ? 'Documents (Admin Mode)' : 'Documents Library (Public)'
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

// ── Scroll-Based Section Navigation (Lightweight & Instant) ──
const SECTION_ORDER = ['home', 'chat', 'directions', 'calc', 'admin'];
let isSwitchingLocked = false;
let touchStartY = 0;

function getSectionElement(viewName) {
  return document.getElementById(viewName + 'View');
}

function setupSectionScrollHandlers() {
  const mainContent = document.getElementById('mainContent');
  if (!mainContent) return;

  // Wheel event listener for instant intent detection at boundaries
  mainContent.addEventListener('wheel', function(e) {
    if (isSwitchingLocked) return;

    const currentIndex = SECTION_ORDER.indexOf(currentView);
    if (currentIndex === -1) return;

    const scrollTop = mainContent.scrollTop;
    const scrollHeight = mainContent.scrollHeight;
    const clientHeight = mainContent.clientHeight;

    const atBottom = scrollTop + clientHeight >= scrollHeight - 5;
    const atTop = scrollTop <= 5;

    // Check if user is trying to scroll down at the bottom edge
    if (e.deltaY > 0 && atBottom) {
      if (currentIndex < SECTION_ORDER.length - 1) {
        e.preventDefault();
        isSwitchingLocked = true;

        const nextView = SECTION_ORDER[currentIndex + 1];
        switchView(nextView);
        mainContent.scrollTop = 0;

        setTimeout(() => {
          isSwitchingLocked = false;
        }, 280);
      }
    }
    // Check if user is trying to scroll up at the top edge
    else if (e.deltaY < 0 && atTop) {
      if (currentIndex > 0) {
        e.preventDefault();
        isSwitchingLocked = true;

        const prevView = SECTION_ORDER[currentIndex - 1];
        switchView(prevView);

        // Instant set to bottom of previous section
        mainContent.scrollTop = mainContent.scrollHeight;

        setTimeout(() => {
          isSwitchingLocked = false;
        }, 280);
      }
    }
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
    const deltaY = touchStartY - touchEndY; // Positive = swiped up (scroll down), Negative = swiped down (scroll up)

    const currentIndex = SECTION_ORDER.indexOf(currentView);
    if (currentIndex === -1) return;

    const scrollTop = mainContent.scrollTop;
    const scrollHeight = mainContent.scrollHeight;
    const clientHeight = mainContent.clientHeight;

    const atBottom = scrollTop + clientHeight >= scrollHeight - 5;
    const atTop = scrollTop <= 5;

    // Swiped up at bottom edge -> Next section
    if (deltaY > 50 && atBottom && currentIndex < SECTION_ORDER.length - 1) {
      isSwitchingLocked = true;
      const nextView = SECTION_ORDER[currentIndex + 1];
      switchView(nextView);
      mainContent.scrollTop = 0;
      setTimeout(() => { isSwitchingLocked = false; }, 280);
    }
    // Swiped down at top edge -> Previous section
    else if (deltaY < -50 && atTop && currentIndex > 0) {
      isSwitchingLocked = true;
      const prevView = SECTION_ORDER[currentIndex - 1];
      switchView(prevView);
      mainContent.scrollTop = mainContent.scrollHeight;
      setTimeout(() => { isSwitchingLocked = false; }, 280);
    }
  }, { passive: true });
}

// ── Initialization ──
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initAutocomplete();
  initSessionHistory();
  filterChips('locations');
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

  // Initialize VTU Calculator scheme selector
  updateSchemeInfo();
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

function filterChips(category) {
  activeCategory = category;
  document.querySelectorAll('.topic-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-topic') === category);
  });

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

function updateSchemeInfo() {
  const schemeSelect = document.getElementById('schemeSelect');
  const schemeInfo = document.getElementById('schemeInfo');
  const formulaDisplay = document.getElementById('formulaDisplay');

  if (!schemeSelect || !schemeInfo || !formulaDisplay) return;

  const selectedScheme = schemeSelect.value;
  const schemeData = VTU_SCHEMES[selectedScheme];

  if (schemeData) {
    schemeInfo.style.display = 'block';
    formulaDisplay.innerHTML = `<strong>Active Formula:</strong> ${schemeData.formula}`;
  } else {
    schemeInfo.style.display = 'none';
  }
}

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
  const accessStat = document.getElementById('statAccessMode');
  const uploadCard = document.getElementById('adminUploadCard');
  const rebuildBtn = document.getElementById('rebuildBtn');
  const contentGrid = document.getElementById('documentsContentGrid');

  if (toggleBtn) {
    toggleBtn.innerHTML = adminAuthenticated ? '<span>🚪 Exit Admin Mode</span>' : '<span>🔐 Admin Login</span>';
    toggleBtn.classList.toggle('active', adminAuthenticated);
  }
  if (badge) badge.style.display = adminAuthenticated ? 'inline-flex' : 'none';
  if (accessStat) accessStat.textContent = adminAuthenticated ? 'Admin Unlocked' : 'Public Read';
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
    const statChunks = document.getElementById('statChunks');
    const statModel = document.getElementById('statModel');
    const statStore = document.getElementById('statStore');

    if (statDocs) statDocs.textContent = data.total_documents ?? data.total_documents_in_dir ?? 0;
    if (statChunks) statChunks.textContent = data.total_vector_chunks ?? data.indexed_documents ?? 0;
    if (statModel) statModel.textContent = data.embedding_model || 'gemini-embedding-2';
    if (statStore) statStore.textContent = data.vector_store || 'ChromaDB';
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
