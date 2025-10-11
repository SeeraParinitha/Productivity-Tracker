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
    
    const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    dayHeaders.forEach(day => {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day header';
        dayElement.textContent = day;
        calendarGrid.appendChild(dayElement);
    });
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    
    for (let i = 0; i < firstDay; i++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day other-month';
        calendarGrid.appendChild(dayElement);
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        dayElement.textContent = day;
        
        if (year === today.getFullYear() && 
            month === today.getMonth() && 
            day === today.getDate()) {
            dayElement.classList.add('today');
        }
        
        const dateStr = new Date(year, month, day).toISOString().split('T')[0];
        
        const dayEvents = userData.events ? userData.events.filter(e => {
            let eventDate = e.event_date;
            if (eventDate instanceof Date) {
                eventDate = eventDate.toISOString().split('T')[0];
            } else if (typeof eventDate === 'string') {
                eventDate = eventDate.split('T')[0];
            }
            return eventDate === dateStr;
        }) : [];
        
        if (dayEvents.length > 0) {
            const eventContainer = document.createElement('div');
            eventContainer.className = 'event-indicators';
            
            dayEvents.slice(0, 3).forEach(event => {
                const eventDot = document.createElement('div');
                eventDot.className = 'event-dot';
                eventDot.style.backgroundColor = '#1e90ff';
                eventDot.setAttribute('title', event.title);
                eventContainer.appendChild(eventDot);
            });
            
            if (dayEvents.length > 3) {
                const moreIndicator = document.createElement('div');
                moreIndicator.className = 'event-more';
                moreIndicator.textContent = `+${dayEvents.length - 3}`;
                eventContainer.appendChild(moreIndicator);
            }
            
            dayElement.appendChild(eventContainer);
        }
        
        dayElement.addEventListener('click', () => showDayDetails(year, month, day));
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

function goToToday() {
    currentDate = new Date();
    generateCalendar();
}

function showDayDetails(year, month, day) {
    const selectedDate = new Date(year, month, day);
    const dateStr = selectedDate.toISOString().split('T')[0];
    
    const dayEvents = userData.events ? userData.events.filter(e => {
        let eventDate = e.event_date;
        if (eventDate instanceof Date) {
            eventDate = eventDate.toISOString().split('T')[0];
        } else if (typeof eventDate === 'string') {
            eventDate = eventDate.split('T')[0];
        }
        return eventDate === dateStr;
    }) : [];
    
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
            <h2 style="color: #1e90ff; margin-bottom: 20px;">
                ${selectedDate.toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                })}
            </h2>
            
            ${dayEvents.length > 0 ? `
                <div class="day-events">
                    <h4>Events:</h4>
                    ${dayEvents.map(event => `
                        <div class="event-item" style="border-left: 4px solid #1e90ff; padding: 10px; margin: 10px 0; background: #f0f8ff;">
                            <div class="event-header">
                                <strong>${event.title}</strong>
                                ${event.start_time ? `<span class="event-time">${event.start_time}</span>` : ''}
                            </div>
                            ${event.description ? `<p class="event-description">${event.description}</p>` : ''}
                            ${event.location ? `<p class="event-location">📍 ${event.location}</p>` : ''}
                        </div>
                    `).join('')}
                </div>
            ` : '<p style="color: #666; text-align: center; margin: 20px 0;">No events on this day</p>'}
        </div>
    `;
    
    document.body.appendChild(modal);
}

// Updated to use the HTML modal instead of creating one
function openAddEventModal() {
    const modal = document.getElementById('addEventModal');
    if (modal) {
        modal.style.display = 'block';
        // Set today's date as default
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('eventDate').value = today;
    }
}

function closeEventModal() {
    const modal = document.getElementById('addEventModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

async function loadUserEvents() {
    if (!userData || !userData.user || !userData.user.id) {
        console.log('No user logged in, skipping event load');
        return;
    }
    
    try {
        const apiUrl = CONFIG.API_URL;
        const userId = userData.user.id;
        const url = `${apiUrl}/events/${userId}`;
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.events) {
            userData.events = result.events;
            generateCalendar();
        }
    } catch (error) {
        console.error('Error loading events:', error);
        if (!userData.events) {
            userData.events = [];
        }
    }
}

function initializeCalendar() {
    if (typeof currentDate === 'undefined') {
        window.currentDate = new Date();
    }
    
    if (typeof userData !== 'undefined' && !userData.events) {
        userData.events = [];
    }
    
    generateCalendar();
    
    if (typeof userData !== 'undefined' && userData.user && userData.user.id) {
        loadUserEvents();
    }
}

// Setup event form submission handler
function setupEventFormHandler() {
    const eventForm = document.getElementById('eventForm');
    if (eventForm) {
        eventForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            if (!userData || !userData.user || !userData.user.id) {
                alert('Please log in to add events');
                return;
            }
            
            const eventData = {
                user_id: userData.user.id,
                title: document.getElementById('eventTitle').value,
                description: document.getElementById('eventDescription').value || null,
                event_date: document.getElementById('eventDate').value,
                start_time: document.getElementById('eventStartTime').value || null,
                end_time: document.getElementById('eventEndTime').value || null,
                location: document.getElementById('eventLocation').value || null,
                priority: document.getElementById('eventPriority').value || 'medium',
                color: '#1e90ff'
            };
            
            try {
                const response = await fetch(`${CONFIG.API_URL}/event`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(eventData)
                });
                
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || 'Failed to save event');
                }
                
                const result = await response.json();
                console.log('Event saved successfully!', result);
                alert('Event added successfully!');
                
                // Clear form
                eventForm.reset();
                
                // Close modal
                closeEventModal();
                
                // Reload events
                await loadUserEvents();
                
            } catch (error) {
                console.error('Error saving event:', error);
                alert('Failed to add event: ' + error.message);
            }
        });
    }
}

// Call this when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupEventFormHandler);
} else {
    setupEventFormHandler();
}


// ===================================================================
// ✨ FINAL FIX: Make functions globally accessible for HTML onclicks
// ===================================================================
window.previousMonth = previousMonth;
window.nextMonth = nextMonth;
window.goToToday = goToToday;
window.openAddEventModal = openAddEventModal;
window.closeEventModal = closeEventModal;
window.initializeCalendar = initializeCalendar;