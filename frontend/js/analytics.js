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
    
    // Streak calculation
    if (streakDaysEl) streakDaysEl.textContent = calculateStreak();
    
    // Weekly stats
    updateWeeklyAnalytics();
    
    // Update progress bars
    updateProgressBars();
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

// Enhanced analytics functions
async function fetchAnalytics(period = 7) {
    if (!currentUser) return null;
    
    try {
        const result = await makeAPICall(`/analytics/${currentUser.id}?period=${period}`);
        
        if (result.success) {
            return result.data.analytics;
        } else {
            console.error('Failed to fetch analytics:', result.error);
            return null;
        }
    } catch (err) {
        console.error('Error fetching analytics:', err);
        return null;
    }
}

// NEW: Generate smooth curve chart for daily study hours (LAST 7 DAYS)
function generateDailyCurveChart(data) {
    const chartContainer = document.getElementById('dailyChart');
    if (!chartContainer || !data || data.length === 0) {
        if (chartContainer) {
            chartContainer.innerHTML = `
                <div style="text-align: center; color: #666; padding: 60px;">
                    📊 Complete some Pomodoro sessions to see your daily progress here!
                </div>
            `;
        }
        return;
    }
    
    // Take only last 7 days and reverse (oldest to newest)
    const last7Days = data.slice(0, 7).reverse();
    
    // Prepare data - convert focus time from minutes to hours
    const chartData = last7Days.map(day => ({
        date: new Date(day.date),
        hours: ((day.work_sessions || 0) * (userData.settings.pomodoroLength || 25)) / 60,
        sessions: day.work_sessions || 0
    }));
    
    // Chart dimensions - BIGGER
    const width = chartContainer.clientWidth || 700;
    const height = 380;
    const padding = { top: 50, right: 50, bottom: 80, left: 70 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    // Find max value for scaling
    const maxHours = Math.max(...chartData.map(d => d.hours), 1);
    const yMax = Math.ceil(maxHours * 1.2); // Add 20% padding
    
    // Create SVG
    const svg = `
        <svg width="${width}" height="${height}" style="background: white; border-radius: 10px;">
            <!-- Gradient definitions -->
            <defs>
                <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style="stop-color:#1e90ff;stop-opacity:0.25" />
                    <stop offset="100%" style="stop-color:#1e90ff;stop-opacity:0.03" />
                </linearGradient>
                
                <!-- Color gradients for points based on hours -->
                <linearGradient id="pointGradientHigh" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style="stop-color:#0052a3;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#003d7a;stop-opacity:1" />
                </linearGradient>
                <linearGradient id="pointGradientMid" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style="stop-color:#1e90ff;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#1a7acc;stop-opacity:1" />
                </linearGradient>
                <linearGradient id="pointGradientLow" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style="stop-color:#66b3ff;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#4da6ff;stop-opacity:1" />
                </linearGradient>
            </defs>
            
            <!-- Grid lines -->
            ${createGridLines(chartWidth, chartHeight, padding, yMax)}
            
            <!-- Area under curve (gradient fill) -->
            ${createAreaUnderCurve(chartData, chartWidth, chartHeight, padding, yMax)}
            
            <!-- Curve path -->
            ${createCurvePath(chartData, chartWidth, chartHeight, padding, yMax)}
            
            <!-- Data points with colors based on hours - SMALLER & ON CURVE -->
            ${createColoredDataPoints(chartData, chartWidth, chartHeight, padding, yMax, maxHours)}
            
            <!-- X-axis labels (Day names) -->
            ${createDayLabels(chartData, chartWidth, chartHeight, padding)}
            
            <!-- Y-axis labels -->
            ${createYAxisLabels(yMax, chartHeight, padding)}
            
            <!-- Axes -->
            <line x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom}" 
                  stroke="#ddd" stroke-width="2"/>
            <line x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}" 
                  stroke="#ddd" stroke-width="2"/>
        </svg>
    `;
    
    chartContainer.innerHTML = `
        <div class="chart-container" style="padding: 25px; background: white; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.08);">
            <div class="chart-title" style="font-size: 1.3rem; font-weight: 600; color: #1e90ff; margin-bottom: 25px; text-align: center;">
                📚 Daily Study Hours (Last 7 Days)
            </div>
            ${svg}
            <div style="text-align: center; margin-top: 20px; font-size: 0.9rem; color: #777;">
                <span style="display: inline-block; margin: 0 15px;">
                    <span style="display: inline-block; width: 14px; height: 14px; background: #0052a3; border-radius: 50%; vertical-align: middle;"></span>
                    <span style="margin-left: 5px;">High (>66%)</span>
                </span>
                <span style="display: inline-block; margin: 0 15px;">
                    <span style="display: inline-block; width: 14px; height: 14px; background: #1e90ff; border-radius: 50%; vertical-align: middle;"></span>
                    <span style="margin-left: 5px;">Medium (33-66%)</span>
                </span>
                <span style="display: inline-block; margin: 0 15px;">
                    <span style="display: inline-block; width: 14px; height: 14px; background: #66b3ff; border-radius: 50%; vertical-align: middle;"></span>
                    <span style="margin-left: 5px;">Low (<33%)</span>
                </span>
            </div>
        </div>
    `;
}

// Helper: Create grid lines
function createGridLines(width, height, padding, yMax) {
    const lines = [];
    const steps = 5;
    
    for (let i = 0; i <= steps; i++) {
        const y = padding.top + (height / steps) * i;
        lines.push(`
            <line x1="${padding.left}" y1="${y}" x2="${padding.left + width}" y2="${y}" 
                  stroke="#f0f0f0" stroke-width="1" stroke-dasharray="5,5"/>
        `);
    }
    
    return lines.join('');
}

// Helper: Create smooth curve path using quadratic bezier curves
function createCurvePath(data, width, height, padding, yMax) {
    if (data.length === 0) return '';
    
    const points = data.map((d, i) => ({
        x: padding.left + (width / (data.length - 1 || 1)) * i,
        y: padding.top + height - (d.hours / yMax) * height
    }));
    
    if (points.length === 1) {
        return `<circle cx="${points[0].x}" cy="${points[0].y}" r="5" fill="#1e90ff"/>`;
    }
    
    // Create smooth curve using quadratic bezier curves
    let path = `M ${points[0].x},${points[0].y}`;
    
    for (let i = 0; i < points.length - 1; i++) {
        const current = points[i];
        const next = points[i + 1];
        
        // Control point for smooth curve
        const controlX = (current.x + next.x) / 2;
        const controlY = (current.y + next.y) / 2;
        
        path += ` Q ${current.x},${current.y} ${controlX},${controlY}`;
        if (i === points.length - 2) {
            path += ` T ${next.x},${next.y}`;
        }
    }
    
    return `<path d="${path}" fill="none" stroke="#1e90ff" stroke-width="3" stroke-linecap="round"/>`;
}

// Helper: Create area under curve with gradient
function createAreaUnderCurve(data, width, height, padding, yMax) {
    if (data.length === 0) return '';
    
    const points = data.map((d, i) => ({
        x: padding.left + (width / (data.length - 1 || 1)) * i,
        y: padding.top + height - (d.hours / yMax) * height
    }));
    
    let path = `M ${points[0].x},${padding.top + height}`;
    path += ` L ${points[0].x},${points[0].y}`;
    
    for (let i = 0; i < points.length - 1; i++) {
        const current = points[i];
        const next = points[i + 1];
        const controlX = (current.x + next.x) / 2;
        const controlY = (current.y + next.y) / 2;
        
        path += ` Q ${current.x},${current.y} ${controlX},${controlY}`;
        if (i === points.length - 2) {
            path += ` T ${next.x},${next.y}`;
        }
    }
    
    path += ` L ${points[points.length - 1].x},${padding.top + height} Z`;
    
    return `<path d="${path}" fill="url(#areaGradient)"/>`;
}

// Helper: Create SMALLER data points with colors - EXACTLY ON CURVE
function createColoredDataPoints(data, width, height, padding, yMax, maxHours) {
    return data.map((d, i) => {
        const x = padding.left + (width / (data.length - 1 || 1)) * i;
        const y = padding.top + height - (d.hours / yMax) * height;
        
        // Determine color based on hours (relative to max)
        const percentage = maxHours > 0 ? (d.hours / maxHours) : 0;
        let gradientId = 'pointGradientLow';
        let strokeColor = '#66b3ff';
        
        if (percentage > 0.66) {
            gradientId = 'pointGradientHigh';
            strokeColor = '#0052a3';
        } else if (percentage > 0.33) {
            gradientId = 'pointGradientMid';
            strokeColor = '#1e90ff';
        }
        
        // SMALLER dots - radius reduced from 8/5 to 6/4
        return `
            <g class="data-point" style="cursor: pointer;">
                <circle cx="${x}" cy="${y}" r="6" fill="white" stroke="${strokeColor}" stroke-width="2.5"/>
                <circle cx="${x}" cy="${y}" r="4" fill="url(#${gradientId})"/>
                <title>${d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${d.hours.toFixed(1)}h (${d.sessions} sessions)</title>
            </g>
        `;
    }).join('');
}

// Helper: Create X-axis labels with day names
function createDayLabels(data, width, height, padding) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    return data.map((d, i) => {
        const x = padding.left + (width / (data.length - 1 || 1)) * i;
        const y = height - padding.bottom + 30;
        const dayName = days[d.date.getDay()];
        const dateNum = d.date.getDate();
        
        return `
            <text x="${x}" y="${y}" text-anchor="middle" font-size="14" font-weight="600" fill="#333">
                ${dayName}
            </text>
            <text x="${x}" y="${y + 20}" text-anchor="middle" font-size="12" fill="#999">
                ${dateNum}
            </text>
        `;
    }).join('');
}

