// CampusMate Interactive Client - Modern UI

// Initialize variables first
let currentView = 'home';
let activeCategory = 'all';
let activeLocationCategory = 'all';
let sessionHistory = [];
let currentDeleteFilename = '';
let adminAuthenticated = false;
let adminAuthToken = '';

// Sample questions for autocomplete and chat suggestions
const SAMPLE_QUESTIONS = [
  "Where is the Principal office and Exam section?",
  "How to apply for SSP Karnataka Scholarship?",
  "What is the minimum attendance requirement at GEC Hassan?",
  "How to get KSRTC Student Bus Pass via Seva Sindhu?",
  "What is the passing criteria for VTU CIE and SEE?",
  "Where is the CSE Department and HOD cabin?",
  "How to reach Central Library and Digital Library?"
];

const CATEGORY_CHIPS = {
  all: [
    "Where is the Principal office and Exam section?",
    "Where is the CSE department and HOD cabin?",
    "How to reach Central Library and Digital Library?",
    "Attendance rules at GEC Hassan?",
    "How to apply for SSP Karnataka Scholarship?",
    "Passing criteria for VTU CIE and SEE?",
    "How to get KSRTC Student Bus Pass via Seva Sindhu?",
    "Where is the college canteen and hostels?"
  ],
  directions: [
    "Where is the Principal office and Chamber?",
    "Where is the Examination Section and Student Section?",
    "Where is the CSE Department and Programming Lab?",
    "Where is the ECE Department and Embedded Systems Lab?",
    "Where is the Central Library and Book Bank Section?",
    "Where is the College Canteen and Boys/Girls Hostels?",
    "Where is the Training & Placement Cell (TPC)?",
    "How to reach GEC Hassan from Hassan KSRTC Bus Stand?"
  ],
  first_year: [
    "What subjects are in Physics Cycle vs Chemistry Cycle?",
    "What scientific calculators are allowed in exams?",
    "How does branch change work after 1st year?",
    "What happens during mandatory Student Induction Program?"
  ],
  academics: [
    "What is the minimum attendance requirement at GEC Hassan?",
    "What is the passing criteria for CIE and SEE?",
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
  ],
  placements: [
    "Which companies visit GEC Hassan for campus placements?",
    "What is the placement eligibility criteria and CGPA cutoff?",
    "What is the mandatory VTU internship requirement?"
  ],
  courses: [
    "What is the syllabus for Routing Algorithms in networks?",
    "What laboratories are in CSE, ECE and ME departments?",
    "What is the formula to convert VTU CGPA to percentage?"
  ]
};

// CAMPUS LOCATION DIRECTORY DATA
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
    directions: "Located along the paved pathway connecting the Academic Blocks to the Mechanical Workshops. Serves breakfast, meals, and tea/coffee."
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
    directions: "Board any town bus (Red Bus) towards B.M. Road / Shantigrama or take an auto-rickshaw (~10-12 mins) to GEC College gate. College buses depart the KSRTC stand at 8:30 AM and 8:45 AM daily."
  },
  {
    name: "Transit: From Hassan Junction Railway Station",
    category: "transit",
    block: "Station Road to B.M. Road (~5 km)",
    floor: "City Transit",
    room: "GEC Hassan Stop",
    directions: "Auto-rickshaws available 24/7 directly from station exit (~12 mins) directly to campus gate."
  }
];

// Theme Management
let isDarkTheme = false;

function toggleTheme() {
  isDarkTheme = !isDarkTheme;
  const html = document.documentElement;
  const toggleBtn = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');

  if (isDarkTheme) {
    html.setAttribute('data-theme', 'dark');
    toggleBtn.classList.add('active');
    themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 0112.79 21c-5.52 0-10-4.48-10-10 0-2.65 1.05-5.05 2.77-6.77A9 9 0 0112.79 21z"/>';
  } else {
    html.removeAttribute('data-theme');
    toggleBtn.classList.remove('active');
    themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="2" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="6.76" y2="6.76"></line><line x1="17.24" y1="17.24" x2="19.07" y2="18.87"></line><line x1="4.93" y1="21.07" x2="6.76" y2="19.24"></line><line x1="17.24" y1="2.76" x2="19.07" y2="4.59"></line><line x1="2" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="22" y2="12"></line><line x1="7.24" y1="4.76" x2="8.28" y2="5.7"></line><line x1="15.72" y1="15.3" x2="14.68" y2="16.26"></line><line x1="7.24" y1="19.24" x2="8.28" y2="18.3"></line><line x1="15.72" y1="8.7" x2="14.68" y2="7.74"></line>';
  }

  // Save preference
  localStorage.setItem('campusmate-dark-theme', isDarkTheme.toString());
}

function initTheme() {
  const savedTheme = localStorage.getItem('campusmate-dark-theme');
  isDarkTheme = savedTheme === 'true';

  const html = document.documentElement;
  const toggleBtn = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');

  if (isDarkTheme) {
    html.setAttribute('data-theme', 'dark');
    toggleBtn.classList.add('active');
    themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 0112.79 21c-5.52 0-10-4.48-10-10 0-2.65 1.05-5.05 2.77-6.77A9 9 0 0112.79 21z"/>';
  }
}

