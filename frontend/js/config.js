// ================= GLOBAL CONFIGURATION =================
const CONFIG = {
    API_URL: "https://productivity-backend-23275-dgfbhch0e6dng6dh.southindia-01.azurewebsites.net",
    DEFAULT_POMODORO_LENGTH: 25,
    DEFAULT_BREAK_LENGTH: 5,
    DEFAULT_DAILY_GOAL: 8,
    NOTIFICATION_DURATION: 5000,
    AUTO_SAVE_INTERVAL: 30000
};

// ================= GLOBAL STATE =================
let currentUser = null;
let userData = {
    user: null,
    tasks: [],
    sessions: [],
    events: [],
    settings: {
        pomodoroLength: CONFIG.DEFAULT_POMODORO_LENGTH,
        breakLength: CONFIG.DEFAULT_BREAK_LENGTH,
        dailyGoal: CONFIG.DEFAULT_DAILY_GOAL
    }
};

// Timer state
let timerInterval;
let timeLeft = CONFIG.DEFAULT_POMODORO_LENGTH * 60;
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

// DOM Elements cache
const DOM = {
    loadingScreen: null,
    appContainer: null,
    sidebar: null,
    taskList: null,
    timerDisplay: null,
    fullTimerDisplay: null,
    init() {
        this.loadingScreen = document.getElementById('loadingScreen');
        this.appContainer = document.getElementById('appContainer');
        this.sidebar = document.getElementById('sidebar');
        this.taskList = document.getElementById('taskList');
        this.timerDisplay = document.getElementById('timerDisplay');
        this.fullTimerDisplay = document.getElementById('fullTimerDisplay');
    }
};

// Add API_BASE_URL for compatibility
const API_BASE_URL = CONFIG.API_URL;

// Helper function
function loadRandomQuote() {
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    const quoteTextEl = document.getElementById('quoteText');
    const quoteAuthorEl = document.getElementById('quoteAuthor');
    
    if (quoteTextEl) quoteTextEl.textContent = randomQuote.text;
    if (quoteAuthorEl) quoteAuthorEl.textContent = `- ${randomQuote.author}`;
}

window.loadRandomQuote = loadRandomQuote;
