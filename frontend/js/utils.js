// ================= UTILITY FUNCTIONS =================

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
        console.log(`Making API call to: ${CONFIG.API_URL}${endpoint}`);
        const response = await fetch(`${CONFIG.API_URL}${endpoint}`, finalOptions);
        
        const data = await response.json();
        
        if (!response.ok) {
            console.error(`API error ${response.status}:`, data);
            return { success: false, error: { message: data.error || `HTTP ${response.status}` } };
        }
        
        return { success: true, data };
    } catch (error) {
        console.error(`API call failed for ${endpoint}:`, error);
        
        if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
            showConnectionError();
        }
        
        return { success: false, error: { message: error.message || 'Connection failed' } };
    }
}

async function testBackendConnection() {
    try {
        console.log('Testing backend connection...');
        const response = await fetch(`${CONFIG.API_URL}/health`, {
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
    
    setTimeout(() => {
        if (errorDiv.parentElement) {
            errorDiv.remove();
        }
    }, 10000);
}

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

function formatTimerDisplay(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

function openModal(modalId) {
    console.log('Opening modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        const firstInput = modal.querySelector('input');
        if (firstInput) firstInput.focus();
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
    }
}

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
    
    // Load Eisenhower Matrix when page is opened
    if (pageName === 'eisenhower' && typeof loadEisenhowerMatrix === 'function') {
        loadEisenhowerMatrix();
    }
}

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
    a.download = `trackly-data-${new Date().toISOString().split('T')[0]}.json`;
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
                if (typeof renderTasks === 'function') renderTasks();
                if (typeof updateAnalytics === 'function') updateAnalytics();
                if (typeof generateCalendar === 'function') generateCalendar();
                alert('Data imported successfully!');
            }
        } catch (error) {
            alert('Error importing data. Please check the file format.');
            console.error('Import error:', error);
        }
    };
    reader.readAsText(file);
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

function calculateStreak() {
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

window.openModal = openModal;
window.closeModal = closeModal;
window.switchPage = switchPage;
window.toggleTheme = toggleTheme;
window.exportData = exportData;
window.importData = importData;