// ================= GLOBAL STATE =================
let currentUser = null;
let userData = {
    tasks: [],
    sessions: [],
    settings: {
        pomodoroLength: 25,
        breakLength: 5,
        dailyGoal: 8
    }
};

const API_URL = "http://localhost:5000"; // backend URL

// Timer state
let timerInterval;
let timeLeft = 25 * 60; // default 25 mins
let isTimerRunning = false;
let currentSession = 1;
let sessionCount = 0;
let isBreakTime = false;

// Calendar state
let currentDate = new Date();

// Motivational quotes
const quotes = [
    { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
    { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
    { text: "It is during our darkest moments that we must focus to see the light.", author: "Aristotle" },
    { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
    { text: "Life is what happens to you while you're busy making other plans.", author: "John Lennon" }
];

// ================= CONNECTION TESTING =================
async function testBackendConnection() {
    try {
        console.log('Testing backend connection...');
        const response = await fetch(`${API_URL}/health`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Backend connection successful:', data);
            return true;
        } else {
            console.error('❌ Backend responded with error:', response.status);
            return false;
        }
    } catch (error) {
        console.error('❌ Backend connection failed:', error);
        showConnectionError();
        return false;
    }
}

function showConnectionError() {
    // Show a user-friendly error message
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #f44336;
        color: white;
        padding: 15px;
        border-radius: 5px;
        z-index: 10000;
        max-width: 300px;
        font-family: Arial, sans-serif;
    `;
    errorDiv.innerHTML = `
        <strong>Connection Error</strong><br>
        Cannot connect to server. Please ensure:<br>
        • Backend server is running on port 5000<br>
        • Run: <code>node server.js</code><br>
        <button onclick="this.parentElement.remove()" style="margin-top: 10px; background: white; color: #f44336; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer;">Close</button>
    `;
    document.body.appendChild(errorDiv);
    
    // Auto remove after 10 seconds
    setTimeout(() => {
        if (errorDiv.parentElement) {
            errorDiv.remove();
        }
    }, 10000);
}

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', async function() {
    console.log('DOM Content Loaded - Initializing app...');
    
    // Test backend connection first
    const connectionOk = await testBackendConnection();
    
    // Show loading screen for 3 seconds
    setTimeout(() => {
        const loadingScreen = document.getElementById('loadingScreen');
        const appContainer = document.getElementById('appContainer');
        
        if (loadingScreen) loadingScreen.classList.add('hidden');
        if (appContainer) appContainer.classList.add('show');
        
        // Initialize the app
        initializeApp();
    }, 3000);
});

async function initializeApp() {
    console.log('Initializing app...');
    
    // Check if user is logged in
    const storedUserId = localStorage.getItem('userId');
    if (storedUserId) {
        console.log('Found stored user ID:', storedUserId);
        currentUser = { id: storedUserId };
        showUserLoggedIn();
        await loadUserData();
    }
    
    updateTimerDisplay();
    loadRandomQuote();
    generateCalendar();
    setupEventListeners();
    updateAnalytics();
    
    console.log('App initialized successfully');
}

function setupEventListeners() {
    console.log('Setting up event listeners...');
    
    // Auth forms - IMPORTANT: Make sure these are properly bound
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            console.log('Login form submitted');
            handleLogin(e);
        });
    }
    
    if (signupForm) {
        signupForm.addEventListener('submit', function(e) {
            console.log('Signup form submitted');
            handleSignup(e);
        });
    }
    
    // Menu toggle
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }
    
    // Task input
    const taskInput = document.getElementById('taskInput');
    if (taskInput) {
        taskInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                addTask();
            }
        });
    }
    
    // Sidebar navigation
    const sidebarItems = document.querySelectorAll('.sidebar li');
    sidebarItems.forEach(item => {
        item.addEventListener('click', function() {
            const page = this.getAttribute('data-page');
            if (page) switchPage(page);
        });
    });
    
    console.log('Event listeners setup complete');
}

// ================= ENHANCED API CALL WRAPPER =================
async function makeAPICall(endpoint, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }
    };
    
    const finalOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };
    
    try {
        console.log(`Making API call to: ${API_URL}${endpoint}`);
        const response = await fetch(`${API_URL}${endpoint}`, finalOptions);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error(`API call failed for ${endpoint}:`, error);
        
        // Show user-friendly error message
        if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
            showConnectionError();
        }
        
        return { success: false, error };
    }
}

// ================= AUTH FUNCTIONS =================
async function handleLogin(event) {
    console.log('handleLogin called');
    event.preventDefault();
    
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    
    if (!emailInput || !passwordInput) {
        alert('Login form elements not found');
        return;
    }
    
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    console.log('Login attempt for email:', email);

    if (!email || !password) {
        alert('Please fill in all fields');
        return;
    }

    // Show loading state
    const submitButton = event.target.querySelector('button[type="submit"]');
    const originalText = submitButton?.textContent;
    if (submitButton) {
        submitButton.textContent = 'Logging in...';
        submitButton.disabled = true;
    }

    try {
        const result = await makeAPICall('/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        
        if (result.success) {
            const data = result.data;
            currentUser = { 
                id: data.userId, 
                email: data.user.email, 
                full_name: data.user.full_name 
            };
            localStorage.setItem('userId', data.userId);
            localStorage.setItem('userEmail', data.user.email);
            localStorage.setItem('userName', data.user.full_name);
            
            closeModal('loginModal');
            showUserLoggedIn();
            await loadUserData();
            
            // Clear form
            document.getElementById('loginForm').reset();
            console.log('Login successful');
        } else {
            alert(result.error?.message || 'Login failed');
        }
    } catch (err) {
        console.error('Login error:', err);
        alert("Error connecting to server. Please check if the backend is running.");
    } finally {
        // Reset button state
        if (submitButton) {
            submitButton.textContent = originalText;
            submitButton.disabled = false;
        }
    }
}

async function handleSignup(event) {
    console.log('handleSignup called');
    event.preventDefault();
    
    const nameInput = document.getElementById('signupName');
    const emailInput = document.getElementById('signupEmail');
    const passwordInput = document.getElementById('signupPassword');
    const confirmInput = document.getElementById('signupConfirm');
    
    if (!nameInput || !emailInput || !passwordInput || !confirmInput) {
        alert('Signup form elements not found');
        return;
    }
    
    const full_name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmInput.value;

    console.log('Signup attempt:', { full_name, email, passwordLength: password.length });

    // Validation
    if (!full_name || !email || !password || !confirmPassword) {
        alert('Please fill in all fields');
        return;
    }

    if (password !== confirmPassword) {
        alert("Passwords don't match!");
        return;
    }

    if (password.length < 6) {
        alert("Password must be at least 6 characters long!");
        return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        alert("Please enter a valid email address!");
        return;
    }

    // Show loading state
    const submitButton = event.target.querySelector('button[type="submit"]');
    const originalText = submitButton?.textContent;
    if (submitButton) {
        submitButton.textContent = 'Creating Account...';
        submitButton.disabled = true;
    }

    try {
        const result = await makeAPICall('/register', {
            method: 'POST',
            body: JSON.stringify({ full_name, email, password })
        });
        
        if (result.success) {
            console.log('Signup successful');
            alert("Signup successful! Please login with your credentials.");
            closeModal('signupModal');
            openModal('loginModal');
            
            // Pre-fill login form with registered email
            const loginEmail = document.getElementById('loginEmail');
            if (loginEmail) loginEmail.value = email;
            
            // Clear signup form
            document.getElementById('signupForm').reset();
        } else {
            const errorData = result.error;
            if (errorData && errorData.message && errorData.message.includes('already exists')) {
                alert("Account already exists with this email! Redirecting to login...");
                closeModal('signupModal');
                openModal('loginModal');
                const loginEmail = document.getElementById('loginEmail');
                if (loginEmail) loginEmail.value = email;
            } else {
                alert(errorData?.message || 'Signup failed');
            }
        }
    } catch (err) {
        console.error('Signup error:', err);
        alert("Error connecting to server. Please check if the backend is running.");
    } finally {
        // Reset button state
        if (submitButton) {
            submitButton.textContent = originalText;
            submitButton.disabled = false;
        }
    }
}

function showUserLoggedIn() {
    const authButtons = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');
    const userName = document.getElementById('userName');
    
    if (authButtons) authButtons.style.display = 'none';
    if (userMenu) userMenu.style.display = 'flex';
    
    const displayName = localStorage.getItem('userName') || (currentUser && currentUser.full_name) || 'User';
    if (userName) userName.textContent = displayName;
}

function logout() {
    currentUser = null;
    localStorage.removeItem('userId');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    
    const authButtons = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');
    
    if (authButtons) authButtons.style.display = 'flex';
    if (userMenu) userMenu.style.display = 'none';
    
    // Reset user data
    userData = { 
        tasks: [], 
        sessions: [], 
        settings: {
            pomodoroLength: 25,
            breakLength: 5,
            dailyGoal: 8
        }
    };
    
    renderTasks();
    updateAnalytics();
    resetTimer();
    
    // Clear settings form
    const pomodoroLength = document.getElementById('pomodoroLength');
    const breakLength = document.getElementById('breakLength');
    const dailyGoal = document.getElementById('dailyGoal');
    
    if (pomodoroLength) pomodoroLength.value = 25;
    if (breakLength) breakLength.value = 5;
    if (dailyGoal) dailyGoal.value = 8;
}

// ================= MODAL FUNCTIONS =================
function openModal(modalId) {
    console.log('Opening modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        // Focus on first input
        const firstInput = modal.querySelector('input');
        if (firstInput) firstInput.focus();
    }
}

function closeModal(modalId) {
    console.log('Closing modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
    }
}

window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// ================= SIDEBAR FUNCTIONS =================
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('open');
    }
}

function switchPage(pageName) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));
    
    const targetPage = document.getElementById(pageName);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    const sidebarItems = document.querySelectorAll('.sidebar li');
    sidebarItems.forEach(item => item.classList.remove('active'));
    
    const activeItem = document.querySelector(`[data-page="${pageName}"]`);
    if (activeItem) {
        activeItem.classList.add('active');
    }
    
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.remove('open');
    }
}

// ================= TASK FUNCTIONS =================
async function addTask() {
    const taskInput = document.getElementById('taskInput');
    if (!taskInput) return;
    
    const taskText = taskInput.value.trim();
    if (!taskText) return;

    if (!currentUser) {
        alert("Please login to add tasks!");
        return;
    }

    try {
        const result = await makeAPICall('/task', {
            method: 'POST',
            body: JSON.stringify({ 
                user_id: currentUser.id, 
                text: taskText 
            })
        });

        if (result.success) {
            // Add task to local state
            userData.tasks.unshift(result.data.task);
            renderTasks();
            updateAnalytics();
            taskInput.value = "";
            console.log('Task added successfully');
        } else {
            alert(result.error?.message || 'Failed to add task');
        }
    } catch (err) {
        console.error('Error adding task:', err);
        alert("Error adding task. Please try again.");
    }
}

async function toggleTask(taskId) {
    if (!currentUser) return;

    const task = userData.tasks.find(t => t.id === taskId);
    if (!task) return;

    try {
        const result = await makeAPICall(`/task/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify({ 
                completed: !task.completed,
                user_id: currentUser.id 
            })
        });

        if (result.success) {
            task.completed = !task.completed;
            renderTasks();
            updateAnalytics();
        } else {
            alert(result.error?.message || 'Failed to update task');
        }
    } catch (err) {
        console.error('Error updating task:', err);
        alert("Error updating task. Please try again.");
    }
}