function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const mainContent = document.querySelector('.main-content');
  const overlay = document.querySelector('.sidebar-drawer-overlay');
  const drawer = document.querySelector('.sidebar-drawer');

  if (!sidebar || !mainContent || !overlay || !drawer) return;

  // Toggle sidebar visibility
  sidebar.classList.toggle('sidebar-drawer-open');
  mainContent.classList.toggle('main-content-expanded');
  overlay.classList.toggle('show');
  drawer.classList.toggle('show');
}

function switchView(viewName) {
  // Hide all view sections
  const viewSections = document.querySelectorAll('.view-section');
  viewSections.forEach(section => {
    section.classList.remove('active');
  });

  // Update sidebar nav items
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.classList.remove('active');
    if (item.getAttribute('data-view') === viewName) {
      item.classList.add('active');
    }
  });

  // Show the active view section
  const activeSection = document.getElementById(viewName + 'View');
  if (activeSection) {
    activeSection.classList.add('active');
  }

  // Update status bar text
  const statusText = document.getElementById('statusText');
  if (statusText) {
    const statusMap = {
      'home': 'Verified Knowledge Base',
      'chat': 'Verified Knowledge Base',
      'directions': 'Campus Location Guide',
      'calc': 'VTU Regulation Tools',
      'admin': 'Admin Dashboard'
    };
    statusText.textContent = statusMap[viewName] || 'Verified Knowledge Base';
  }
}

// Initialize current view from URL or default
document.addEventListener('DOMContentLoaded', function() {
  initTheme();
  initAutocomplete();
  initSessionHistory();
  renderLocations();
  initCampusMap();
  initCampusMapHover();

  // Set up sidebar nav item click handlers
  const navItems = document.querySelectorAll('.nav-item');

  // Set up 3-dots menu toggle for sidebar drawer
  const menuBtn = document.querySelector('.menu-btn');
  if (menuBtn) {
    menuBtn.addEventListener('click', toggleSidebar);
  }

  // Set up overlay click to close drawer
  const overlay = document.querySelector('.sidebar-drawer-overlay');
  if (overlay) {
    overlay.addEventListener('click', toggleSidebar);
  }

  // Set up sidebar nav item click handlers
  navItems.forEach(item => {
    item.addEventListener('click', function() {
      const view = this.getAttribute('data-view');
      if (view) {
        switchView(view);
      }
    });
  });

  // Also handle the home view default
  if (!window.location.hash || window.location.hash === '#') {
    switchView('home');
  } else {
    switchView(window.location.hash.substring(1));
  }
});

// Prefix Autocomplete functionality - single letter matching
function initAutocomplete() {
  const homeInput = document.getElementById('userInput');
  const chatInput = document.getElementById('chatInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  if (homeInput && clearSearchBtn) {
    homeInput.addEventListener('input', function() {
      const val = this.value;
      if (val.length > 0) {
        clearSearchBtn.style.display = 'flex';
      } else {
        clearSearchBtn.style.display = 'none';
      }
      showAutocomplete(val, this);
    });
  }

  [homeInput, chatInput].forEach(input => {
    if (!input) return;

    if (input !== homeInput) {
      input.addEventListener('input', function() {
        showAutocomplete(this.value, this);
      });
    }

    input.addEventListener('keydown', function(e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        navigateAutocomplete(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        navigateAutocomplete(-1);
      } else if (e.key === 'Enter') {
        const active = document.querySelector('.autocomplete-item.active');
        if (active) {
          e.preventDefault();
          const q = active.textContent;
          input.value = q;
          if (clearSearchBtn && input === homeInput) {
            clearSearchBtn.style.display = 'flex';
          }
          hideAutocomplete();
          if (input === homeInput) {
            handleSendMessageHome();
          } else {
            handleSendMessage();
          }
        }
      } else if (e.key === 'Escape') {
        hideAutocomplete();
      }
    });
  });
}

function clearHomeSearch() {
  const homeInput = document.getElementById('userInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  if (homeInput) {
    homeInput.value = '';
    homeInput.focus();
  }
  if (clearSearchBtn) {
    clearSearchBtn.style.display = 'none';
  }
  hideAutocomplete();
}

let activeAutocompleteIndex = -1;

