// Habits functionality - Monthly Tracker
let currentUserId = null;
let habitsData = [];
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();

// Initialize habits when page loads
function initHabits() {
    // Get user ID from localStorage (matches what auth.js saves)
    currentUserId = parseInt(localStorage.getItem('userId'), 10);
    
    if (!currentUserId) {
        console.log('No user logged in for habits');
        renderEmptyHabits();
        return;
    }
    
    loadHabitsFromDB();
}

// Render empty state when not logged in
function renderEmptyHabits() {
    const habitList = document.getElementById('habitList');
    if (!habitList) return;
    
    habitList.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; color: #666;">
            <div style="font-size: 48px; margin-bottom: 20px;">🔒</div>
            <h3 style="color: #1e90ff; margin-bottom: 10px;">Please Log In</h3>
            <p>You need to be logged in to track your habits</p>
        </div>
    `;
}

// Get days in current month
function getDaysInMonth(month, year) {
    return new Date(year, month + 1, 0).getDate();
}

// Get month name
function getMonthName(month) {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
                    'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month];
}

// Load habits from database
async function loadHabitsFromDB() {
    if (!currentUserId) {
        renderEmptyHabits();
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/habits/${currentUserId}`);
        const data = await response.json();
        
        if (response.ok) {
            habitsData = await Promise.all(data.habits.map(async (habit) => {
                // Load habit logs for this habit for current month
                const logsResponse = await fetch(`${API_URL}/habit-logs/${habit.id}?month=${currentMonth + 1}&year=${currentYear}`);
                const logsData = await logsResponse.json();
                
                // Convert logs to completedDays format
                const completedDays = {};
                if (logsData.logs) {
                    logsData.logs.forEach(log => {
                        if (log.completed) {
                            const logDate = new Date(log.log_date);
                            const dayOfMonth = logDate.getDate();
                            completedDays[dayOfMonth] = true;
                        }
                    });
                }
                
                return {
                    id: habit.id,
                    name: habit.habit_name,
                    frequency: habit.frequency || 'monthly',
                    completedDays: completedDays
                };
            }));
            
            renderHabitTracker();
        } else {
            console.error('Failed to load habits:', data.error);
            renderEmptyHabits();
        }
    } catch (err) {
        console.error('Error loading habits:', err);
        showError('Failed to load habits');
        renderEmptyHabits();
    }
}

// Add new habit
async function addHabit() {
    if (!currentUserId || isNaN(currentUserId)) {
        showError('Please log in to add habits');
        return;
    }
    
    const habitInput = document.getElementById('habitInput');
    
    if (!habitInput || !habitInput.value.trim()) {
        showError('Please enter a habit name');
        return;
    }
    
    console.log('Adding habit:', habitInput.value.trim());
    
    try {
        const response = await fetch(`${API_URL}/habit`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                user_id: currentUserId,
                habit_name: habitInput.value.trim()
                // No frequency needed - server sets it to 'monthly'
            })
        });
        
        const data = await response.json();
        console.log('Add habit response:', data);
        
        if (response.ok && data.habitId) {
            habitsData.push({
                id: data.habitId,
                name: habitInput.value.trim(),
                frequency: 'monthly',
                completedDays: {}
            });
            
            habitInput.value = '';
            renderHabitTracker();
            showSuccess('Habit added successfully!');
        } else {
            showError(data.error || 'Failed to add habit');
        }
    } catch (err) {
        console.error('Error adding habit:', err);
        showError('Failed to add habit: ' + err.message);
    }
}

// Delete habit
async function deleteHabit(habitId) {
    if (!currentUserId) {
        showError('Please log in first');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this habit?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/habit/${habitId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            habitsData = habitsData.filter(h => h.id !== habitId);
            renderHabitTracker();
            showSuccess('Habit deleted successfully!');
        } else {
            showError('Failed to delete habit');
        }
    } catch (err) {
        console.error('Error deleting habit:', err);
        showError('Failed to delete habit');
    }
}

