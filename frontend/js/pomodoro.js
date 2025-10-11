// ================= POMODORO TIMER FUNCTIONS =================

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
    const timeString = formatTimerDisplay(timeLeft);
    
    const timerDisplay = document.getElementById('timerDisplay');
    const fullTimerDisplay = document.getElementById('fullTimerDisplay');
    
    if (timerDisplay) timerDisplay.textContent = timeString;
    if (fullTimerDisplay) fullTimerDisplay.textContent = timeString;
    
    // Update page title with timer
    document.title = `${timeString} - ${isBreakTime ? 'Break' : 'Focus'} - Trackly`;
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

// Enhanced pomodoro functions for future features
function setTimerMode(mode, duration) {
    pauseTimer();
    
    switch(mode) {
        case 'work':
            isBreakTime = false;
            timeLeft = (duration || userData.settings.pomodoroLength) * 60;
            break;
        case 'shortBreak':
            isBreakTime = true;
            timeLeft = (duration || userData.settings.breakLength) * 60;
            break;
        case 'longBreak':
            isBreakTime = true;
            timeLeft = (duration || (userData.settings.breakLength * 3)) * 60;
            break;
    }
    
    updateTimerDisplay();
    updateSessionInfo();
}

function getTimerState() {
    return {
        isRunning: isTimerRunning,
        timeLeft: timeLeft,
        mode: isBreakTime ? 'break' : 'work',
        sessionCount: sessionCount,
        currentSession: currentSession
    };
}

// Timer statistics
function getTimerStats() {
    const today = new Date().toISOString().split('T')[0];
    const todaySessions = userData.sessions.filter(s => s.date === today);
    
    const totalMinutes = todaySessions.reduce((sum, session) => sum + session.duration, 0);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    
    return {
        sessionsToday: todaySessions.length,
        totalFocusTime: `${hours}h ${mins}m`,
        totalMinutes: totalMinutes,
        averageSessionLength: todaySessions.length > 0 ? Math.round(totalMinutes / todaySessions.length) : 0,
        goalProgress: userData.settings.dailyGoal > 0 ? Math.round((todaySessions.length / userData.settings.dailyGoal) * 100) : 0
    };
}

// Auto-start features (for future implementation)
function enableAutoStartBreaks(enabled) {
    userData.settings.autoStartBreaks = enabled;
    // Save to backend when settings are updated
}

function enableAutoStartSessions(enabled) {
    userData.settings.autoStartSessions = enabled;
    // Save to backend when settings are updated
}

// Timer presets for different work styles
const TIMER_PRESETS = {
    classic: { work: 25, shortBreak: 5, longBreak: 15 },
    extended: { work: 45, shortBreak: 10, longBreak: 30 },
    sprint: { work: 15, shortBreak: 3, longBreak: 15 },
    custom: { work: 25, shortBreak: 5, longBreak: 15 } // User defined
};

function applyTimerPreset(presetName) {
    const preset = TIMER_PRESETS[presetName];
    if (!preset) return;
    
    userData.settings.pomodoroLength = preset.work;
    userData.settings.breakLength = preset.shortBreak;
    userData.settings.longBreakLength = preset.longBreak;
    
    // Reset timer with new settings if not running
    if (!isTimerRunning && !isBreakTime) {
        timeLeft = preset.work * 60;
        updateTimerDisplay();
    }
    
    // Update settings form if elements exist
    const pomodoroLengthEl = document.getElementById('pomodoroLength');
    const breakLengthEl = document.getElementById('breakLength');
    
    if (pomodoroLengthEl) pomodoroLengthEl.value = preset.work;
    if (breakLengthEl) breakLengthEl.value = preset.shortBreak;
}

// Keyboard shortcuts for timer control
function setupTimerKeyboardShortcuts() {
    document.addEventListener('keydown', function(e) {
        // Only handle shortcuts if not typing in an input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        
        // Spacebar to start/pause timer
        if (e.code === 'Space') {
            e.preventDefault();
            if (isTimerRunning) {
                pauseTimer();
            } else {
                startTimer();
            }
        }
        
        // R key to reset timer
        if (e.code === 'KeyR') {
            e.preventDefault();
            resetTimer();
        }
        
        // C key to complete session
        if (e.code === 'KeyC') {
            e.preventDefault();
            completeSession();
        }
    });
}

// Initialize timer on app load
function initializeTimer() {
    updateTimerDisplay();
    updateSessionInfo();
    setupTimerKeyboardShortcuts();
}

// Make timer functions globally available
window.startTimer = startTimer;
window.pauseTimer = pauseTimer;
window.resetTimer = resetTimer;
window.completeSession = completeSession;