function showAutocomplete(query, targetInput) {
  let dropdown = document.getElementById('autocompleteDropdown');

  // If targetInput is chatInput, create or use a chat dropdown
  if (targetInput && targetInput.id === 'chatInput') {
    let chatDropdown = document.getElementById('chatAutocompleteDropdown');
    if (!chatDropdown) {
      chatDropdown = document.createElement('div');
      chatDropdown.id = 'chatAutocompleteDropdown';
      chatDropdown.className = 'autocomplete-dropdown';
      targetInput.parentElement.appendChild(chatDropdown);
    }
    dropdown = chatDropdown;
  }

  if (!dropdown) return;
  dropdown.innerHTML = '';
  activeAutocompleteIndex = -1;

  if (!query || query.trim().length < 1) {
    dropdown.style.display = 'none';
    return;
  }

  const q = query.toLowerCase().trim();

  // Prefix matching: find suggestions starting with the query, then those containing it
  const startsWithMatches = SAMPLE_QUESTIONS.filter(item =>
    item.toLowerCase().startsWith(q)
  );

  const includesMatches = SAMPLE_QUESTIONS.filter(item =>
    !item.toLowerCase().startsWith(q) && item.toLowerCase().includes(q)
  );

  const matches = [...startsWithMatches, ...includesMatches].slice(0, 8);

  if (matches.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  matches.forEach((item, idx) => {
    const div = document.createElement('div');
    div.className = 'autocomplete-item';

    // Highlight the matching prefix/substring
    const matchIndex = item.toLowerCase().indexOf(q);
    if (matchIndex >= 0) {
      const before = item.substring(0, matchIndex);
      const match = item.substring(matchIndex, matchIndex + q.length);
      const after = item.substring(matchIndex + q.length);
      div.innerHTML = `${escapeHtml(before)}<strong>${escapeHtml(match)}</strong>${escapeHtml(after)}`;
    } else {
      div.textContent = item;
    }

    div.onclick = () => {
      if (targetInput) {
        targetInput.value = item;
        hideAutocomplete();
        if (targetInput.id === 'userInput') {
          handleSendMessageHome();
        } else {
          handleSendMessage();
        }
      }
    };
    dropdown.appendChild(div);
  });

  dropdown.style.display = 'block';
}

function navigateAutocomplete(direction) {
  const dropdown = document.getElementById('autocompleteDropdown');
  const chatDropdown = document.getElementById('chatAutocompleteDropdown');
  const activeDropdown = (dropdown && dropdown.style.display === 'block') ? dropdown : chatDropdown;

  if (!activeDropdown || activeDropdown.style.display !== 'block') return;

  const items = activeDropdown.querySelectorAll('.autocomplete-item');
  if (items.length === 0) return;

  if (activeAutocompleteIndex >= 0) {
    items[activeAutocompleteIndex].classList.remove('active');
  }

  activeAutocompleteIndex += direction;
  if (activeAutocompleteIndex >= items.length) activeAutocompleteIndex = 0;
  if (activeAutocompleteIndex < 0) activeAutocompleteIndex = items.length - 1;

  items[activeAutocompleteIndex].classList.add('active');
  items[activeAutocompleteIndex].scrollIntoView({ block: 'nearest' });
}

function hideAutocomplete() {
  const dropdown = document.getElementById('autocompleteDropdown');
  const chatDropdown = document.getElementById('chatAutocompleteDropdown');
  if (dropdown) dropdown.style.display = 'none';
  if (chatDropdown) chatDropdown.style.display = 'none';
  activeAutocompleteIndex = -1;
}

// Location filtering functions
function filterLocationCategory(cat) {
  activeLocationCategory = cat;
  document.querySelectorAll('.l-pill').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.querySelector(`.l-pill[onclick*="'${cat}'"]`);
  if (activeBtn) activeBtn.classList.add('active');
  renderLocations();
}

function filterLocations() {
  renderLocations();
}

function scrollToLocation(category) {
  // Scroll to the location grid and filter by category
  const grid = document.getElementById('locationsGrid');
  if (grid) {
    grid.scrollIntoView({ behavior: 'smooth' });
  }
  // Filter after scroll
  setTimeout(() => {
    activeLocationCategory = category;
    document.querySelectorAll('.l-pill').forEach(btn => btn.classList.remove('active'));
    renderLocations();
  }, 500);
}

function renderLocations() {
  const grid = document.getElementById('locationsGrid');
  if (!grid) return;
  const searchInput = document.getElementById('locationSearchInput');
  const search = (searchInput?.value || '').toLowerCase().trim();

  let filtered = CAMPUS_LOCATIONS.filter(item => {
    const matchCat = (activeLocationCategory === 'all' || item.category === activeLocationCategory);
    const matchSearch = !search ||
      item.name.toLowerCase().includes(search) ||
      item.block.toLowerCase().includes(search) ||
      item.directions.toLowerCase().includes(search) ||
      item.room.toLowerCase().includes(search);
    return matchCat && matchSearch;
  });

  grid.innerHTML = '';
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="text-center" style="grid-column: 1/-1; padding: 30px; color: var(--text-muted);">
      No campus locations match your search. Try searching for "Principal", "Exam", "CSE", "Library", or "Hostel".
    </div>`;
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'location-card';
    card.innerHTML = `
      <div class="loc-card-top">
        <span class="loc-badge ${item.category}">${item.category}</span>
        <span class="loc-floor">📍 ${item.floor}</span>
      </div>
      <div class="loc-name">${escapeHtml(item.name)}</div>
      <div class="loc-details">
        <div><strong>Block:</strong> ${escapeHtml(item.block)}</div>
        <div><strong>Room / Wing:</strong> <code>${escapeHtml(item.room)}</code></div>
      </div>
      <div class="loc-directions">
        <strong>Walking Directions:</strong><br>${escapeHtml(item.directions)}
      </div>
      <button class="loc-btn" onclick="askLocationInChat('${escapeHtml(item.name)}')">
        Ask AI about this location
      </button>
    `;
    grid.appendChild(card);
  });
}

function askLocationInChat(locName) {
  switchView('chat');
  const input = document.getElementById('userInput');
  if (!input) return;
  input.value = `Where is ${locName} and how do I reach it?`;
  input.focus();
}

// Voice input
function startVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    // Fallback: show a message and put focus in chat input
    const input = document.getElementById('userInput');
    if (input) {
      input.placeholder = "Voice not supported - type your question instead";
      input.focus();
    }
    alert("Voice recognition is not supported in this browser. Please use Chrome or Edge.");
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.onstart = () => {
    const input = document.getElementById('userInput');
    if (input) input.placeholder = "Listening... speak now...";
  };
  recognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    const input = document.getElementById('userInput');
    if (input) {
      input.value = text;
      input.placeholder = "Ask a question...";
    }
    document.getElementById('chatForm')?.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  recognition.onerror = () => {
    const input = document.getElementById('userInput');
    if (input) input.placeholder = "Ask a question...";
  };
  recognition.start();
}

// Chat Handling (when chat tab is active)
function handleChatKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    if (input && input.value.trim()) {
      handleSendMessage();
    }
  }
}

// Also alias for compatibility
function handleKeyDown(e) {
  handleChatKeyDown(e);
}

// Home page key handler
function handleHomeKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const input = document.getElementById('userInput');
    if (input && input.value.trim()) {
      handleSendMessageHome();
    }
  }
}

// Handle sending message from chat view - uses chatInput
async function handleSendMessage(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('chatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  hideAutocomplete();

  // Add user message to chat
  appendUserMessage(text);
  input.value = '';
  input.style.height = 'auto';

  // Add bot loading message
  const loadingId = appendLoadingMessage();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: text, top_k: 4 })
    });

    const data = await response.json();
    removeMessage(loadingId);

    // data should have: answer, sources, confidence, grounded
    if (data && data.answer) {
      appendBotMessage(data.answer, data.sources, data.confidence, data.grounded);
    } else {
      appendBotMessage("An error occurred: Invalid response from backend.", [], 0, false);
    }

    // Update session history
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

// Handle home page search - switches to chat view and sends query
async function handleSendMessageHome() {
  const input = document.getElementById('userInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  hideAutocomplete();

  // Switch to chat view first
  switchView('chat');

  // Wait a bit for the view to switch then send the message
  setTimeout(() => {
    // Set the chat input value
    const chatInputEl = document.getElementById('chatInput');
    if (chatInputEl) {
      chatInputEl.value = text;
      // Focus the chat input
      chatInputEl.focus();
    }

    // Clear the home input
    const homeInput = document.getElementById('userInput');
    if (homeInput) {
      homeInput.value = '';
    }

    // Get the chat container
    const chatContainer = document.getElementById('chatMessages');
    if (!chatContainer) return;

    // Add user message to chat
    appendUserMessage(text);

    // Add bot loading message
    const loadingId = appendLoadingMessage();

    // Send to backend
    (async () => {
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

        // Update session history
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
        appendBotMessage("An error occurred while connecting to the CampusMate RAG backend.", [], 0, false);
        console.error(error);
      }
    })();
  }, 100);
}

// Chat message functions (for when chat tab is active)
function appendUserMessage(text) {
  const container = document.getElementById('chatContainer');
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
  const container = document.getElementById('chatContainer');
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
  const container = document.getElementById('chatContainer');
  if (!container) return;
  const msgDiv = document.createElement('div');
  const msgId = 'botmsg_' + Date.now();
  msgDiv.id = msgId;
  msgDiv.className = 'message bot-message';

  let renderedHtml = "";
  if (window.marked) {
    renderedHtml = marked.parse(answer);
  } else {
    renderedHtml = `<p>${escapeHtml(answer).replace(/\n/g, '<br>')}</p>`;
  }

  // Citations accordion if sources exist
  let citationsHtml = '';
  if (sources && sources.length > 0) {
    const listId = 'cit_' + Date.now();
    citationsHtml = `
      <div class="citations-wrapper">
        <div class="citations-toggle" onclick="toggleCitations('${listId}')">
          <span>📚 Verified Institutional Sources (${sources.length} passages &bull; ${confidence}% Match)</span>
          <span>&#9662;</span>
        </div>
        <div class="citations-list" id="${listId}">
          ${sources.map((s, idx) => `
            <div class="citation-item">
              <div class="citation-item-header">
                <span>[#${idx+1}] ${escapeHtml(s.source)}</span>
                <span>${s.similarity}% relevance</span>
              </div>
              <div class="citation-item-text">${escapeHtml(s.text.trim())}</div>
            </div>
          `).join('')}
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
          <button class="btn-msg-action" onclick="copyResponseText('${msgId}')" title="Copy answer">
            📋 Copy
          </button>
          <button class="btn-msg-action" onclick="speakResponseText('${msgId}')" title="Listen to answer">
            🔊 Listen
          </button>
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
  if (el) {
    el.classList.toggle('show');
  }
}

function copyResponseText(msgId) {
  const body = document.getElementById('body_' + msgId);
  if (!body) return;
  const text = body.innerText.replace(/📚 Verified Institutional Sources[\s\S]*/, '').trim();
  navigator.clipboard.writeText(text).then(() => {
    alert("Answer copied to clipboard!");
  }).catch(err => {
    console.error("Copy failed", err);
  });
}

function speakResponseText(msgId) {
  if (!('speechSynthesis' in window)) {
    alert("Text-to-speech is not supported by your browser.");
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

// Voice input handler alias
function handleVoiceInput() {
  startVoiceInput();
}

// Topic chips filter for home page
function filterChips(category) {
  // Update active category
  activeCategory = category;

  // Update pill button states
  document.querySelectorAll('.topic-pill').forEach(btn => btn.classList.remove('active'));
  const activeBtn = Array.from(document.querySelectorAll('.topic-pill')).find(btn => btn.onclick && btn.onclick.toString().includes(category));
  if (activeBtn) activeBtn.classList.add('active');

  // Filter the sample questions displayed
  const searchInput = document.getElementById('userInput');
  if (searchInput && CATEGORY_CHIPS[category]) {
    searchInput.value = '';
    // Trigger autocomplete to show filtered results
    showAutocomplete('', searchInput);
  }
}

// Student Chat: Recent Activities localStorage persistence

// Initialize session history from localStorage
function initSessionHistory() {
  const saved = localStorage.getItem('campusmate-session-history');
  if (saved) {
    try {
      sessionHistory = JSON.parse(saved);
    } catch (e) {
      sessionHistory = [];
    }
  }
}

// Save session history to localStorage
function saveSessionHistory() {
  localStorage.setItem('campusmate-session-history', JSON.stringify(sessionHistory));
}

// Re-ask previous question from session history
function reAskQuestion(entry) {
  const question = entry.question;
  const input = document.getElementById('chatInput');
  if (!input) return;

  // Add user message to chat
  appendUserMessage(question);

  // Add bot loading message
  const loadingId = appendLoadingMessage();

  // Send to backend
  (async () => {
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: question, top_k: 4 })
      });

      const data = await response.json();
      removeMessage(loadingId);

      if (data && data.answer) {
        appendBotMessage(data.answer, data.sources, data.confidence, data.grounded);
      } else {
        appendBotMessage("An error occurred: Invalid response from backend.", [], 0, false);
      }

      // Update session history
      if (data && data.confidence > 0) {
        sessionHistory.push({
          question: question,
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
      appendBotMessage("An error occurred while connecting to the CampusMate RAG backend.", [], 0, false);
      console.error(error);
    }
  })();
}

function clearChatHistory() {
  if (confirm('Are you sure you want to clear your chat history? This will remove all saved session history.')) {
    sessionHistory = [];
    saveSessionHistory();
    renderSessionHistory();
    alert('Chat history cleared successfully!');
  }
}

function toggleSessionHistory() {
  const panel = document.getElementById('sessionHistoryPanel');
  if (panel) {
    panel.classList.toggle('expanded');
    renderSessionHistory();
  }
}

function renderSessionHistory() {
  const historyContainer = document.getElementById('sessionHistoryContent');
  if (!historyContainer) return;

  if (sessionHistory.length === 0) {
    historyContainer.innerHTML = `
      <div style="padding: 15px; color: #64748b; font-style: italic;">
        No session history yet. Ask questions to build up your session history.
      </div>
    `;
    return;
  }

  let html = `<h4>📝 Session History</h4>`;
  sessionHistory.slice().reverse().forEach((entry) => {
    const time = entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();
    html += `
      <div style="margin-bottom: 12px; padding: 8px; background: #f8fafc; border-radius: 6px;">
        <strong style="color: #1e3a8a;">${escapeHtml(entry.question.substring(0, 70))}${entry.question.length > 70 ? '...' : ''}</strong>
        <br><span style="color: #64748b; font-size: 0.85rem;">${entry.confidence > 0 ? entry.confidence + '% confidence' : 'Low confidence'} · ${time}</span>
      </div>
    `;
  });

  historyContainer.innerHTML = html;
}

function clearChat() {
  if (confirm('Are you sure you want to clear your chat history? This will remove all saved session history.')) {
    sessionHistory = [];
    saveSessionHistory();
    renderSessionHistory();
    const container = document.getElementById('chatContainer');
    if (!container) return;
    container.innerHTML = `
      <div class="message bot-message">
        <div class="avatar bot-avatar">CM</div>
        <div class="message-content">
          <div class="message-header">
            <strong>CampusMate Assistant</strong>
            <span class="time-label">Just now</span>
          </div>
          <div class="message-body">
            <p>Chat cleared. Ask any question about GEC Hassan!</p>
          </div>
        </div>
      </div>
    `;
  }
}

// VTU CALCULATOR FUNCTIONS
function calculatePassing() {
  const cieVal = parseFloat(document.getElementById('cieInput').value);
  const resultBox = document.getElementById('passResult');
  if (!resultBox) return;

  if (isNaN(cieVal) || cieVal < 0 || cieVal > 50) {
    resultBox.className = "result-box";
    resultBox.innerHTML = '<div class="result-title">Please enter a valid CIE score between 0 and 50.</div>';
    return;
  }

  if (cieVal < 20) {
    resultBox.className = "result-box fail";
    resultBox.innerHTML = `
      <div class="result-title">Detention Alert: Not Eligible for SEE</div>
      <p>Under VTU regulations, you must secure at least <strong>20 out of 50 (40%)</strong> in Continuous Internal Evaluation (CIE).</p>
      <p>With <strong>${cieVal} / 50</strong>, you do not meet the minimum CIE threshold and cannot appear for the Semester End Examination in this course.</p>
    `;
    return;
  }

  const requiredTotalShortfall = 40 - cieVal;
  const minSeeScaled = Math.max(18, requiredTotalShortfall);
  const minSeeWritten = Math.ceil(minSeeScaled * 2);

  resultBox.className = "result-box pass";
  resultBox.innerHTML = `
    <div class="result-title">Eligible for SEE Exam!</div>
    <p>• Minimum Marks needed in SEE: <strong>${minSeeScaled} / 50</strong></p>
    <p>• Written Exam Score needed: <strong>${minSeeWritten} / 100</strong></p>
    <p>• Total Predicted Aggregate: <strong>${(cieVal + minSeeScaled).toFixed(1)} / 100 (Pass)</strong></p>
    <small class="text-muted">Formula: SEE ≥ 18/50 AND (CIE + SEE) ≥ 40/100.</small>
  `;
}

function calculatePercentage() {
  const cgpa = parseFloat(document.getElementById('cgpaInput').value);
  const resultBox = document.getElementById('cgpaResult');
  if (!resultBox) return;

  if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    resultBox.className = "result-box";
    resultBox.innerHTML = '<div class="result-title">Please enter a valid CGPA between 0 and 10.</div>';
    return;
  }

  let percentage = 0;
  if (cgpa >= 0.75) {
    percentage = (cgpa - 0.75) * 10;
  }
  percentage = Math.round(percentage * 100) / 100;

  let classification = "Pass Class";
  if (cgpa >= 7.75) classification = "First Class with Distinction (FCD)";
  else if (cgpa >= 6.75) classification = "First Class (FC)";
  else if (cgpa >= 5.75) classification = "Second Class (SC)";

  resultBox.className = "result-box pass";
  resultBox.innerHTML = `
    <div class="result-title">Result: ${percentage}%</div>
    <p>• Class: <strong>${classification}</strong></p>
    <p>• Calculation: <code>(${cgpa} - 0.75) × 10 = ${percentage}%</code></p>
  `;
}

