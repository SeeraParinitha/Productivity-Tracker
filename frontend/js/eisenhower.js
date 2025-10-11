// Eisenhower Matrix Manager

// Load Eisenhower Matrix
function loadEisenhowerMatrix() {
    console.log('Loading Eisenhower Matrix...');
    console.log('currentUser:', currentUser);
    console.log('userData:', userData);
    
    // Check for currentUser instead of userData.user
    if (!currentUser || !currentUser.id) {
        console.error('User not logged in or currentUser missing');
        const unassignedList = document.getElementById('unassignedTaskList');
        if (unassignedList) {
            unassignedList.innerHTML = ''; // Empty instead of message
        }
        return;
    }
    
    const userId = currentUser.id;
    console.log('Fetching tasks for user ID:', userId);
    
    fetch(`${API_BASE_URL}/eisenhower/${userId}`)
        .then(response => {
            console.log('Response status:', response.status);
            return response.json();
        })
        .then(data => {
            console.log('Received data:', data);
            if (data.eisenhower) {
                renderEisenhowerTasks(data.eisenhower);
            } else {
                console.error('No eisenhower data in response');
            }
        })
        .catch(error => {
            console.error('Error loading Eisenhower matrix:', error);
            const unassignedList = document.getElementById('unassignedTaskList');
            if (unassignedList) {
                unassignedList.innerHTML = ''; // Empty instead of error message
            }
        });
}

// Render tasks in matrix
function renderEisenhowerTasks(organizedTasks) {
    console.log('Rendering tasks:', organizedTasks);
    
    const unassignedList = document.getElementById('unassignedTaskList');
    const quadrants = {
        do_first: document.querySelector('[data-quadrant="do_first"] .task-drop-zone'),
        schedule: document.querySelector('[data-quadrant="schedule"] .task-drop-zone'),
        delegate: document.querySelector('[data-quadrant="delegate"] .task-drop-zone'),
        eliminate: document.querySelector('[data-quadrant="eliminate"] .task-drop-zone')
    };
    
    // Clear all zones
    if (unassignedList) unassignedList.innerHTML = '';
    Object.values(quadrants).forEach(zone => {
        if (zone) zone.innerHTML = '';
    });
    
    // Render unassigned tasks - NO MESSAGE if empty
    if (organizedTasks.unassigned && organizedTasks.unassigned.length > 0) {
        console.log('Rendering', organizedTasks.unassigned.length, 'unassigned tasks');
        organizedTasks.unassigned.forEach(task => {
            const taskElement = createDraggableTask(task);
            unassignedList.appendChild(taskElement);
        });
    } else {
        console.log('No unassigned tasks found');
        // Leave it empty - no message
    }
    
    // Render tasks in each quadrant
    ['do_first', 'schedule', 'delegate', 'eliminate'].forEach(quadrantKey => {
        if (organizedTasks[quadrantKey] && organizedTasks[quadrantKey].length > 0) {
            console.log(`Rendering ${organizedTasks[quadrantKey].length} tasks in ${quadrantKey}`);
            organizedTasks[quadrantKey].forEach(task => {
                const taskElement = createDraggableTask(task);
                if (quadrants[quadrantKey]) {
                    quadrants[quadrantKey].appendChild(taskElement);
                }
            });
        } else {
            console.log(`No tasks in ${quadrantKey}`);
        }
    });
}

// Create draggable task element
function createDraggableTask(task) {
    console.log('Creating task card for:', task);
    
    const div = document.createElement('div');
    div.className = 'matrix-task-item';
    div.draggable = true;
    div.dataset.taskId = task.id;
    
    // Fallback for task text - handle different possible property names
    const taskText = task.text || task.title || task.description || 'Untitled Task';
    console.log('Task text being displayed:', taskText);
    
    // NO PRIORITY BADGE - just the task text
    div.innerHTML = `
        <span style="flex: 1; color: #333; font-size: 14px;">${taskText}</span>
    `;
    
    div.style.cssText = `
        background: white;
        padding: 12px;
        border-radius: 8px;
        border: 2px solid #e0e0e0;
        cursor: move;
        display: flex;
        align-items: center;
        transition: all 0.3s ease;
        margin-bottom: 8px;
        min-height: 40px;
    `;
    
    // Drag events
    div.addEventListener('dragstart', handleDragStart);
    div.addEventListener('dragend', handleDragEnd);
    
    return div;
}

// Drag handlers
let draggedTask = null;

function handleDragStart(e) {
    draggedTask = e.target;
    e.target.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
    e.target.style.opacity = '1';
}

// Setup drop zones
function initializeDropZones() {
    console.log('Initializing drop zones...');
    const zones = document.querySelectorAll('.task-drop-zone');
    console.log('Found', zones.length, 'drop zones');
    
    zones.forEach(zone => {
        zone.addEventListener('dragover', handleDragOver);
        zone.addEventListener('drop', handleDrop);
        zone.addEventListener('dragleave', handleDragLeave);
    });
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    e.currentTarget.style.background = 'rgba(255,255,255,0.2)';
}

function handleDragLeave(e) {
    e.currentTarget.style.background = '';
}

async function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.style.background = '';
    
    if (!draggedTask) return;
    
    e.currentTarget.appendChild(draggedTask);
    
    const quadrant = e.currentTarget.closest('.quadrant');
    const quadrantType = quadrant ? quadrant.dataset.quadrant : null;
    const taskId = draggedTask.dataset.taskId;
    
    console.log('Dropped task', taskId, 'into quadrant', quadrantType);
    
    await updateTaskQuadrant(taskId, quadrantType);
    
    draggedTask = null;
}

// Update task in database
async function updateTaskQuadrant(taskId, quadrant) {
    let isUrgent = false;
    let isImportant = false;
    
    switch(quadrant) {
        case 'do_first':
            isUrgent = true;
            isImportant = true;
            break;
        case 'schedule':
            isUrgent = false;
            isImportant = true;
            break;
        case 'delegate':
            isUrgent = true;
            isImportant = false;
            break;
        case 'eliminate':
            isUrgent = false;
            isImportant = false;
            break;
    }
    
    // Use currentUser.id instead of userData.user.id
    if (!currentUser || !currentUser.id) {
        console.error('User not logged in');
        if (typeof showNotification === 'function') {
            showNotification('Please log in to update tasks', 'error');
        }
        return;
    }
    
    try {
        console.log('Updating task', taskId, 'to quadrant', quadrant);
        
        const response = await fetch(`${API_BASE_URL}/eisenhower/task/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: currentUser.id,
                eisenhower_quadrant: quadrant,
                is_urgent: isUrgent,
                is_important: isImportant
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            console.log('Task updated successfully');
            if (typeof showNotification === 'function') {
                showNotification('Task categorized successfully!', 'success');
            } else {
                alert('Task categorized successfully!');
            }
        } else {
            console.error('Failed to update task:', data);
            if (typeof showNotification === 'function') {
                showNotification(data.error || 'Failed to update task', 'error');
            } else {
                alert(data.error || 'Failed to update task');
            }
        }
    } catch (error) {
        console.error('Error updating task:', error);
        if (typeof showNotification === 'function') {
            showNotification('Failed to update task', 'error');
        } else {
            alert('Failed to update task: ' + error.message);
        }
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    console.log('Eisenhower.js loaded');
    initializeDropZones();
});