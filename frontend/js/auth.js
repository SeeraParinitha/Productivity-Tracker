// ================= AUTHENTICATION FUNCTIONS (FIXED) =================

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
        
        console.log('📥 Login response:', result);
        
        if (result.success && result.data) {
            const data = result.data;
            
            // CRITICAL: Ensure userId is an integer
            const userId = parseInt(data.userId, 10);
            
            currentUser = { 
                id: userId,
                email: data.user.email, 
                full_name: data.user.full_name 
            };
            
            localStorage.setItem('userId', userId.toString());
            localStorage.setItem('userEmail', data.user.email);
            localStorage.setItem('userName', data.user.full_name);
            localStorage.setItem('isLoggedIn', 'true');
            
            console.log('✅ User logged in with ID:', userId, 'Type:', typeof userId);
            
            closeModal('loginModal');
            showUserLoggedIn();
            await loadUserData();
            
            // Initialize all modules after login
            if (typeof initHabits === 'function') {
                initHabits();
            }
            
            if (typeof initJournal === 'function') {
                initJournal();
            }
            
            if (typeof initTasks === 'function') {
                initTasks();
            }
            
            // Load settings after login
            if (typeof loadSettingsForm === 'function') {
                loadSettingsForm();
            }
            
            document.getElementById('loginForm').reset();
            showSuccess('Welcome back! Login successful.');
            console.log('✅ Login successful');
        } else {
            alert(result.error?.message || 'Login failed');
        }
    } catch (err) {
        console.error('❌ Login error:', err);
        alert("Error connecting to server. Please check if the backend is running.");
    } finally {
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

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        alert("Please enter a valid email address!");
        return;
    }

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
        
        console.log('📥 Signup response:', result);
        
        if (result.success) {
            alert("Signup successful! Please login with your credentials.");
            closeModal('signupModal');
            openModal('loginModal');
            
            const loginEmail = document.getElementById('loginEmail');
            if (loginEmail) loginEmail.value = email;
            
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
        console.error('❌ Signup error:', err);
        alert("Error connecting to server. Please check if the backend is running.");
    } finally {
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
    console.log('🚪 Logging out user...');
    
    // Clear user object
    currentUser = null;
    
    // Clear localStorage
    localStorage.removeItem('userId');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    localStorage.removeItem('isLoggedIn');
    
    // Update UI
    const authButtons = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');
    
    if (authButtons) authButtons.style.display = 'flex';
    if (userMenu) userMenu.style.display = 'none';
    
    // Clear user data
    userData = { 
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
    
    // Clear habits module
    if (typeof clearHabits === 'function') {
        console.log('Clearing habits...');
        clearHabits();
    }
    
    // Clear tasks module
    if (typeof clearTasks === 'function') {
        console.log('Clearing tasks...');
        clearTasks();
    }
    
    // Clear journal module
    if (typeof clearJournal === 'function') {
        console.log('Clearing journal...');
        clearJournal();
    }
    
    // Clear calendar module
    if (typeof clearCalendar === 'function') {
        console.log('Clearing calendar...');
        clearCalendar();
    }
    
    // Reset UI components
    if (typeof renderTasks === 'function') renderTasks();
    if (typeof updateAnalytics === 'function') updateAnalytics();
    if (typeof resetTimer === 'function') resetTimer();
    
    // Redirect to dashboard
    if (typeof switchPage === 'function') {
        switchPage('dashboard');
    }
    
    // Show logout message
    showSuccess('Logged out successfully!');
    
    console.log('✅ Logout complete');
}

async function loadUserData() {
    if (!currentUser) return;

    try {
        console.log('📊 Loading user data for user ID:', currentUser.id);
        const result = await makeAPICall(`/dashboard/${currentUser.id}`);

        console.log('📥 Dashboard response:', result);

        if (result.success && result.data) {
            const data = result.data;
            
            userData.user = {
                id: currentUser.id,
                email: currentUser.email,
                full_name: currentUser.full_name
            };
            
            userData.tasks = data.tasks || [];
            userData.sessions = data.sessions || [];
            userData.events = [];
            
            // FIXED: Handle settings from new response format
            userData.settings = data.settings || { 
                pomodoroLength: CONFIG.DEFAULT_POMODORO_LENGTH, 
                breakLength: CONFIG.DEFAULT_BREAK_LENGTH, 
                dailyGoal: CONFIG.DEFAULT_DAILY_GOAL 
            };
            
            console.log('✅ Settings loaded:', userData.settings);
            
            if (typeof renderTasks === 'function') renderTasks();
            if (typeof updateAnalytics === 'function') updateAnalytics();
            if (typeof updateSessionInfo === 'function') updateSessionInfo();
            
            if (typeof loadUserEvents === 'function') {
                await loadUserEvents();
            }
            
            if (typeof generateCalendar === 'function') {
                generateCalendar();
            }
            
            // Load settings into form if on profile page
            if (typeof loadSettingsForm === 'function') {
                loadSettingsForm();
            }
            
            console.log('✅ User data loaded successfully');
        } else {
            console.error('❌ Failed to load dashboard data:', result.error);
        }
    } catch (err) {
        console.error('❌ Error loading user data:', err);
    }
}

function checkExistingLogin() {
    const userId = localStorage.getItem('userId');
    const userEmail = localStorage.getItem('userEmail');
    const userName = localStorage.getItem('userName');
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    
    if (userId && userEmail && userName && isLoggedIn === 'true') {
        // CRITICAL: Parse as integer
        currentUser = {
            id: parseInt(userId, 10),
            email: userEmail,
            full_name: userName
        };
        
        console.log('✅ Found existing login. User ID:', currentUser.id, 'Type:', typeof currentUser.id);
        showUserLoggedIn();
        loadUserData();
        
        // Initialize modules on page load if user is logged in
        if (typeof initHabits === 'function') {
            initHabits();
        }
        
        if (typeof initJournal === 'function') {
            initJournal();
        }
        
        if (typeof initTasks === 'function') {
            initTasks();
        }
        
        if (typeof initializeSettings === 'function') {
            initializeSettings();
        }
    } else {
        console.log('⚠️ No existing login found');
    }
}

function setupAuthEventListeners() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
        console.log('✅ Login form listener attached');
    } else {
        console.warn('⚠️ Login form not found');
    }
    
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
        console.log('✅ Signup form listener attached');
    } else {
        console.warn('⚠️ Signup form not found');
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Helper function for success messages
function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'notification success';
    successDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: white; padding: 15px 20px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 1000; animation: slideIn 0.3s ease;';
    successDiv.textContent = message;
    document.body.appendChild(successDiv);
    
    setTimeout(() => {
        successDiv.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => successDiv.remove(), 300);
    }, 3000);
}

// Helper function for error messages
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'notification error';
    errorDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #ef4444; color: white; padding: 15px 20px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 1000; animation: slideIn 0.3s ease;';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        errorDiv.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => errorDiv.remove(), 300);
    }, 3000);
}

// Make functions globally accessible
window.logout = logout;
window.checkExistingLogin = checkExistingLogin;
window.setupAuthEventListeners = setupAuthEventListeners;
window.showSuccess = showSuccess;
window.showError = showError;

console.log('✅ Auth module loaded');