// ADMIN DASHBOARD & AUTH
// Admin authentication is handled via modals - see verifyPasscodeAndProceed below

async function loadAdminStats() {
  try {
    const res = await fetch('/api/admin/stats');
    if (!res.ok) return;
    const data = await res.json();
    const statDocs = document.getElementById('statDocs');
    const statChunks = document.getElementById('statChunks');
    const statModel = document.getElementById('statModel');
    const statStore = document.getElementById('statStore');

    if (statDocs) statDocs.textContent = data.total_documents || 0;
    if (statChunks) statChunks.textContent = data.total_vector_chunks || 0;
    if (statModel) statModel.textContent = data.embedding_model || 'gemini-embedding-2';
    if (statStore) statStore.textContent = data.vector_store || 'ChromaDB';
  } catch (err) {
    console.error("Failed to load stats", err);
  }
}

async function loadDocumentsList() {
  const tbody = document.getElementById('documentsTableBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/documents');
    if (!res.ok) return;
    const data = await res.json();
    tbody.innerHTML = '';

    if (!data.documents || data.documents.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 30px;">No documents uploaded yet.</td></tr>`;
      return;
    }

    data.documents.forEach(doc => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(doc.name)}</strong></td>
        <td><span class="file-type-badge ${doc.type}">${doc.type}</span></td>
        <td>${doc.size_kb} KB</td>
        <td>
          <button class="btn-text admin-control" onclick="showDeleteModal('${escapeHtml(doc.name)}')" style="color: #ef4444;">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    enableAdminControls(adminAuthenticated);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 30px;">Error loading documents.</td></tr>`;
  }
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