// Toggle day completion
async function toggleHabitDay(habitId, dayNumber) {
    if (!currentUserId) {
        showError('Please log in first');
        return;
    }
    
    const habit = habitsData.find(h => h.id === habitId);
    if (!habit) return;
    
    const isCurrentlyCompleted = habit.completedDays[dayNumber];
    
    // Calculate the log date for this day number
    const logDate = new Date(currentYear, currentMonth, dayNumber);
    const formattedDate = logDate.toISOString().split('T')[0];
    
    try {
        if (!isCurrentlyCompleted) {
            // Add a new log
            const response = await fetch(`${API_URL}/habit-log`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    habit_id: habitId,
                    user_id: currentUserId,
                    log_date: formattedDate,
                    completed: true
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                habit.completedDays[dayNumber] = true;
                renderHabitTracker();
                showSuccess('Day marked complete!');
            } else {
                if (data.error === 'Habit already logged for this date') {
                    habit.completedDays[dayNumber] = true;
                    renderHabitTracker();
                } else {
                    showError('Failed to log habit');
                }
            }
        } else {
            // Remove the log
            const response = await fetch(`${API_URL}/habit-log/${habitId}/${formattedDate}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                delete habit.completedDays[dayNumber];
                renderHabitTracker();
                showSuccess('Day unmarked');
            } else {
                showError('Failed to update habit log');
            }
        }
    } catch (err) {
        console.error('Error toggling day:', err);
        showError('Failed to update habit log');
    }
}

// Get color style based on completion
function getColorStyle(isCompleted, dayNumber) {
    if (!isCompleted) return 'white';
    
    const today = new Date();
    const isCurrentMonth = currentMonth === today.getMonth() && currentYear === today.getFullYear();
    const isPastDay = !isCurrentMonth || dayNumber <= today.getDate();
    
    // Gradient from light to dark blue
    return isPastDay ? '#3b82f6' : '#60a5fa';
}

// Previous month
function previousMonth() {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    loadHabitsFromDB();
}

// Next month
function nextMonth() {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    loadHabitsFromDB();
}

// Go to current month
function goToCurrentMonth() {
    currentMonth = new Date().getMonth();
    currentYear = new Date().getFullYear();
    loadHabitsFromDB();
}

// Render habit tracker
function renderHabitTracker() {
    const habitList = document.getElementById('habitList');
    if (!habitList) return;
    
    if (!currentUserId) {
        renderEmptyHabits();
        return;
    }
    
    if (habitsData.length === 0) {
        habitList.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #666;">
                <p style="font-size: 18px; margin-bottom: 10px;">No habits yet!</p>
                <p>Add your first habit above to start tracking</p>
            </div>
        `;
        return;
    }
    
    const daysInMonth = getDaysInMonth(currentMonth, currentYear);
    const monthName = getMonthName(currentMonth);
    const today = new Date();
    const isCurrentMonth = currentMonth === today.getMonth() && currentYear === today.getFullYear();
    
    // Create table with month navigation
    let html = `
        <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; background: #f0f9ff; padding: 15px; border-radius: 10px;">
            <button onclick="previousMonth()" style="padding: 8px 16px; background: #1e90ff; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;">
                ← Previous
            </button>
            <div style="text-align: center;">
                <h3 style="color: #1e90ff; margin: 0; font-size: 24px;">${monthName} ${currentYear}</h3>
                <p style="color: #666; margin: 5px 0 0 0; font-size: 14px;">${daysInMonth} days</p>
            </div>
            <div>
                <button onclick="goToCurrentMonth()" style="padding: 8px 16px; background: #6366f1; color: white; border: none; border-radius: 8px; cursor: pointer; margin-right: 8px; font-weight: 600;">
                    Today
                </button>
                <button onclick="nextMonth()" style="padding: 8px 16px; background: #1e90ff; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;">
                    Next →
                </button>
            </div>
        </div>
        <div style="overflow-x: auto; background: white; border: 2px solid #ddd; border-radius: 10px;">
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="border-bottom: 2px solid #ddd; background: #f9fafb;">
                        <th style="text-align: left; padding: 16px; font-weight: 600; color: #374151; border-right: 2px solid #ddd; min-width: 150px;">HABIT</th>
    `;
    
    // Add day headers with numbers
    for (let i = 1; i <= daysInMonth; i++) {
        const isToday = isCurrentMonth && i === today.getDate();
        html += `<th style="text-align: center; padding: 8px; font-size: 12px; font-weight: 600; color: ${isToday ? '#1e90ff' : '#374151'}; min-width: 45px; background: ${isToday ? '#e0f2fe' : 'transparent'};">
            ${i}
        </th>`;
    }
    
    html += `<th style="padding: 8px; min-width: 50px;"></th>
                    </tr>
                </thead>
                <tbody>`;
    
    // Add habit rows
    habitsData.forEach((habit, habitIndex) => {
        const completedCount = Object.keys(habit.completedDays).length;
        const completionRate = Math.round((completedCount / daysInMonth) * 100);
        
        html += `<tr style="${habitIndex !== habitsData.length - 1 ? 'border-bottom: 1px solid #e5e7eb;' : ''}">
            <td style="padding: 16px; font-weight: 500; color: #1f2937; border-right: 2px solid #ddd; background: #f9fafb;">
                <div>${habit.name}</div>
                <div style="font-size: 11px; color: #666; margin-top: 4px;">${completedCount}/${daysInMonth} days (${completionRate}%)</div>
            </td>`;
        
        // Add day circles with numbers
        for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
            const isCompleted = habit.completedDays[dayNumber];
            const isToday = isCurrentMonth && dayNumber === today.getDate();
            const isFutureDay = isCurrentMonth && dayNumber > today.getDate();
            
            html += `
                <td style="padding: 4px; text-align: center; background: ${isToday ? '#f0f9ff' : 'transparent'};">
                    <button 
                        onclick="toggleHabitDay(${habit.id}, ${dayNumber})"
                        style="width: 38px; height: 38px; border-radius: 50%; border: 2px solid ${isCompleted ? '#3b82f6' : (isFutureDay ? '#e5e7eb' : '#d1d5db')}; 
                               background: ${isCompleted ? getColorStyle(true, dayNumber) : 'white'}; 
                               color: ${isCompleted ? 'white' : (isFutureDay ? '#d1d5db' : '#374151')};
                               cursor: ${isFutureDay ? 'not-allowed' : 'pointer'}; 
                               transition: all 0.2s;
                               font-size: 11px;
                               font-weight: 600;
                               display: flex;
                               align-items: center;
                               justify-content: center;"
                        title="${isCompleted ? `Completed on ${dayNumber}` : `Mark ${dayNumber} as complete`}"
                        ${isFutureDay ? 'disabled' : ''}
                        onmouseover="${!isFutureDay ? 'this.style.transform=\'scale(1.1)\'; this.style.opacity=\'0.8\'' : ''}"
                        onmouseout="this.style.transform='scale(1)'; this.style.opacity='1'"
                    >${dayNumber}</button>
                </td>`;
        }
        
        html += `
            <td style="padding: 8px; text-align: center;">
                <button 
                    onclick="deleteHabit(${habit.id})"
                    style="color: #9ca3af; background: none; border: none; cursor: pointer; font-size: 18px;"
                    onmouseover="this.style.color='#ef4444'"
                    onmouseout="this.style.color='#9ca3af'"
                    title="Delete habit"
                >🗑️</button>
            </td>
        </tr>`;
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    habitList.innerHTML = html;
}

// Clear habits on logout
function clearHabits() {
    currentUserId = null;
    habitsData = [];
    renderEmptyHabits();
}

// Show success message
function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #10b981; color: white; padding: 15px 20px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 1000; animation: slideIn 0.3s ease;';
    successDiv.textContent = message;
    document.body.appendChild(successDiv);
    
    setTimeout(() => {
        successDiv.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => successDiv.remove(), 300);
    }, 3000);
}

// Show error message
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #ef4444; color: white; padding: 15px 20px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 1000; animation: slideIn 0.3s ease;';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        errorDiv.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => errorDiv.remove(), 300);
    }, 3000);
}

// Make functions globally accessible
window.addHabit = addHabit;
window.deleteHabit = deleteHabit;
window.toggleHabitDay = toggleHabitDay;
window.initHabits = initHabits;
window.clearHabits = clearHabits;
window.previousMonth = previousMonth;
window.nextMonth = nextMonth;
window.goToCurrentMonth = goToCurrentMonth;

console.log('Habits module loaded (Monthly Tracker)');