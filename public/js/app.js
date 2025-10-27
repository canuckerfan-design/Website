// Main application logic

let currentUser = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupEventListeners();
});

// Check authentication status
async function checkAuth() {
    const token = localStorage.getItem('token');

    if (!token) {
        showScreen('login');
        return;
    }

    try {
        const data = await api.getCurrentUser();
        currentUser = data.user;
        showScreen('app');
        updateUserDisplay();
        loadDashboard();
    } catch (error) {
        showScreen('login');
    }
}

// Show specific screen
function showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });

    if (screenName === 'login') {
        document.getElementById('loginScreen').classList.add('active');
    } else if (screenName === 'app') {
        document.getElementById('appScreen').classList.add('active');
    }
}

// Update user display
function updateUserDisplay() {
    const userDisplay = document.getElementById('userDisplay');
    userDisplay.textContent = `${currentUser.fullName} (${currentUser.role})`;

    // Hide/show tabs based on role
    const restrictedElements = document.querySelectorAll('.role-restricted');
    restrictedElements.forEach(el => {
        el.style.display = 'none';
    });

    if (currentUser.role === 'superadmin' || currentUser.role === 'admin') {
        document.querySelectorAll('[data-tab="users"]').forEach(el => el.style.display = 'block');
    }
}

// Setup event listeners
function setupEventListeners() {
    // Login form
    document.getElementById('loginForm').addEventListener('submit', handleLogin);

    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);

    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const tab = e.target.dataset.tab;
            switchTab(tab);
        });
    });

    // Event tab buttons
    document.getElementById('addCategoryBtn').addEventListener('click', showAddCategoryModal);
    document.getElementById('addEventBtn').addEventListener('click', showAddEventModal);

    // Participant tab buttons
    document.getElementById('addRegionBtn').addEventListener('click', showAddRegionModal);
    document.getElementById('addMissionBtn').addEventListener('click', showAddMissionModal);
    document.getElementById('addParticipantBtn').addEventListener('click', showAddParticipantModal);

    // User tab button
    document.getElementById('addUserBtn').addEventListener('click', showAddUserModal);

    // Championship toggle
    document.getElementById('toggleChampionshipBtn').addEventListener('click', toggleChampionshipVisibility);

    // Event selection for scoring
    document.getElementById('scoringEvent').addEventListener('change', loadScoringInterface);
    document.getElementById('resultsEvent').addEventListener('change', loadResultsInterface);

    // Search
    document.getElementById('participantSearch').addEventListener('input', filterParticipants);
}

// Handle login
async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');

    try {
        const data = await api.login(username, password);
        api.setToken(data.token);
        currentUser = data.user;
        showScreen('app');
        updateUserDisplay();
        loadDashboard();
        errorDiv.textContent = '';
    } catch (error) {
        errorDiv.textContent = error.message;
    }
}

// Handle logout
function handleLogout() {
    api.clearToken();
    currentUser = null;
    showScreen('login');
}

// Switch tab
function switchTab(tabName) {
    // Update navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(`${tabName}Tab`).classList.add('active');

    // Load tab data
    switch(tabName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'events':
            loadEvents();
            break;
        case 'participants':
            loadParticipants();
            break;
        case 'scoring':
            loadScoringTab();
            break;
        case 'results':
            loadResultsTab();
            break;
        case 'championship':
            loadChampionship();
            break;
        case 'appeals':
            loadAppeals();
            break;
        case 'users':
            loadUsers();
            break;
    }
}