// Modal functions - using the proper passcode modal
function showDeleteModal(filename) {
  currentDeleteFilename = filename;
  const modal = document.getElementById('deleteModalOverlay');
  const filenameEl = document.getElementById('modalDeleteFilename');
  if (modal && filenameEl) {
    modal.classList.add('show');
    modal.style.display = 'block';
    filenameEl.textContent = filename;
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('show');
    setTimeout(() => {
      modal.style.display = 'none';
    }, 300);
  }
}

// Verify passcode and proceed - uses the proper modal
async function verifyPasscodeAndProceed() {
  const passcode = document.getElementById('passcodeInput').value;
  if (!passcode) {
    alert("Please enter the admin passcode.");
    return;
  }

  try {
    const res = await fetch('/api/authenticate-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ admin_password: passcode })
    });
    const data = await res.json();

    if (data.status === "authorized") {
      adminAuthenticated = true;
      adminAuthToken = passcode;
      closeModal('passcodeModal');
      alert("Admin authentication successful!");
      loadAdminStats();
      loadDocumentsList();
      enableAdminControls(true);
    } else {
      alert("Admin authentication failed: " + (data.detail || "Invalid password"));
      // Reset the modal
      document.getElementById('passcodeInput').value = '';
    }
  } catch (err) {
    console.error("Admin login error:", err);
    alert("Admin login error. Please try again.");
    document.getElementById('passcodeInput').value = '';
  }
}

