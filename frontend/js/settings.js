// ================= SETTINGS FUNCTIONS =================

console.log('🔧 Settings module loading...');

// Initialize settings when the module loads
function initializeSettings() {
    console.log('🔧 Initializing settings module...');
    
    // Wait a bit for DOM to be fully ready
    const settingsForm = document.getElementById('settingsForm');
    if (!settingsForm) {
        console.warn('⚠️ Settings form not found, will retry in 500ms...');
        setTimeout(initializeSettings, 500);
        return;
    }
    
    loadSettingsForm();
    setupSettingsHandlers();
    initializeTheme();
    
    console.log('✅ Settings module initialized successfully');
}

async function saveSettings() {
    console.log('💾 saveSettings called');
    console.log('Current user:', currentUser);
    console.log('User data:', userData);
    
    if (!currentUser) {
        console.error('❌ No current user found!');
        alert("Please login to save settings!");
        return;
    }

    const pomodoroLengthEl = document.getElementById('pomodoroLength');
    const breakLengthEl = document.getElementById('breakLength');
    const dailyGoalEl = document.getElementById('dailyGoal');
    
    if (!pomodoroLengthEl || !breakLengthEl || !dailyGoalEl) {
        console.error('❌ Settings form elements not found!');
        console.log('pomodoroLength:', pomodoroLengthEl);
        console.log('breakLength:', breakLengthEl);
        console.log('dailyGoal:', dailyGoalEl);
        alert("Settings form elements not found!");
        return;
    }
    
    const pomodoroLength = parseInt(pomodoroLengthEl.value);
    const breakLength = parseInt(breakLengthEl.value);
    const dailyGoal = parseInt(dailyGoalEl.value);
    
    console.log('📝 Saving settings:', { pomodoroLength, breakLength, dailyGoal });
    
    // Validate inputs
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
        console.log('🌐 Making API call to save settings...');
        console.log('API URL:', `${API_URL}/settings/${currentUser.id}`);
        
        const result = await makeAPICall(`/settings/${currentUser.id}`, {
            method: 'PUT',
            body: JSON.stringify({
                pomodoroLength,
                breakLength,
                dailyGoal
            })
        });

        console.log('📥 Server response:', result);

        if (result.success) {
            // Update local userData
            if (!userData.settings) {
                userData.settings = {};
            }
            
            userData.settings.pomodoroLength = pomodoroLength;
            userData.settings.breakLength = breakLength;
            userData.settings.dailyGoal = dailyGoal;
            
            console.log('✅ Local userData updated:', userData.settings);
            
            // Reset timer with new duration if not currently running
            if (typeof isTimerRunning !== 'undefined' && !isTimerRunning && typeof isBreakTime !== 'undefined' && !isBreakTime) {
                if (typeof timeLeft !== 'undefined') {
                    window.timeLeft = pomodoroLength * 60;
                    console.log('⏱️ Timer reset to:', window.timeLeft);
                }
                if (typeof updateTimerDisplay === 'function') {
                    updateTimerDisplay();
                }
            }
            
            if (typeof updateSessionInfo === 'function') updateSessionInfo();
            if (typeof updateAnalytics === 'function') updateAnalytics();
            
            alert('✅ Settings saved successfully!');
            console.log('✅ Settings saved:', userData.settings);
        } else {
            console.error('❌ Server returned error:', result.error);
            alert(result.error?.message || 'Failed to save settings');
        }
    } catch (err) {
        console.error('❌ Error saving settings:', err);
        console.error('Error details:', err.message);
        console.error('Error stack:', err.stack);
        alert("Error saving settings. Please try again.");
    }
}

