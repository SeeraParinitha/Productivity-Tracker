// ================= MAIN APPLICATION CONTROLLER =================

const API_URL = CONFIG.API_URL;

// in app.js

document.addEventListener('DOMContentLoaded', async function() {
    console.log('DOM Content Loaded - Initializing app...');
    
    DOM.init();
    
    const connectionOk = await testBackendConnection();
    
    if (DOM.loadingScreen) {
        DOM.loadingScreen.style.display = 'none';
    }
    if (DOM.appContainer) {
        DOM.appContainer.style.opacity = '1';
    }
    
    initializeApp();
    
    // ✨ ADD THIS LINE ✨
    if (typeof setupCalendarEventListeners === 'function') {
        setupCalendarEventListeners();
    }
});

async function initializeApp() {
    console.log('Initializing app...');
    
    checkExistingLogin();
    
    if (typeof initializeTimer === 'function') initializeTimer();
    if (typeof initializeAnalytics === 'function') initializeAnalytics();
    
    // Initialize calendar
    if (typeof initializeCalendar === 'function') {
        initializeCalendar();
    }
    
    if (typeof initHabits === 'function') initHabits();
    if (typeof initializeJournal === 'function') initializeJournal();
    if (typeof initializeDropZones === 'function') initializeDropZones();
    
    // Initialize settings
    if (typeof initializeSettings === 'function') {
        initializeSettings();
    }
    
    setupEventListeners();
    
    loadRandomQuote();
    if (typeof updateAnalytics === 'function') updateAnalytics();
    
    console.log('App initialized successfully');
}

function setupEventListeners() {
    console.log('Setting up event listeners...');
    
    setupAuthEventListeners();
    if (typeof setupTaskEventListeners === 'function') setupTaskEventListeners();
    
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }
    
    const sidebarItems = document.querySelectorAll('.sidebar li');
    sidebarItems.forEach(item => {
        item.addEventListener('click', function() {
            const page = this.getAttribute('data-page');
            if (page) {
                switchPage(page);
            }
        });
    });
    
    setupGlobalKeyboardShortcuts();
    
    console.log('Event listeners setup complete');
}

// ================= PAGE SWITCHING FUNCTION =================
function switchPage(pageId) {
    console.log('🔄 Switching to page:', pageId);
    
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // Show selected page
    const selectedPage = document.getElementById(pageId);
    if (selectedPage) {
        selectedPage.classList.add('active');
    }
    
    // Update sidebar active state
    document.querySelectorAll('.sidebar li').forEach(item => {
        item.classList.remove('active');
    });
    const activeItem = document.querySelector(`[data-page="${pageId}"]`);
    if (activeItem) {
        activeItem.classList.add('active');
    }
    
    // Close sidebar on mobile after selection
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
            sidebar.classList.remove('active');
        }
    }
    
    // 🔥 PAGE-SPECIFIC INITIALIZATIONS
    
    // Calendar page
    if (pageId === 'calendar') {
        console.log('📅 Calendar page opened, initializing...');
        setTimeout(() => {
            if (typeof window.initializeCalendar === 'function') {
                window.initializeCalendar();
            } else {
                console.warn('⚠️ initializeCalendar function not found');
            }
        }, 100);
    }
    
    // Journal page
    if (pageId === 'journal' && currentUser && typeof loadJournalEntries === 'function') {
        console.log('📔 Loading journal entries...');
        setTimeout(() => {
            loadJournalEntries();
        }, 100);
    }
    
    // Profile/Settings page
    if (pageId === 'profile' && typeof loadSettingsForm === 'function') {
        console.log('⚙️ Loading settings form...');
        setTimeout(() => {
            loadSettingsForm();
        }, 100);
    }
    
    // Analytics page
    if (pageId === 'analytics' && typeof updateAnalytics === 'function') {
        console.log('📈 Updating analytics...');
        setTimeout(() => {
            updateAnalytics();
        }, 100);
    }
    
    // Eisenhower Matrix page
    if (pageId === 'eisenhower' && typeof renderUnassignedTasks === 'function') {
        console.log('🎯 Loading Eisenhower Matrix...');
        setTimeout(() => {
            renderUnassignedTasks();
        }, 100);
    }
    
    // Habits page
    if (pageId === 'habits' && typeof loadHabits === 'function') {
        console.log('🎯 Loading habits...');
        setTimeout(() => {
            loadHabits();
        }, 100);
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('active');
    }
}

function setupGlobalKeyboardShortcuts() {
    document.addEventListener('keydown', function(e) {
        // Ctrl/Cmd + Enter: Start/Pause timer
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            if (typeof isTimerRunning !== 'undefined' && isTimerRunning) {
                if (typeof pauseTimer === 'function') pauseTimer();
            } else {
                if (typeof startTimer === 'function') startTimer();
            }
        }
        
        // Ctrl/Cmd + R: Reset timer (prevent default browser refresh)
        if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
            e.preventDefault();
            if (typeof resetTimer === 'function') resetTimer();
        }
        
        // Escape: Close modals
        if (e.key === 'Escape') {
            const openModals = document.querySelectorAll('.modal[style*="block"]');
            openModals.forEach(modal => {
                modal.style.display = 'none';
            });
        }
    });
}

// Global error handlers
window.addEventListener('error', function(e) {
    console.error('Global error:', e.error);
});

window.addEventListener('unhandledrejection', function(e) {
    console.error('Unhandled promise rejection:', e.reason);
});

// Page visibility handling
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        console.log('Page hidden - saving data...');
        if (currentUser && typeof saveToLocalStorage === 'function') {
            saveToLocalStorage();
        }
    } else {
        console.log('Page visible - refreshing data...');
        if (typeof updateTimerDisplay === 'function') updateTimerDisplay();
        if (typeof updateSessionInfo === 'function') updateSessionInfo();
        if (typeof updateAnalytics === 'function') updateAnalytics();
    }
});

// Auto-save interval
setInterval(() => {
    if (currentUser && typeof saveToLocalStorage === 'function') {
        saveToLocalStorage();
    }
}, CONFIG.AUTO_SAVE_INTERVAL);

// Request notification permission after delay
setTimeout(() => {
    if (typeof requestNotificationPermission === 'function') {
        requestNotificationPermission();
    }
}, 2000);

// Load theme
if (typeof loadTheme === 'function') loadTheme();

// Export functions to window
window.switchPage = switchPage;
window.toggleSidebar = toggleSidebar;

console.log('✅ Trackly App Main Controller loaded successfully!');