// Helper: Create Y-axis labels
function createYAxisLabels(yMax, height, padding) {
    const labels = [];
    const steps = 5;
    
    for (let i = 0; i <= steps; i++) {
        const value = (yMax / steps) * (steps - i);
        const y = padding.top + (height / steps) * i;
        
        labels.push(`
            <text x="${padding.left - 15}" y="${y + 5}" text-anchor="end" font-size="13" fill="#666">
                ${value.toFixed(1)}h
            </text>
        `);
    }
    
    return labels.join('');
}

function generateProductivityInsights() {
    const insights = [];
    
    const today = new Date().toISOString().split('T')[0];
    const todaySessions = userData.sessions.filter(s => s.date === today).length;
    const dailyGoal = userData.settings.dailyGoal;
    
    // Goal progress insight
    if (todaySessions >= dailyGoal) {
        insights.push({
            type: 'success',
            message: `Great job! You've reached your daily goal of ${dailyGoal} sessions.`,
            icon: '🎉'
        });
    } else if (todaySessions > dailyGoal * 0.7) {
        insights.push({
            type: 'warning',
            message: `You're ${dailyGoal - todaySessions} sessions away from your daily goal.`,
            icon: '💪'
        });
    } else {
        insights.push({
            type: 'info',
            message: `Start focusing! You have ${dailyGoal - todaySessions} sessions to reach your goal.`,
            icon: '🚀'
        });
    }
    
    // Task completion insight
    const taskStats = getTaskStats();
    if (taskStats.completionRate > 80) {
        insights.push({
            type: 'success',
            message: `Excellent task management! ${taskStats.completionRate}% completion rate.`,
            icon: '✅'
        });
    } else if (taskStats.completionRate < 30) {
        insights.push({
            type: 'warning',
            message: `Consider breaking down large tasks into smaller ones.`,
            icon: '📝'
        });
    }
    
    // Streak insight
    const streak = calculateStreak();
    if (streak >= 7) {
        insights.push({
            type: 'success',
            message: `Amazing ${streak}-day streak! Keep the momentum going.`,
            icon: '🔥'
        });
    } else if (streak >= 3) {
        insights.push({
            type: 'info',
            message: `Building momentum with a ${streak}-day streak!`,
            icon: '📈'
        });
    }
    
    return insights;
}