async function loadSettingsForm() {
    console.log('📂 Loading settings form...');
    console.log('Current user:', currentUser);
    console.log('User data:', userData);
    
    const pomodoroLengthEl = document.getElementById('pomodoroLength');
    const breakLengthEl = document.getElementById('breakLength');
    const dailyGoalEl = document.getElementById('dailyGoal');
    
    if (!pomodoroLengthEl || !breakLengthEl || !dailyGoalEl) {
        console.warn('⚠️ Settings form elements not found yet');
        console.log('pomodoroLength element:', pomodoroLengthEl);
        console.log('breakLength element:', breakLengthEl);
        console.log('dailyGoal element:', dailyGoalEl);
        return;
    }
    
    // If we don't have settings in userData, fetch them from the server
    if (!userData.settings || !userData.settings.pomodoroLength) {
        console.log('⚠️ No settings in userData, fetching from server...');
        
        if (currentUser && currentUser.id) {
            try {
                const result = await makeAPICall(`/settings/${currentUser.id}`, {
                    method: 'GET'
                });
                
                console.log('📥 Settings fetched from server:', result);
                
                if (result.success && result.data && result.data.settings) {
                    userData.settings = result.data.settings;
                    console.log('✅ Settings loaded from server:', userData.settings);
                } else {
                    console.warn('⚠️ No settings returned, using defaults');
                    userData.settings = {
                        pomodoroLength: CONFIG.DEFAULT_POMODORO_LENGTH,
                        breakLength: CONFIG.DEFAULT_BREAK_LENGTH,
                        dailyGoal: CONFIG.DEFAULT_DAILY_GOAL
                    };
                }
            } catch (err) {
                console.error('❌ Error fetching settings:', err);
                // Use defaults if fetch fails
                userData.settings = {
                    pomodoroLength: CONFIG.DEFAULT_POMODORO_LENGTH,
                    breakLength: CONFIG.DEFAULT_BREAK_LENGTH,
                    dailyGoal: CONFIG.DEFAULT_DAILY_GOAL
                };
            }
        }
    }
    
    // Load values from userData or use defaults
    const settings = userData.settings || {};
    
    const pomodoroValue = settings.pomodoroLength || CONFIG.DEFAULT_POMODORO_LENGTH;
    const breakValue = settings.breakLength || CONFIG.DEFAULT_BREAK_LENGTH;
    const goalValue = settings.dailyGoal || CONFIG.DEFAULT_DAILY_GOAL;
    
    pomodoroLengthEl.value = pomodoroValue;
    breakLengthEl.value = breakValue;
    dailyGoalEl.value = goalValue;
    
    console.log('✅ Settings loaded into form:', {
        pomodoro: pomodoroValue,
        break: breakValue,
        goal: goalValue
    });
}

// Settings change handlers
function setupSettingsHandlers() {
    const settingsForm = document.getElementById('settingsForm');
    if (!settingsForm) {
        console.warn('⚠️ Settings form not found');
        return;
    }
    
    console.log('🎯 Setting up settings handlers...');
    
    // Add change listeners for immediate feedback
    const inputs = settingsForm.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.addEventListener('change', function() {
            console.log('Input changed:', this.id, '=', this.value);
            validateSettingInput(this);
        });
    });
    
    console.log('✅ Settings handlers setup complete');
}

function validateSettingInput(input) {
    const value = parseInt(input.value);
    let isValid = true;
    let message = '';
    
    switch(input.id) {
        case 'pomodoroLength':
            isValid = value >= 15 && value <= 60;
            message = 'Must be between 15-60 minutes';
            break;
        case 'breakLength':
            isValid = value >= 3 && value <= 30;
            message = 'Must be between 3-30 minutes';
            break;
        case 'dailyGoal':
            isValid = value >= 1 && value <= 50;
            message = 'Must be between 1-50 sessions';
            break;
    }
    
    if (!isValid) {
        input.style.borderColor = '#ff4757';
        showInputError(input, message);
    } else {
        input.style.borderColor = '#1e90ff';
        hideInputError(input);
    }
    
    return isValid;
}

function showInputError(input, message) {
    let errorEl = input.parentNode.querySelector('.input-error');
    if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'input-error';
        errorEl.style.color = '#ff4757';
        errorEl.style.fontSize = '0.85rem';
        errorEl.style.marginTop = '5px';
        input.parentNode.appendChild(errorEl);
    }
    errorEl.textContent = message;
}

function hideInputError(input) {
    const errorEl = input.parentNode.querySelector('.input-error');
    if (errorEl) {
        errorEl.remove();
    }
}

// Theme settings
function applyTheme(theme) {
    document.body.className = theme === 'dark' ? 'dark-theme' : '';
    localStorage.setItem('theme', theme);
    
    if (currentUser && typeof saveAdvancedSettings === 'function') {
        saveAdvancedSettings({ theme });
    }
}

function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    applyTheme(savedTheme);
    console.log('🎨 Theme initialized:', savedTheme);
}

// Make settings functions globally available
window.saveSettings = saveSettings;
window.loadSettingsForm = loadSettingsForm;
window.initializeSettings = initializeSettings;
window.applyTheme = applyTheme;
window.validateSettingInput = validateSettingInput;

console.log('✅ Settings module loaded successfully!');
console.log('Available functions:', {
    saveSettings: typeof saveSettings,
    loadSettingsForm: typeof loadSettingsForm,
    initializeSettings: typeof initializeSettings,
    applyTheme: typeof applyTheme
});