// ================= JOURNAL FUNCTIONALITY =================

const journalDOM = {
    journalEntriesList: null,
    addJournalBtn: null,
    journalModal: null,
    journalForm: null,
    viewJournalModal: null
};

function initializeJournal() {
    console.log('=== INITIALIZING JOURNAL ===');
    
    journalDOM.journalEntriesList = document.getElementById('journalEntriesList');
    journalDOM.addJournalBtn = document.getElementById('addJournalBtn');
    journalDOM.journalModal = document.getElementById('journalModal');
    journalDOM.journalForm = document.getElementById('journalForm');
    journalDOM.viewJournalModal = document.getElementById('viewJournalModal');

    // Add Journal Button
    if (journalDOM.addJournalBtn) {
        journalDOM.addJournalBtn.addEventListener('click', openJournalModal);
    }

    // Close modal buttons
    const closeButtons = document.querySelectorAll('.close-modal');
    closeButtons.forEach(btn => {
        btn.addEventListener('click', closeAllModals);
    });

    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target === journalDOM.journalModal || e.target === journalDOM.viewJournalModal) {
            closeAllModals();
        }
    });

    // Form submission
    if (journalDOM.journalForm) {
        journalDOM.journalForm.addEventListener('submit', handleJournalSubmit);
    }

    console.log('=== JOURNAL INITIALIZED ===');
}

function openJournalModal() {
    if (!currentUser) {
        showNotification('Please log in to create journal entries', 'error');
        return;
    }

    // Reset form
    if (journalDOM.journalForm) {
        journalDOM.journalForm.reset();
        // Set today's date as default
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('journalDate').value = today;
    }

    // Show modal
    if (journalDOM.journalModal) {
        journalDOM.journalModal.style.display = 'flex';
    }
}

function closeAllModals() {
    if (journalDOM.journalModal) {
        journalDOM.journalModal.style.display = 'none';
    }
    if (journalDOM.viewJournalModal) {
        journalDOM.viewJournalModal.style.display = 'none';
    }
}

async function handleJournalSubmit(e) {
    e.preventDefault();
    
    if (!currentUser) {
        showNotification('Please log in to save journal entries', 'error');
        return;
    }

    // Get form values
    const title = document.getElementById('journalTitleInput').value.trim();
    const date = document.getElementById('journalDate').value;
    const stress = document.getElementById('journalStress').value;
    const content = document.getElementById('journalContentInput').value.trim();

    if (!title || !content) {
        showNotification('Please fill in all required fields.', 'error');
        return;
    }

    const journalData = {
        user_id: currentUser.id,
        date: date,
        title: title,
        content: content,
        stress_level: stress,
        reflection_type: 'daily'
    };

    console.log('Saving journal entry:', journalData);

    try {
        const response = await fetch(`${API_URL}/journal`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(journalData)
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showNotification('Journal entry saved successfully!', 'success');
            closeAllModals();
            await loadJournalEntries();
        } else {
            throw new Error(data.error?.message || data.error || 'Failed to save journal entry');
        }
    } catch (error) {
        console.error('ERROR:', error);
        showNotification(error.message || 'Failed to save journal entry', 'error');
    }
}

async function loadJournalEntries() {
    if (!currentUser) return;

    console.log('Loading journal entries for user:', currentUser.id);

    try {
        const url = `${API_URL}/journal/${currentUser.id}`;
        const response = await fetch(url);
        const data = await response.json();

        if (response.ok && data.success) {
            const entries = data.data || [];
            displayJournalEntries(entries);
        } else {
            if (journalDOM.journalEntriesList) {
                journalDOM.journalEntriesList.innerHTML = '<p class="error-message">Failed to load journal entries</p>';
            }
        }
    } catch (error) {
        console.error('Error loading entries:', error);
        if (journalDOM.journalEntriesList) {
            journalDOM.journalEntriesList.innerHTML = '<p class="error-message">Error loading journal entries</p>';
        }
    }
}

function displayJournalEntries(entries) {
    if (!journalDOM.journalEntriesList) return;

    if (!entries || entries.length === 0) {
        journalDOM.journalEntriesList.innerHTML = `
            <div class="no-entries-placeholder">
                <div class="placeholder-icon">📔</div>
                <h3>No journal entries yet</h3>
                <p>Click the + button to create your first entry</p>
            </div>
        `;
        return;
    }

    // Sort entries by date (newest first)
    entries.sort((a, b) => new Date(b.date) - new Date(a.date));

    journalDOM.journalEntriesList.innerHTML = entries.map(entry => {
        const date = new Date(entry.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });

        const stressColor = getStressColor(entry.stress_level);

        return `
            <div class="journal-card" onclick="viewJournalEntry(${entry.id})">
                <div class="journal-card-header">
                    <div class="journal-card-title">${escapeHtml(entry.title)}</div>
                </div>
                <div class="journal-card-date">${date}</div>
                <div class="journal-card-footer">
                    <span class="stress-indicator" style="background-color: ${stressColor}">
                        ${capitalizeFirst(entry.stress_level)} Stress
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

function getStressColor(stress) {
    const colors = {
        'low': '#4CAF50',
        'medium': '#FFC107',
        'high': '#F44336'
    };
    return colors[stress] || '#999';
}

function capitalizeFirst(str) {
    if (!str) return 'Not specified';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

async function viewJournalEntry(entryId) {
    console.log('Viewing entry:', entryId);

    try {
        const response = await fetch(`${API_URL}/journal/entry/${entryId}`);
        const data = await response.json();

        if (response.ok && data.success) {
            const entry = data.data;
            displayJournalView(entry);
        } else {
            throw new Error('Failed to load journal entry');
        }
    } catch (error) {
        console.error('Error viewing entry:', error);
        showNotification('Failed to load journal entry', 'error');
    }
}

function displayJournalView(entry) {
    const viewModal = document.getElementById('viewJournalModal');
    if (!viewModal) return;

    const date = new Date(entry.date).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    const stressColor = getStressColor(entry.stress_level);
    const stressLabel = capitalizeFirst(entry.stress_level);

    const viewContent = document.getElementById('viewJournalContent');
    if (viewContent) {
        viewContent.innerHTML = `
            <div class="view-journal-header">
                <div>
                    <h2 class="view-journal-title">${escapeHtml(entry.title)}</h2>
                    <div class="view-journal-date">${date}</div>
                </div>
            </div>
            <div class="view-journal-meta">
                <div class="meta-item">
                    <span class="meta-label">Stress Level:</span>
                    <span class="meta-value" style="color: ${stressColor}">${stressLabel}</span>
                </div>
            </div>
            <div class="view-journal-text">
                ${escapeHtml(entry.content).replace(/\n/g, '<br>')}
            </div>
            <div class="view-journal-actions">
                <button class="btn-delete" onclick="deleteJournalEntry(${entry.id})">
                    Delete Entry
                </button>
            </div>
        `;
    }

    viewModal.style.display = 'flex';
}

async function deleteJournalEntry(entryId) {
    if (!confirm('Are you sure you want to delete this journal entry?')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/journal/${entryId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showNotification('Journal entry deleted', 'success');
            closeAllModals();
            await loadJournalEntries();
        } else {
            throw new Error(data.error?.message || 'Failed to delete entry');
        }
    } catch (error) {
        console.error('Error deleting entry:', error);
        showNotification(error.message || 'Failed to delete entry', 'error');
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Load entries when switching to journal page
document.addEventListener('pageSwitch', function(e) {
    if (e.detail && e.detail.page === 'journal' && currentUser) {
        loadJournalEntries();
    }
});

console.log('Journal module loaded');