// Load dashboard
async function loadDashboard() {
    try {
        const [events, participants, appeals] = await Promise.all([
            api.listEvents(),
            api.listParticipants(),
            api.listAppeals(null, 'pending')
        ]);

        document.getElementById('totalEvents').textContent = events.events.length;
        document.getElementById('totalParticipants').textContent = participants.participants.length;
        document.getElementById('activeAppeals').textContent = appeals.appeals.length;

        // Calculate pending results
        let pendingCount = 0;
        for (const event of events.events) {
            try {
                const results = await api.getEventResults(event.id, 'draft');
                if (results.results.length > 0) pendingCount++;
            } catch (e) {
                // Ignore errors
            }
        }
        document.getElementById('pendingResults').textContent = pendingCount;

    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Load events
async function loadEvents() {
    try {
        const [categories, events] = await Promise.all([
            api.listCategories(),
            api.listEvents()
        ]);

        displayCategories(categories.categories);
        displayEvents(events.events);
    } catch (error) {
        console.error('Error loading events:', error);
    }
}

// Display categories
function displayCategories(categories) {
    const container = document.getElementById('categoriesList');
    container.innerHTML = categories.map(cat => `
        <div class="list-item">
            <div class="list-item-content">
                <strong>${cat.name}</strong>
                <p style="color: var(--text-muted); font-size: 0.9rem;">${cat.description || ''}</p>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-small btn-secondary" onclick="editCategory(${cat.id})">Edit</button>
                <button class="btn btn-small btn-danger" onclick="deleteCategory(${cat.id})">Delete</button>
            </div>
        </div>
    `).join('');
}

// Display events
function displayEvents(events) {
    const container = document.getElementById('eventsList');
    container.innerHTML = events.map(evt => `
        <div class="list-item">
            <div class="list-item-content">
                <strong>${evt.name}</strong>
                <p style="color: var(--text-muted); font-size: 0.9rem;">
                    ${evt.category_name} | ${new Date(evt.event_date).toLocaleDateString()}
                    ${evt.start_time ? `| ${evt.start_time}` : ''}
                    ${evt.stage_location ? `| ${evt.stage_location}` : ''}
                    | ${evt.participant_count} participants
                </p>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-small btn-secondary" onclick="editEvent(${evt.id})">Edit</button>
                <button class="btn btn-small btn-danger" onclick="deleteEvent(${evt.id})">Delete</button>
            </div>
        </div>
    `).join('');
}

// Load participants
async function loadParticipants() {
    try {
        const [regions, missions, participants] = await Promise.all([
            api.listRegions(),
            api.listMissions(),
            api.listParticipants()
        ]);

        displayRegionsAndMissions(regions.regions, missions.missions);
        window.allParticipants = participants.participants;
        displayParticipants(participants.participants);
    } catch (error) {
        console.error('Error loading participants:', error);
    }
}

// Display regions and missions
function displayRegionsAndMissions(regions, missions) {
    const container = document.getElementById('regionsAndMissionsList');
    const regionMap = {};

    regions.forEach(region => {
        regionMap[region.id] = {
            ...region,
            missions: missions.filter(m => m.region_id === region.id)
        };
    });

    container.innerHTML = Object.values(regionMap).map(region => `
        <div class="list-item" style="flex-direction: column; align-items: flex-start;">
            <strong style="color: var(--primary-color);">${region.name}</strong>
            <div style="margin-left: 1rem; margin-top: 0.5rem;">
                ${region.missions.map(m => `<span class="badge">${m.name}</span>`).join(' ')}
            </div>
        </div>
    `).join('');
}

// Display participants
function displayParticipants(participants) {
    const container = document.getElementById('participantsList');
    container.innerHTML = participants.map(p => `
        <div class="list-item">
            <div class="list-item-content">
                <span class="participant-number">${p.participant_number}</span>
                <strong>${p.full_name}</strong>
                ${p.age ? `(Age: ${p.age})` : ''}
                <p style="color: var(--text-muted); font-size: 0.9rem;">
                    ${p.mission_name} - ${p.region_name} | ${p.event_count} events
                </p>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-small btn-secondary" onclick="viewParticipantSchedule(${p.id}, '${p.participant_number}')">Schedule</button>
                <button class="btn btn-small btn-secondary" onclick="editParticipant(${p.id})">Edit</button>
                <button class="btn btn-small btn-danger" onclick="deleteParticipant(${p.id})">Delete</button>
            </div>
        </div>
    `).join('');
}

// Filter participants
function filterParticipants(e) {
    const searchTerm = e.target.value.toLowerCase();
    const filtered = window.allParticipants.filter(p =>
        p.full_name.toLowerCase().includes(searchTerm) ||
        p.participant_number.includes(searchTerm)
    );
    displayParticipants(filtered);
}

// Load scoring tab
async function loadScoringTab() {
    try {
        const events = await api.listEvents();
        const select = document.getElementById('scoringEvent');
        select.innerHTML = '<option value="">Select an event...</option>' +
            events.events.map(e => `<option value="${e.id}">${e.name} - ${new Date(e.event_date).toLocaleDateString()}</option>`).join('');
    } catch (error) {
        console.error('Error loading scoring tab:', error);
    }
}

// Load scoring interface
async function loadScoringInterface() {
    const eventId = document.getElementById('scoringEvent').value;
    if (!eventId) return;

    try {
        const [eventDetails, judges, scores] = await Promise.all([
            api.getEventDetails(eventId),
            api.listJudges(),
            api.getEventScores(eventId)
        ]);

        displayScoringInterface(eventDetails, judges.judges, scores.scores);
    } catch (error) {
        console.error('Error loading scoring interface:', error);
    }
}

// Display scoring interface
function displayScoringInterface(eventDetails, judges, existingScores) {
    const container = document.getElementById('scoringInterface');

    const html = `
        <h3>${eventDetails.event.name}</h3>
        <p>Category: ${eventDetails.event.category_name}</p>

        <h4>Criteria:</h4>
        <ul>
            ${eventDetails.criteria.map(c => `
                <li>${c.criteria_name} - Max: ${c.max_points} points (${c.weightage_percentage}% weight)</li>
            `).join('')}
        </ul>

        <div class="score-grid">
            ${eventDetails.participants.map(participant => `
                <div class="score-row" id="score-${participant.id}">
                    <h4><span class="participant-number">${participant.participant_number}</span> ${participant.full_name}</h4>
                    ${judges.map(judge => {
                        const existingScore = existingScores.find(s => s.participant_id === participant.id && s.judge_id === judge.id);
                        return `
                            <div style="margin: 1rem 0; padding: 1rem; background: white; border-radius: 4px;">
                                <strong>Judge ${judge.judge_number} (${judge.full_name})</strong>
                                <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; margin-top: 0.5rem;">
                                    ${eventDetails.criteria.map((c, idx) => `
                                        <div>
                                            <label style="font-size: 0.8rem;">${c.criteria_name.substring(0, 15)}...</label>
                                            <input type="number"
                                                   class="form-control"
                                                   min="0"
                                                   max="${c.max_points}"
                                                   step="0.01"
                                                   value="${existingScore ? existingScore[`criteria_${idx + 1}`] || '' : ''}"
                                                   data-participant="${participant.id}"
                                                   data-judge="${judge.id}"
                                                   data-criteria="${idx + 1}">
                                        </div>
                                    `).join('')}
                                </div>
                                <button class="btn btn-small btn-primary" style="margin-top: 0.5rem;"
                                        onclick="saveScore(${eventDetails.event.id}, ${participant.id}, ${judge.id})">
                                    Save Scores
                                </button>
                            </div>
                        `;
                    }).join('')}
                </div>
            `).join('')}
        </div>
    `;

    container.innerHTML = html;
}

// Save score
async function saveScore(eventId, participantId, judgeId) {
    const inputs = document.querySelectorAll(`input[data-participant="${participantId}"][data-judge="${judgeId}"]`);
    const scoreData = {
        eventId,
        participantId,
        judgeId,
        criteria1: parseFloat(inputs[0].value) || null,
        criteria2: parseFloat(inputs[1].value) || null,
        criteria3: parseFloat(inputs[2].value) || null,
        criteria4: parseFloat(inputs[3].value) || null,
        criteria5: parseFloat(inputs[4].value) || null
    };

    try {
        await api.enterScores(scoreData);
        alert('Scores saved successfully!');
    } catch (error) {
        alert('Error saving scores: ' + error.message);
    }
}

// Load results tab
async function loadResultsTab() {
    try {
        const events = await api.listEvents();
        const select = document.getElementById('resultsEvent');
        select.innerHTML = '<option value="">Select an event...</option>' +
            events.events.map(e => `<option value="${e.id}">${e.name} - ${new Date(e.event_date).toLocaleDateString()}</option>`).join('');
    } catch (error) {
        console.error('Error loading results tab:', error);
    }
}

// Load results interface
async function loadResultsInterface() {
    const eventId = document.getElementById('resultsEvent').value;
    if (!eventId) return;

    try {
        const results = await api.getEventResults(eventId);
        displayResultsInterface(eventId, results);
    } catch (error) {
        console.error('Error loading results:', error);
    }
}

// Display results interface
function displayResultsInterface(eventId, data) {
    const container = document.getElementById('resultsInterface');

    if (data.results.length === 0) {
        container.innerHTML = `
            <p>No results calculated yet.</p>
            <button class="btn btn-primary" onclick="calculateResults(${eventId})">Calculate Results</button>
        `;
        return;
    }

    const canVerify = data.results.some(r => r.status === 'draft');
    const canPublish = data.results.some(r => r.status === 'verified');

    let html = `
        <div style="margin-bottom: 1rem;">
            <button class="btn btn-primary" onclick="calculateResults(${eventId})">Recalculate Results</button>
            ${canVerify ? `<button class="btn btn-success" onclick="verifyResults(${eventId})">Verify Results</button>` : ''}
            ${canPublish ? `<button class="btn btn-success" onclick="publishResults(${eventId})">Publish Results</button>` : ''}
        </div>

        ${!data.showNames ? `<p class="warning-message">Names hidden for ${data.minutesUntilReveal} more minutes (appeal window)</p>` : ''}

        <table>
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Participant #</th>
                    ${data.showNames ? '<th>Name</th><th>Mission</th><th>Region</th>' : ''}
                    <th>Criteria 1</th>
                    <th>Criteria 2</th>
                    <th>Criteria 3</th>
                    <th>Criteria 4</th>
                    <th>Criteria 5</th>
                    <th>Final Score</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                ${data.results.map((r, idx) => `
                    <tr class="${idx < 3 ? `rank-${idx + 1}` : ''}">
                        <td><strong>${r.rank_position}</strong></td>
                        <td><span class="participant-number">${r.participant_number}</span></td>
                        ${data.showNames ? `<td>${r.participant_name}</td><td>${r.mission_name}</td><td>${r.region_name}</td>` : ''}
                        <td>${r.avg_criteria_1}</td>
                        <td>${r.avg_criteria_2}</td>
                        <td>${r.avg_criteria_3}</td>
                        <td>${r.avg_criteria_4}</td>
                        <td>${r.avg_criteria_5}</td>
                        <td><strong>${r.final_score}</strong></td>
                        <td><span class="badge badge-${r.status}">${r.status}</span></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    container.innerHTML = html;
}

// Calculate results
async function calculateResults(eventId) {
    try {
        await api.calculateResults(eventId);
        alert('Results calculated successfully!');
        loadResultsInterface();
    } catch (error) {
        alert('Error calculating results: ' + error.message);
    }
}

// Verify results
async function verifyResults(eventId) {
    if (!confirm('Are you sure you want to verify these results?')) return;

    try {
        await api.verifyResults(eventId);
        alert('Results verified successfully!');
        loadResultsInterface();
    } catch (error) {
        alert('Error verifying results: ' + error.message);
    }
}

// Publish results
async function publishResults(eventId) {
    if (!confirm('Are you sure you want to publish these results? This will start the appeal window.')) return;

    try {
        await api.publishResults(eventId);
        alert('Results published successfully!');
        loadResultsInterface();
    } catch (error) {
        alert('Error publishing results: ' + error.message);
    }
}

// Load championship
async function loadChampionship() {
    try {
        const data = await api.getChampionshipStandings();
        displayChampionship(data);
    } catch (error) {
        console.error('Error loading championship:', error);
    }
}

// Display championship
function displayChampionship(data) {
    const container = document.getElementById('championshipDisplay');

    if (!data.isVisible && currentUser.role !== 'superadmin' && currentUser.role !== 'admin') {
        container.innerHTML = '<p>Championship standings are currently hidden.</p>';
        return;
    }

    const html = `
        <div class="championship-section">
            <h3>Top 3 Missions</h3>
            <div class="top-3-visual">
                ${data.missionStandings.slice(0, 3).map((m, idx) => `
                    <div class="podium-place ${idx === 0 ? 'first' : idx === 1 ? 'second' : 'third'}">
                        <h2>${idx + 1}</h2>
                        <h4>${m.mission_name}</h4>
                        <p>${m.region_name}</p>
                        <p><strong>${parseFloat(m.total_score).toFixed(2)}</strong> points</p>
                    </div>
                `).join('')}
            </div>

            <details>
                <summary style="cursor: pointer; font-weight: bold; margin: 1rem 0;">View Full Mission Standings</summary>
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th>Rank</th>
                            <th>Mission</th>
                            <th>Region</th>
                            <th>Total Score</th>
                            <th>Participants</th>
                            <th>Events</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.missionStandings.map((m, idx) => `
                            <tr class="${idx < 3 ? `rank-${idx + 1}` : ''}">
                                <td>${idx + 1}</td>
                                <td>${m.mission_name}</td>
                                <td>${m.region_name}</td>
                                <td><strong>${parseFloat(m.total_score).toFixed(2)}</strong></td>
                                <td>${m.participant_count}</td>
                                <td>${m.event_count}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </details>
        </div>

        <div class="championship-section">
            <h3>Top 3 Regions</h3>
            <div class="top-3-visual">
                ${data.regionStandings.slice(0, 3).map((r, idx) => `
                    <div class="podium-place ${idx === 0 ? 'first' : idx === 1 ? 'second' : 'third'}">
                        <h2>${idx + 1}</h2>
                        <h4>${r.region_name}</h4>
                        <p><strong>${parseFloat(r.total_score).toFixed(2)}</strong> points</p>
                    </div>
                `).join('')}
            </div>

            <details>
                <summary style="cursor: pointer; font-weight: bold; margin: 1rem 0;">View Full Region Standings</summary>
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th>Rank</th>
                            <th>Region</th>
                            <th>Total Score</th>
                            <th>Missions</th>
                            <th>Participants</th>
                            <th>Events</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.regionStandings.map((r, idx) => `
                            <tr class="${idx < 3 ? `rank-${idx + 1}` : ''}">
                                <td>${idx + 1}</td>
                                <td>${r.region_name}</td>
                                <td><strong>${parseFloat(r.total_score).toFixed(2)}</strong></td>
                                <td>${r.mission_count}</td>
                                <td>${r.participant_count}</td>
                                <td>${r.event_count}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </details>
        </div>
    `;

    container.innerHTML = html;
}

// Toggle championship visibility
async function toggleChampionshipVisibility() {
    try {
        const data = await api.getChampionshipStandings();
        await api.toggleChampionshipVisibility(!data.isVisible);
        alert('Championship visibility toggled!');
        loadChampionship();
    } catch (error) {
        alert('Error toggling visibility: ' + error.message);
    }
}

// Load appeals
async function loadAppeals() {
    try {
        const appeals = await api.listAppeals();
        displayAppeals(appeals.appeals);
    } catch (error) {
        console.error('Error loading appeals:', error);
    }
}

// Display appeals
function displayAppeals(appeals) {
    const container = document.getElementById('appealsList');

    if (appeals.length === 0) {
        container.innerHTML = '<p>No appeals submitted yet.</p>';
        return;
    }

    container.innerHTML = appeals.map(a => `
        <div class="list-item" style="flex-direction: column; align-items: flex-start;">
            <div style="width: 100%; display: flex; justify-content: space-between;">
                <div>
                    <strong>${a.event_name}</strong> -
                    <span class="participant-number">${a.participant_number}</span>
                    <span class="badge badge-${a.appeal_status}">${a.appeal_status}</span>
                </div>
                <div>
                    ${new Date(a.submitted_at).toLocaleString()}
                </div>
            </div>
            <p style="margin: 0.5rem 0;">${a.appeal_reason}</p>
            ${a.appeal_status === 'pending' ? `
                <div style="margin-top: 0.5rem;">
                    <button class="btn btn-small btn-success" onclick="updateAppealStatus(${a.id}, 'approved')">Approve</button>
                    <button class="btn btn-small btn-danger" onclick="updateAppealStatus(${a.id}, 'rejected')">Reject</button>
                    <button class="btn btn-small btn-secondary" onclick="markPaymentReceived(${a.id})">Mark Payment Received</button>
                </div>
            ` : ''}
        </div>
    `).join('');
}

// Update appeal status
async function updateAppealStatus(id, status) {
    const notes = prompt('Enter resolution notes (optional):');
    try {
        await api.updateAppeal(id, { appealStatus: status, resolutionNotes: notes });
        alert('Appeal updated successfully!');
        loadAppeals();
    } catch (error) {
        alert('Error updating appeal: ' + error.message);
    }
}

// Mark payment received
async function markPaymentReceived(id) {
    try {
        await api.updateAppeal(id, { paymentReceived: true });
        alert('Payment marked as received!');
        loadAppeals();
    } catch (error) {
        alert('Error updating appeal: ' + error.message);
    }
}

// Load users
async function loadUsers() {
    try {
        const users = await api.listUsers();
        displayUsers(users.users);
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

// Display users
function displayUsers(users) {
    const container = document.getElementById('usersList');
    container.innerHTML = users.map(u => `
        <div class="list-item">
            <div class="list-item-content">
                <strong>${u.full_name}</strong> (${u.username})
                <p style="color: var(--text-muted); font-size: 0.9rem;">
                    Role: ${u.role} | ${u.is_active ? 'Active' : 'Inactive'}
                </p>
            </div>
            <div class="list-item-actions">
                <button class="btn btn-small btn-secondary" onclick="editUser(${u.id})">Edit</button>
            </div>
        </div>
    `).join('');
}

// View participant schedule
async function viewParticipantSchedule(participantId, participantNumber) {
    try {
        const data = await api.getParticipantSchedule(participantId);
        showModal('Participant Schedule', `
            <p><strong>Name:</strong> ${data.participant.full_name}</p>
            <p><strong>Number:</strong> <span class="participant-number">${data.participant.participant_number}</span></p>
            <p><strong>Mission:</strong> ${data.participant.mission_name}</p>
            <p><strong>Region:</strong> ${data.participant.region_name}</p>

            <h4>Events:</h4>
            ${data.events.length === 0 ? '<p>No events registered</p>' : `
                <table>
                    <thead>
                        <tr><th>Event</th><th>Date</th><th>Time</th><th>Location</th></tr>
                    </thead>
                    <tbody>
                        ${data.events.map(e => `
                            <tr>
                                <td>${e.name}</td>
                                <td>${new Date(e.event_date).toLocaleDateString()}</td>
                                <td>${e.start_time || 'TBD'}</td>
                                <td>${e.stage_location || 'TBD'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `}

            <div style="margin-top: 1rem;">
                <button class="btn btn-secondary" onclick="api.downloadFile('${api.getParticipantPDFUrl(participantNumber)}')">Download PDF</button>
                <button class="btn btn-secondary" onclick="api.downloadFile('${api.getParticipantExcelUrl(participantNumber)}')">Download Excel</button>
            </div>
        `);
    } catch (error) {
        alert('Error loading schedule: ' + error.message);
    }
}

// Modal helpers
function showModal(title, content) {
    const modal = document.getElementById('modalContainer');
    modal.innerHTML = `
        <div class="modal">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close" onclick="closeModal()">&times;</button>
            </div>
            <div class="modal-content">${content}</div>
        </div>
    `;
    modal.classList.add('active');
}

function closeModal() {
    document.getElementById('modalContainer').classList.remove('active');
}

// Placeholder functions for add/edit modals (to be implemented)
function showAddCategoryModal() { alert('Add category modal - to be implemented'); }
function showAddEventModal() { alert('Add event modal - to be implemented'); }
function showAddRegionModal() { alert('Add region modal - to be implemented'); }
function showAddMissionModal() { alert('Add mission modal - to be implemented'); }
function showAddParticipantModal() { alert('Add participant modal - to be implemented'); }
function showAddUserModal() { alert('Add user modal - to be implemented'); }
function editCategory(id) { alert('Edit category ' + id); }
function editEvent(id) { alert('Edit event ' + id); }
function editParticipant(id) { alert('Edit participant ' + id); }
function editUser(id) { alert('Edit user ' + id); }
function deleteCategory(id) { if(confirm('Delete category?')) alert('Delete category ' + id); }
function deleteEvent(id) { if(confirm('Delete event?')) alert('Delete event ' + id); }
function deleteParticipant(id) { if(confirm('Delete participant?')) alert('Delete participant ' + id); }