// Admin authentication - main function
async function adminLogin(password) {
  try {
    const res = await fetch('/api/authenticate-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ admin_password: password })
    });
    const data = await res.json();

    if (data.status === "authorized") {
      adminAuthenticated = true;
      adminAuthToken = password;
      alert("Admin authentication successful!");
      loadAdminStats();
      loadDocumentsList();
      enableAdminControls(true);
      return true;
    } else {
      alert("Admin authentication failed: " + (data.detail || "Invalid password"));
      return false;
    }
  } catch (err) {
    console.error("Admin login error:", err);
    alert("Admin login error. Please try again.");
    return false;
  }
}

function enableAdminControls(enabled) {
  const adminControls = document.querySelectorAll('.admin-control');
  adminControls.forEach(ctrl => {
    if (enabled) {
      ctrl.disabled = false;
      ctrl.style.opacity = '1';
      ctrl.style.cursor = 'pointer';
    } else {
      ctrl.disabled = true;
      ctrl.style.opacity = '0.5';
      ctrl.style.cursor = 'not-allowed';
    }
  });

  // Also enable/disable upload button
  const uploadBtn = document.getElementById('uploadBtn');
  if (uploadBtn) {
    if (enabled) {
      uploadBtn.disabled = false;
      uploadBtn.style.opacity = '1';
      uploadBtn.style.cursor = 'pointer';
    } else {
      uploadBtn.disabled = true;
      uploadBtn.style.opacity = '0.5';
      uploadBtn.style.cursor = 'not-allowed';
    }
  }
}

