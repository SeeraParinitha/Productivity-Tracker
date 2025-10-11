// ================= TASK MANAGEMENT FUNCTIONS =================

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

// Enhanced task functions for future features
async function addTaskWithDetails(taskData) {
    if (!currentUser) {
        alert("Please login to add tasks!");
        return;
    }

    const { text, description, priority, category, estimatedSessions, dueDate } = taskData;

    try {
        const result = await makeAPICall('/task', {
            method: 'POST',
            body: JSON.stringify({ 
                user_id: currentUser.id,
                text,
                description: description || null,
                priority: priority || 'medium',
                category: category || null,
                estimated_sessions: estimatedSessions || 1,
                due_date: dueDate || null
            })
        });

        if (result.success) {
            userData.tasks.unshift(result.data.task);
            renderTasks();
            updateAnalytics();
            return result.data.task;
        } else {
            alert(result.error?.message || 'Failed to add task');
            return null;
        }
    } catch (err) {
        console.error('Error adding detailed task:', err);
        alert("Error adding task. Please try again.");
        return null;
    }
}

async function updateTask(taskId, updates) {
    if (!currentUser) return;

    try {
        const result = await makeAPICall(`/task/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify({ 
                ...updates,
                user_id: currentUser.id 
            })
        });

        if (result.success) {
            const task = userData.tasks.find(t => t.id === taskId);
            if (task) {
                Object.assign(task, updates);
                renderTasks();
                updateAnalytics();
            }
            return true;
        } else {
            alert(result.error?.message || 'Failed to update task');
            return false;
        }
    } catch (err) {
        console.error('Error updating task:', err);
        alert("Error updating task. Please try again.");
        return false;
    }
}

// Task filtering and sorting
function filterTasks(criteria) {
    const { completed, priority, category } = criteria;
    
    return userData.tasks.filter(task => {
        if (completed !== undefined && task.completed !== completed) return false;
        if (priority && task.priority !== priority) return false;
        if (category && task.category !== category) return false;
        return true;
    });
}

function sortTasks(tasks, sortBy = 'created_at', order = 'desc') {
    return tasks.sort((a, b) => {
        let aValue = a[sortBy];
        let bValue = b[sortBy];
        
        // Handle date sorting
        if (sortBy.includes('date') || sortBy === 'created_at') {
            aValue = new Date(aValue || 0);
            bValue = new Date(bValue || 0);
        }
        
        // Handle priority sorting
        if (sortBy === 'priority') {
            const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
            aValue = priorityOrder[aValue] || 0;
            bValue = priorityOrder[bValue] || 0;
        }
        
        if (order === 'asc') {
            return aValue > bValue ? 1 : -1;
        } else {
            return aValue < bValue ? 1 : -1;
        }
    });
}

// Task statistics
function getTaskStats() {
    const total = userData.tasks.length;
    const completed = userData.tasks.filter(t => t.completed).length;
    const pending = total - completed;
    
    const today = new Date().toISOString().split('T')[0];
    const todayCompleted = userData.tasks.filter(t => 
        t.completed && t.completed_at && t.completed_at.startsWith(today)
    ).length;
    
    return {
        total,
        completed,
        pending,
        todayCompleted,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
    };
}

// Setup task event listeners
function setupTaskEventListeners() {
    const taskInput = document.getElementById('taskInput');
    if (taskInput) {
        taskInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                addTask();
            }
        });
    }
}

// Make task functions globally available
window.addTask = addTask;
window.toggleTask = toggleTask;
window.deleteTask = deleteTask;