async function deleteTask(taskId) {
    if (!currentUser) return;

    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
        const result = await makeAPICall(`/task/${taskId}`, {
            method: 'DELETE'
        });

        if (result.success) {
            userData.tasks = userData.tasks.filter(t => t.id !== taskId);
            renderTasks();
            updateAnalytics();
        } else {
            alert(result.error?.message || 'Failed to delete task');
        }
    } catch (err) {
        console.error('Error deleting task:', err);
        alert("Error deleting task. Please try again.");
    }
}

function renderTasks() {
    const taskList = document.getElementById('taskList');
    if (!taskList) return;
    
    if (userData.tasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty-tasks">
                <i>📋</i>
                <h4>No tasks yet!</h4>
                <p>Start by adding your first task above</p>
            </div>
        `;
        return;
    }

    taskList.innerHTML = userData.tasks.map(task => `
        <div class="task-item">
            <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} 
                   onchange="toggleTask(${task.id})">
            <span class="task-text ${task.completed ? 'completed' : ''}">${task.text}</span>
            <button class="delete-task" onclick="deleteTask(${task.id})">×</button>
        </div>
    `).join('');
}

// ================= TIMER FUNCTIONS =================
function startTimer() {
    if (isTimerRunning) return;
    isTimerRunning = true;

    timerInterval = setInterval(() => {
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            isTimerRunning = false;
            
            if (isBreakTime) {
                alert("Break time's up! Ready for another session?");
                showNotification("Break Complete", "Ready for another session?");
                isBreakTime = false;
                timeLeft = userData.settings.pomodoroLength * 60;
            } else {
                alert("Pomodoro completed! Take a break.");
                showNotification("Pomodoro Complete", "Great job! Take a break.");
                sessionCount++;
                isBreakTime = true;
                timeLeft = userData.settings.breakLength * 60;
                
                // Save completed session
                saveCompletedSession();
            }
            
            playNotificationSound();
            updateTimerDisplay();
            updateSessionInfo();
            updateAnalytics();
        } else {
            timeLeft--;
            updateTimerDisplay();
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
}

function resetTimer() {
    pauseTimer();
    isBreakTime = false;
    timeLeft = userData.settings.pomodoroLength * 60;
    updateTimerDisplay();
    updateSessionInfo();
}

async function completeSession() {
    if (!currentUser) {
        alert("Please login to track your sessions!");
        return;
    }

    if (!isBreakTime) {
        sessionCount++;
        await saveCompletedSession();
    }
    
    resetTimer();
    updateAnalytics();
    updateSessionInfo();
}

async function saveCompletedSession() {
    if (!currentUser) return;
    
    const session = {
        id: Date.now(),
        date: new Date().toISOString().split('T')[0],
        timestamp: new Date().toISOString(),
        duration: userData.settings.pomodoroLength
    };
    
    userData.sessions.unshift(session);
    
    // Save to backend
    await saveSessionToBackend(session);
}

async function saveSessionToBackend(session) {
    try {
        const result = await makeAPICall('/session', {
            method: 'POST',
            body: JSON.stringify({
                user_id: currentUser.id,
                date: session.date,
                timestamp: session.timestamp,
                duration: session.duration
            })
        });
        
        if (!result.success) {
            console.error('Failed to save session to backend');
        }
    } catch (err) {
        console.error('Error saving session:', err);
    }
}

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const timeString = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    
    const timerDisplay = document.getElementById('timerDisplay');
    const fullTimerDisplay = document.getElementById('fullTimerDisplay');
    
    if (timerDisplay) timerDisplay.textContent = timeString;
    if (fullTimerDisplay) fullTimerDisplay.textContent = timeString;
    
    // Update page title with timer
    document.title = `${timeString} - ${isBreakTime ? 'Break' : 'Focus'} - Pomodoro App`;
}

function updateSessionInfo() {
    const currentSessionEl = document.getElementById('currentSession');
    const sessionsTodayEl = document.getElementById('sessionsToday');
    const timerModeEl = document.getElementById('timerMode');
    const totalFocusTimeEl = document.getElementById('totalFocusTime');
    
    if (currentSessionEl) currentSessionEl.textContent = currentSession;
    if (sessionsTodayEl) sessionsTodayEl.textContent = sessionCount;
    if (timerModeEl) timerModeEl.textContent = isBreakTime ? 'Break' : 'Work';
    
    const totalMinutes = sessionCount * userData.settings.pomodoroLength;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (totalFocusTimeEl) totalFocusTimeEl.textContent = `${hours}h ${mins}m`;
}

// ================= ANALYTICS FUNCTIONS =================
function updateAnalytics() {
    const today = new Date().toISOString().split('T')[0];
    const todaySessions = userData.sessions.filter(s => s.date === today);
    const completedTasks = userData.tasks.filter(t => t.completed);
    
    // Daily stats
    const dailyPomodorosEl = document.getElementById('dailyPomodoros');
    const tasksCompletedEl = document.getElementById('tasksCompleted');
    const focusTimeEl = document.getElementById('focusTime');
    const streakDaysEl = document.getElementById('streakDays');
    
    if (dailyPomodorosEl) dailyPomodorosEl.textContent = todaySessions.length;
    if (tasksCompletedEl) tasksCompletedEl.textContent = `${completedTasks.length}/${userData.tasks.length}`;
    
    const totalMinutes = todaySessions.length * userData.settings.pomodoroLength;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (focusTimeEl) focusTimeEl.textContent = `${hours}h ${mins}m`;
    
    // Streak calculation (simplified)
    if (streakDaysEl) streakDaysEl.textContent = calculateStreak();
    
    // Weekly stats
    updateWeeklyAnalytics();
    
    // Update progress bars
    updateProgressBars();
}

function calculateStreak() {
    // Simple streak calculation - days with at least 1 session
    const dates = [...new Set(userData.sessions.map(s => s.date))].sort().reverse();
    let streak = 0;
    
    for (let i = 0; i < dates.length; i++) {
        const date = new Date(dates[i]);
        const expectedDate = new Date();
        expectedDate.setDate(expectedDate.getDate() - i);
        
        if (dates[i] === expectedDate.toISOString().split('T')[0]) {
            streak++;
        } else {
            break;
        }
    }
    
    return streak;
}

function updateWeeklyAnalytics() {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const weeklySessions = userData.sessions.filter(s => new Date(s.date) >= weekAgo);
    const weeklyTasks = userData.tasks.filter(t => t.completed && t.created_at && new Date(t.created_at) >= weekAgo);
    
    const weeklyPomodorosEl = document.getElementById('weeklyPomodoros');
    const weeklyTasksEl = document.getElementById('weeklyTasks');
    const weeklyFocusTimeEl = document.getElementById('weeklyFocusTime');
    const avgDailySessionsEl = document.getElementById('avgDailySessions');
    
    if (weeklyPomodorosEl) weeklyPomodorosEl.textContent = weeklySessions.length;
    if (weeklyTasksEl) weeklyTasksEl.textContent = weeklyTasks.length;
    
    const totalMinutes = weeklySessions.length * userData.settings.pomodoroLength;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (weeklyFocusTimeEl) weeklyFocusTimeEl.textContent = `${hours}h ${mins}m`;
    
    const avgSessions = (weeklySessions.length / 7).toFixed(1);
    if (avgDailySessionsEl) avgDailySessionsEl.textContent = avgSessions;
}

// ================= QUOTE FUNCTIONS =================
function loadRandomQuote() {
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    const quoteTextEl = document.getElementById('quoteText');
    const quoteAuthorEl = document.getElementById('quoteAuthor');
    
    if (quoteTextEl) quoteTextEl.textContent = randomQuote.text;
    if (quoteAuthorEl) quoteAuthorEl.textContent = `- ${randomQuote.author}`;
}

// ================= CALENDAR FUNCTIONS =================
function generateCalendar() {
    const calendarGrid = document.getElementById('calendarGrid');
    const calendarTitle = document.getElementById('calendarTitle');
    
    if (!calendarGrid || !calendarTitle) return;
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    calendarTitle.textContent = new Date(year, month).toLocaleDateString('en-US', { 
        month: 'long', 
        year: 'numeric' 
    });
    
    calendarGrid.innerHTML = '';
    
    // Day headers
    const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    dayHeaders.forEach(day => {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day header';
        dayElement.textContent = day;
        calendarGrid.appendChild(dayElement);
    });
    
    // Get first day of month and number of days
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    
    // Empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day other-month';
        calendarGrid.appendChild(dayElement);
    }
    
    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        dayElement.textContent = day;
        
        // Highlight today
        if (year === today.getFullYear() && 
            month === today.getMonth() && 
            day === today.getDate()) {
            dayElement.classList.add('today');
        }
        
        // Add session indicators
        const dateStr = new Date(year, month, day).toISOString().split('T')[0];
        const daySessions = userData.sessions.filter(s => s.date === dateStr);
        if (daySessions.length > 0) {
            dayElement.classList.add('has-sessions');
            dayElement.setAttribute('title', `${daySessions.length} session(s)`);
        }
        
        calendarGrid.appendChild(dayElement);
    }
}

function previousMonth() {
    currentDate.setMonth(currentDate.getMonth() - 1);
    generateCalendar();
}

function nextMonth() {
    currentDate.setMonth(currentDate.getMonth() + 1);
    generateCalendar();
}

// ================= SETTINGS FUNCTIONS =================
async function saveSettings() {
    if (!currentUser) {
        alert("Please login to save settings!");
        return;
    }

    const pomodoroLengthEl = document.getElementById('pomodoroLength');
    const breakLengthEl = document.getElementById('breakLength');
    const dailyGoalEl = document.getElementById('dailyGoal');
    
    if (!pomodoroLengthEl || !breakLengthEl || !dailyGoalEl) {
        alert("Settings form elements not found!");
        return;
    }
    
    const pomodoroLength = parseInt(pomodoroLengthEl.value);
    const breakLength = parseInt(breakLengthEl.value);
    const dailyGoal = parseInt(dailyGoalEl.value);
    
    if (pomodoroLength < 15 || pomodoroLength > 60) {
        alert("Pomodoro length must be between 15 and 60 minutes!");
        return;
    }
    
    if (breakLength < 3 || breakLength > 15) {
        alert("Break length must be between 3 and 15 minutes!");
        return;
    }
    
    if (dailyGoal < 1 || dailyGoal > 20) {
        alert("Daily goal must be between 1 and 20 Pomodoros!");
        return;
    }

    try {
        const result = await makeAPICall(`/settings/${currentUser.id}`, {
            method: 'PUT',
            body: JSON.stringify({
                pomodoroLength,
                breakLength,
                dailyGoal
            })
        });

        if (result.success) {
            userData.settings = {
                pomodoroLength,
                breakLength,
                dailyGoal
            };
            
            // Reset timer with new duration if not currently running
            if (!isTimerRunning && !isBreakTime) {
                timeLeft = pomodoroLength * 60;
                updateTimerDisplay();
            }
            updateSessionInfo();
            updateAnalytics();
            
            alert('Settings saved successfully!');
        } else {
            alert(result.error?.message || 'Failed to save settings');
        }
    } catch (err) {
        console.error('Error saving settings:', err);
        alert("Error saving settings. Please try again.");
    }
}

// ================= DATA LOADING =================
async function loadUserData() {
    if (!currentUser) return;

    try {
        console.log('Loading user data for user ID:', currentUser.id);
        const result = await makeAPICall(`/dashboard/${currentUser.id}`);

        if (result.success) {
            const data = result.data;
            console.log('User data loaded:', data);
            
            // Update userData with backend data
            userData.tasks = data.tasks || [];
            userData.sessions = data.sessions || [];
            userData.settings = data.settings || { pomodoroLength: 25, breakLength: 5, dailyGoal: 8 };
            
            // Update UI
            renderTasks();
            updateAnalytics();
            updateSessionInfo();
            generateCalendar();
            
            // Load settings to form
            const pomodoroLengthEl = document.getElementById('pomodoroLength');
            const breakLengthEl = document.getElementById('breakLength');
            const dailyGoalEl = document.getElementById('dailyGoal');
            
            if (pomodoroLengthEl) pomodoroLengthEl.value = userData.settings.pomodoroLength || 25;
            if (breakLengthEl) breakLengthEl.value = userData.settings.breakLength || 5;
            if (dailyGoalEl) dailyGoalEl.value = userData.settings.dailyGoal || 8;
            
            // Update timer with user's settings if not currently running
            if (!isTimerRunning && !isBreakTime) {
                timeLeft = userData.settings.pomodoroLength * 60;
                updateTimerDisplay();
            }
            
            console.log('User data loaded successfully');
        } else {
            console.error('Failed to load user data:', result.error);
        }
    } catch (err) {
        console.error('Error loading user data:', err);
        // Continue with default data if backend is unreachable
    }
}

// ================= PROGRESS TRACKING =================
function updateProgressBars() {
    // Daily progress
    const dailyProgressBar = document.getElementById('dailyProgressBar');
    const dailyProgressText = document.getElementById('dailyProgressText');
    if (dailyProgressBar && dailyProgressText) {
        const progress = getDailyProgress();
        dailyProgressBar.style.width = `${Math.min(progress, 100)}%`;
        dailyProgressText.textContent = `${progress}%`;
    }
    
    // Task progress
    const taskProgressBar = document.getElementById('taskProgressBar');
    const taskProgressText = document.getElementById('taskProgressText');
    if (taskProgressBar && taskProgressText) {
        const progress = getTaskProgress();
        taskProgressBar.style.width = `${progress}%`;
        taskProgressText.textContent = `${progress}%`;
    }
}

function getTaskProgress() {
    const completed = userData.tasks.filter(t => t.completed).length;
    const total = userData.tasks.length;
    return total > 0 ? Math.round((completed / total) * 100) : 0;
}

function getDailyProgress() {
    const today = new Date().toISOString().split('T')[0];
    const todaySessions = userData.sessions.filter(s => s.date === today).length;
    const goal = userData.settings.dailyGoal;
    return goal > 0 ? Math.round((todaySessions / goal) * 100) : 0;
}

// ================= NOTIFICATION FUNCTIONS =================
function requestNotificationPermission() {
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then(function (permission) {
            console.log('Notification permission:', permission);
        });
    }
}

function showNotification(title, message) {
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, {
            body: message,
            icon: '/favicon.ico',
            badge: '/favicon.ico'
        });
    }
}

// ================= SOUND NOTIFICATIONS =================
function playNotificationSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
        console.log('Web Audio API not supported');
    }
}

// ================= KEYBOARD SHORTCUTS =================
document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + Enter to start/pause timer
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (isTimerRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    }
    
    // Ctrl/Cmd + R to reset timer (prevent default browser refresh)
    if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
        e.preventDefault();
        resetTimer();
    }
    
    // Escape to close modals
    if (e.key === 'Escape') {
        const openModals = document.querySelectorAll('.modal[style*="block"]');
        openModals.forEach(modal => {
            modal.style.display = 'none';
        });
    }
});

// ================= THEME SUPPORT =================
function toggleTheme() {
    const body = document.body;
    const currentTheme = body.classList.contains('dark-theme') ? 'dark' : 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    body.classList.toggle('dark-theme', newTheme === 'dark');
    localStorage.setItem('theme', newTheme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.classList.toggle('dark-theme', savedTheme === 'dark');
}

// ================= EXPORT/IMPORT DATA =================
function exportData() {
    if (!currentUser) {
        alert('Please login to export data');
        return;
    }
    
    const dataToExport = {
        userData: userData,
        exportDate: new Date().toISOString(),
        version: '1.0'
    };
    
    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], {
        type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pomodoro-data-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedData = JSON.parse(e.target.result);
            if (importedData.userData) {
                userData = { ...userData, ...importedData.userData };
                renderTasks();
                updateAnalytics();
                generateCalendar();
                alert('Data imported successfully!');
            }
        } catch (error) {
            alert('Error importing data. Please check the file format.');
            console.error('Import error:', error);
        }
    };
    reader.readAsText(file);
}

// ================= UTILITY FUNCTIONS =================
function formatTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// ================= LOCAL STORAGE BACKUP =================
function saveToLocalStorage() {
    if (currentUser) {
        localStorage.setItem(`userData_${currentUser.id}`, JSON.stringify(userData));
    }
}

function loadFromLocalStorage() {
    if (currentUser) {
        const saved = localStorage.getItem(`userData_${currentUser.id}`);
        if (saved) {
            try {
                const parsedData = JSON.parse(saved);
                userData = { ...userData, ...parsedData };
                return true;
            } catch (e) {
                console.error('Error parsing saved data:', e);
            }
        }
    }
    return false;
}

// ================= GLOBAL FUNCTION EXPORTS =================
// Make functions globally available for HTML onclick handlers
window.openModal = openModal;
window.closeModal = closeModal;
window.logout = logout;
window.addTask = addTask;
window.toggleTask = toggleTask;
window.deleteTask = deleteTask;
window.startTimer = startTimer;
window.pauseTimer = pauseTimer;
window.resetTimer = resetTimer;
window.completeSession = completeSession;
window.saveSettings = saveSettings;
window.previousMonth = previousMonth;
window.nextMonth = nextMonth;
window.loadRandomQuote = loadRandomQuote;
window.switchPage = switchPage;
window.toggleTheme = toggleTheme;
window.exportData = exportData;
window.importData = importData;

// ================= INITIALIZATION HELPERS =================
// Load theme on initialization
document.addEventListener('DOMContentLoaded', function() {
    loadTheme();
});

// Request notification permission on app load
setTimeout(requestNotificationPermission, 2000);

// Save data periodically
setInterval(() => {
    if (currentUser) {
        saveToLocalStorage();
    }
}, 30000); // Save every 30 seconds

// ================= ERROR HANDLING =================
window.addEventListener('error', function(e) {
    console.error('Global error:', e.error);
});

window.addEventListener('unhandledrejection', function(e) {
    console.error('Unhandled promise rejection:', e.reason);
});

// ================= CONNECTION STATUS MONITORING =================
window.addEventListener('online', function() {
    console.log('Connection restored');
    // You could add a notification here
});

window.addEventListener('offline', function() {
    console.log('Connection lost');
    // You could add a notification here
});

// ================= PAGE VISIBILITY HANDLING =================
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        // Page is hidden, might want to pause timer notifications
        console.log('Page hidden');
    } else {
        // Page is visible again
        console.log('Page visible');
        // Update displays in case data changed
        updateTimerDisplay();
        updateSessionInfo();
    }
});

console.log('Pomodoro App JavaScript loaded successfully!');