async function handleFileUpload(e) {
  if (e) e.preventDefault();
  const fileInput = document.getElementById('fileInput');
  if (!fileInput || fileInput.files.length === 0) {
    alert("Please select a file to upload (.pdf, .md, .txt)");
    return;
  }

  // If not admin authenticated, require login via modal
  if (!adminAuthenticated) {
    // Show the passcode modal instead of using prompt()
    const modal = document.getElementById('passcodeModal');
    if (modal) {
      modal.classList.add('show');
      modal.style.display = 'block';
    }

    // Wait for user to authenticate
    return; // Don't proceed until user authenticates via modal
  }

  const formData = new FormData();
  formData.append('file', fileInput.files[0]);

  const uploadBtn = document.getElementById('uploadBtn');
  const originalText = uploadBtn ? uploadBtn.textContent : "Upload";
  if (uploadBtn) {
    uploadBtn.disabled = true;
    uploadBtn.textContent = "Uploading & Indexing...";
  }

  try {
    const res = await fetch('/api/upload-with-auth', {
      method: 'POST',
      body: formData
    });
    const result = await res.json();

    if (res.ok) {
      alert("Document uploaded and knowledge base updated successfully!");
      fileInput.value = '';
      const fileNameLabel = document.getElementById('selectedFileName');
      if (fileNameLabel) fileNameLabel.textContent = '';
      loadAdminStats();
      loadDocumentsList();
    } else {
      alert("Upload failed: " + (result.detail || "Server error"));
    }
  } catch (err) {
    alert("Upload error: " + err.message);
  } finally {
    if (uploadBtn) {
      uploadBtn.disabled = false;
      uploadBtn.textContent = originalText;
    }
  }
}