function displayProductivityInsights() {
    const insights = generateProductivityInsights();
    const insightsContainer = document.getElementById('productivityInsights');
    
    if (!insightsContainer) return;
    
    const insightsHTML = insights.map(insight => `
        <div class="insight-card insight-${insight.type}">
            <span class="insight-icon">${insight.icon}</span>
            <span class="insight-message">${insight.message}</span>
        </div>
    `).join('');
    
    insightsContainer.innerHTML = insightsHTML;
}

// Performance metrics calculation
function calculatePerformanceMetrics() {
    const sessions = userData.sessions;
    const tasks = userData.tasks;
    
    // Weekly metrics
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const weeklySessions = sessions.filter(s => new Date(s.date) >= weekAgo);
    const weeklyTasks = tasks.filter(t => 
        t.completed && t.completed_at && new Date(t.completed_at) >= weekAgo
    );
    
    // Monthly metrics
    const monthAgo = new Date();
    monthAgo.setDate(monthAgo.getDate() - 30);
    
    const monthlySessions = sessions.filter(s => new Date(s.date) >= monthAgo);
    const monthlyTasks = tasks.filter(t => 
        t.completed && t.completed_at && new Date(t.completed_at) >= monthAgo
    );
    
    return {
        weekly: {
            sessions: weeklySessions.length,
            tasks: weeklyTasks.length,
            focusTime: weeklySessions.length * userData.settings.pomodoroLength,
            avgDaily: (weeklySessions.length / 7).toFixed(1)
        },
        monthly: {
            sessions: monthlySessions.length,
            tasks: monthlyTasks.length,
            focusTime: monthlySessions.length * userData.settings.pomodoroLength,
            avgDaily: (monthlySessions.length / 30).toFixed(1)
        },
        overall: {
            totalSessions: sessions.length,
            totalTasks: tasks.filter(t => t.completed).length,
            totalFocusTime: sessions.length * userData.settings.pomodoroLength,
            streak: calculateStreak()
        }
    };
}