// Admin: Rebuild index (requires auth via modal)
async function rebuildIndex() {
  if (!adminAuthenticated) {
    // Show the passcode modal instead of using prompt()
    const modal = document.getElementById('passcodeModal');
    if (modal) {
      modal.classList.add('show');
      modal.style.display = 'block';
    }
    alert("Re-index cancelled. Admin authentication required.");
    return;
  }

  const btn = document.getElementById('rebuildBtn');
  if (!btn) return;
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span style="animation: spin 1s linear infinite;">🔄</span> Re-indexing...';

  try {
    const res = await fetch('/api/rebuild-index', {
      method: 'POST',
      headers: adminAuthToken ? { 'X-Admin-Token': adminAuthToken } : {}
    });
    const data = await res.json();
    if (res.ok) {
      alert(`Re-indexing completed! Processed ${data.total_files} files and created ${data.total_chunks} vector chunks.`);
    } else {
      alert("Re-indexing failed: " + (data.detail || "Server error"));
    }
    loadAdminStats();
    loadDocumentsList();
  } catch (err) {
    alert("Re-indexing error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

// Autocomplete for locations in directions tab
function populateGmapsDestinations() {
  const select = document.getElementById('gmapsDestination');
  if (!select || typeof CAMPUS_LOCATIONS === 'undefined') return;
  // keep the default first option
  CAMPUS_LOCATIONS.forEach(item => {
    const opt = document.createElement('option');
    opt.value = `${item.name}, Government Engineering College Hassan, Hassan, Karnataka, India`;
    opt.textContent = `${item.name} — ${item.block} (${item.room})`;
    select.appendChild(opt);
  });
}

// Initialize SVG campus map click handlers
function initCampusMap() {
  const svg = document.getElementById('campusSvg');
  if (!svg) return;

  // Add click handler for all clickable elements in the SVG
  svg.addEventListener('click', function(e) {
    const target = e.target;
    const clickable = target.closest('rect, ellipse, circle, text');

    if (!clickable) return;

    const tooltip = document.getElementById('tooltip');
    if (!tooltip) return;

    // Hide tooltip by default
    tooltip.style.display = 'none';

    // Determine which building was clicked based on text content
    const textElement = clickable;
    const rect = textElement.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    const clickX = e.clientX - svgRect.left;
    const clickY = e.clientY - svgRect.top;

    // Find the closest matching building based on position
    let buildingName = null;
    let directionsText = '';

    // Check if click is within a known building area
    const buildings = [
      { x: 100, y: 80, w: 120, h: 100, name: "Administrative Block", question: "Where is the Administrative Block and HOD cabin?" },
      { x: 280, y: 80, w: 120, h: 100, name: "Academic Block 1", question: "Where is the CSE Department and Programming Lab?" },
      { x: 460, y: 80, w: 120, h: 100, name: "Academic Block 2", question: "Where is the Civil Engineering Department?" },
      { cx: 620, cy: 250, r: 80, name: "Library", question: "Where is the Central Library and Book Bank?" },
      { x: 280, y: 280, w: 120, h: 80, name: "Canteen", question: "Where is the College Canteen and Cafeteria?" },
      { x: 100, y: 300, w: 120, h: 80, name: "Boys Hostel", question: "Where is the Boys Hostel?" },
      { x: 580, y: 300, w: 120, h: 80, name: "Girls Hostel", question: "Where is the Girls Hostel?" },
      { x: 50, y: 400, r: 15, name: "Main Gate", question: "How do I reach the Main Gate from the campus?" }
    ];

    // Determine which building was clicked based on position
    let found = false;
    for (const building of buildings) {
      if (building.name && textElement.textContent.trim() === building.name) {
        buildingName = building.name;
        directionsText = building.question;
        found = true;
        break;
      }
      // Check rectangular areas
      if (building.x !== undefined && building.y !== undefined && !building.cx) {
        if (clickX >= building.x && clickX <= building.x + building.w &&
            clickY >= building.y && clickY <= building.y + building.h) {
          buildingName = building.name;
          directionsText = building.question;
          found = true;
          break;
        }
      }
      // Check elliptical/circular areas
      if (building.cx !== undefined && building.cy !== undefined && !building.w) {
        const dx = clickX - building.cx;
        const dy = clickY - building.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= (building.r || 25)) {
          buildingName = building.name;
          directionsText = building.question;
          found = true;
          break;
        }
      }
    }

    if (found && directionsText) {
      // Show tooltip at click position
      tooltip.style.left = (clickX + 20) + 'px';
      tooltip.style.top = (clickY + 20) + 'px';
      tooltip.style.display = 'block';

      const titleEl = tooltip.querySelector('.tooltip-title');
      const textEl = tooltip.querySelector('.tooltip-text');
      if (titleEl && textEl) {
        titleEl.textContent = buildingName;
        textEl.textContent = directionsText;
      }
    }
  });
}

// Highlight building on hover
function initCampusMapHover() {
  const svg = document.getElementById('campusSvg');
  if (!svg) return;

  // Find all rect, ellipse, circle elements
  const elements = svg.querySelectorAll('rect, ellipse, circle');

  elements.forEach(el => {
    el.addEventListener('mouseover', function() {
      // Add hover highlight
      el.style.transition = 'opacity 0.2s';
      if (el.getAttribute('fill') === '#0f172a') {
        el.style.opacity = '0.8';
      }
    });

    el.addEventListener('mouseout', function() {
      el.style.opacity = '';
    });
  });
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Helper: focus chat input
function focusChatInput() {
  const input = document.getElementById('userInput');
  if (input) {
    input.focus();
    input.select();
  }
}

// Handle passcode modal eye toggle
function togglePasswordVisibility() {
  const input = document.getElementById('passcodeInput');
  const eyeIcon = document.getElementById('eyeIcon');
  if (!input || !eyeIcon) return;

  const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
  input.setAttribute('type', type);

  // Toggle eye icon
  if (type === 'password') {
    eyeIcon.innerHTML = '<svg id="eyeIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  } else {
    eyeIcon.innerHTML = '<svg id="eyeIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><line x1="1" y1="12" x2="23" y2="12"/><line x1="1" y1="8" x2="23" y2="8"/><line x1="1" y1="16" x2="23" y2="16"/></svg>';
  }
}

// Handle delete confirmation
async function confirmDelete() {
  if (!adminAuthenticated) {
    // Show passcode modal instead of prompt
    closeModal('deleteModalOverlay');
    // Switch to passcode modal approach
    const passcode = prompt("Enter admin passcode to delete document:");
    if (!passcode) {
      closeModal('deleteModalOverlay');
      return;
    }
    const loggedIn = await verifyPasscodeAndProceed();
    if (!loggedIn) {
      closeModal('deleteModalOverlay');
      return;
    }
  }

  const filename = currentDeleteFilename;
  if (!filename) {
    closeModal('deleteModalOverlay');
    return;
  }

  try {
    const res = await fetch('/api/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ admin_password: adminAuthToken, filename: filename })
    });
    const result = await res.json();

    if (res.ok) {
      alert(result.message || "Document deleted successfully!");
      loadAdminStats();
      loadDocumentsList();
    } else {
      alert("Delete failed: " + (result.detail || "Server error"));
    }
  } catch (err) {
    alert("Delete error: " + err.message);
  } finally {
    closeModal('deleteModalOverlay');
  }
}