// Time distribution analysis
function analyzeTimeDistribution() {
    const sessions = userData.sessions;
    const distribution = {};
    
    // Group by hour of day
    sessions.forEach(session => {
        const hour = new Date(session.timestamp).getHours();
        distribution[hour] = (distribution[hour] || 0) + 1;
    });
    
    // Find peak productivity hours
    const sortedHours = Object.entries(distribution)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3);
    
    return {
        hourlyDistribution: distribution,
        peakHours: sortedHours.map(([hour, count]) => ({
            hour: parseInt(hour),
            sessions: count,
            timeLabel: `${hour}:00`
        }))
    };
}

// Goal tracking
function updateGoalProgress() {
    const metrics = calculatePerformanceMetrics();
    const dailyGoal = userData.settings.dailyGoal;
    const weeklyGoal = dailyGoal * 7;
    
    const today = new Date().toISOString().split('T')[0];
    const todaySessions = userData.sessions.filter(s => s.date === today).length;
    
    const goalElements = {
        daily: document.getElementById('dailyGoalProgress'),
        weekly: document.getElementById('weeklyGoalProgress')
    };
    
    // Update daily goal
    if (goalElements.daily) {
        const dailyProgress = Math.round((todaySessions / dailyGoal) * 100);
        goalElements.daily.innerHTML = `
            <div class="goal-bar">
                <div class="goal-fill" style="width: ${Math.min(dailyProgress, 100)}%"></div>
            </div>
            <div class="goal-text">${todaySessions}/${dailyGoal} sessions (${dailyProgress}%)</div>
        `;
    }
    
    // Update weekly goal
    if (goalElements.weekly) {
        const weeklyProgress = Math.round((metrics.weekly.sessions / weeklyGoal) * 100);
        goalElements.weekly.innerHTML = `
            <div class="goal-bar">
                <div class="goal-fill" style="width: ${Math.min(weeklyProgress, 100)}%"></div>
            </div>
            <div class="goal-text">${metrics.weekly.sessions}/${weeklyGoal} sessions (${weeklyProgress}%)</div>
        `;
    }
}

// Data export for analytics
function exportAnalyticsData() {
    const metrics = calculatePerformanceMetrics();
    const timeDistribution = analyzeTimeDistribution();
    const insights = generateProductivityInsights();
    
    const analyticsData = {
        exportDate: new Date().toISOString(),
        metrics,
        timeDistribution,
        insights,
        sessions: userData.sessions,
        tasks: userData.tasks.map(task => ({
            id: task.id,
            text: task.text,
            completed: task.completed,
            created_at: task.created_at,
            completed_at: task.completed_at
        })),
        settings: userData.settings
    };
    
    const blob = new Blob([JSON.stringify(analyticsData, null, 2)], {
        type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trackly-analytics-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Initialize analytics - USE CURVE CHART (7 DAYS)
function initializeAnalytics() {
    updateAnalytics();
    displayProductivityInsights();
    updateGoalProgress();
    
    // Fetch and display curve chart for last 7 days
    if (currentUser) {
        fetchAnalytics(7).then(data => {
            if (data) {
                generateDailyCurveChart(data);
            }
        });
    }
}

// Make analytics functions globally available
window.exportAnalyticsData = exportAnalyticsData;
window.initializeAnalytics = initializeAnalytics;