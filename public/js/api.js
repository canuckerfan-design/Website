// API wrapper for backend communication

class API {
    constructor() {
        this.baseURL = '/api';
        this.token = localStorage.getItem('token');
    }

    setToken(token) {
        this.token = token;
        localStorage.setItem('token', token);
    }

    clearToken() {
        this.token = null;
        localStorage.removeItem('token');
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        const config = {
            ...options,
            headers
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            throw error;
        }
    }

    // Auth endpoints
    async login(username, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
    }

    async getCurrentUser() {
        return this.request('/auth/me');
    }

    async createUser(userData) {
        return this.request('/auth/users', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    }

    async listUsers() {
        return this.request('/auth/users');
    }

    async updateUser(id, userData) {
        return this.request(`/auth/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(userData)
        });
    }

    // Event endpoints
    async listCategories() {
        return this.request('/events/categories');
    }

    async createCategory(categoryData) {
        return this.request('/events/categories', {
            method: 'POST',
            body: JSON.stringify(categoryData)
        });
    }

    async updateCategory(id, categoryData) {
        return this.request(`/events/categories/${id}`, {
            method: 'PUT',
            body: JSON.stringify(categoryData)
        });
    }

    async deleteCategory(id) {
        return this.request(`/events/categories/${id}`, {
            method: 'DELETE'
        });
    }

    async listEvents() {
        return this.request('/events');
    }

    async getEventDetails(id) {
        return this.request(`/events/${id}`);
    }

    async createEvent(eventData) {
        return this.request('/events', {
            method: 'POST',
            body: JSON.stringify(eventData)
        });
    }

    async updateEvent(id, eventData) {
        return this.request(`/events/${id}`, {
            method: 'PUT',
            body: JSON.stringify(eventData)
        });
    }

    async deleteEvent(id) {
        return this.request(`/events/${id}`, {
            method: 'DELETE'
        });
    }

    // Participant endpoints
    async listRegions() {
        return this.request('/participants/regions');
    }

    async createRegion(name) {
        return this.request('/participants/regions', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
    }

    async listMissions() {
        return this.request('/participants/missions');
    }

    async createMission(missionData) {
        return this.request('/participants/missions', {
            method: 'POST',
            body: JSON.stringify(missionData)
        });
    }

    async listParticipants() {
        return this.request('/participants');
    }

    async createParticipant(participantData) {
        return this.request('/participants', {
            method: 'POST',
            body: JSON.stringify(participantData)
        });
    }

    async updateParticipant(id, participantData) {
        return this.request(`/participants/${id}`, {
            method: 'PUT',
            body: JSON.stringify(participantData)
        });
    }

    async deleteParticipant(id) {
        return this.request(`/participants/${id}`, {
            method: 'DELETE'
        });
    }

    async getParticipantSchedule(id) {
        return this.request(`/participants/${id}/schedule`);
    }

    async registerParticipant(registrationData) {
        return this.request('/participants/register', {
            method: 'POST',
            body: JSON.stringify(registrationData)
        });
    }

    async unregisterParticipant(eventId, participantId) {
        return this.request(`/participants/register/${eventId}/${participantId}`, {
            method: 'DELETE'
        });
    }

    // Score endpoints
    async listJudges() {
        return this.request('/scores/judges');
    }

    async createJudge(judgeData) {
        return this.request('/scores/judges', {
            method: 'POST',
            body: JSON.stringify(judgeData)
        });
    }

    async enterScores(scoreData) {
        return this.request('/scores', {
            method: 'POST',
            body: JSON.stringify(scoreData)
        });
    }

    async getEventScores(eventId) {
        return this.request(`/scores/event/${eventId}`);
    }

    async calculateResults(eventId) {
        return this.request(`/scores/calculate/${eventId}`, {
            method: 'POST'
        });
    }

    async getEventResults(eventId, status = null) {
        const query = status ? `?status=${status}` : '';
        return this.request(`/scores/results/${eventId}${query}`);
    }

    async verifyResults(eventId) {
        return this.request(`/scores/verify/${eventId}`, {
            method: 'POST'
        });
    }

    async publishResults(eventId) {
        return this.request(`/scores/publish/${eventId}`, {
            method: 'POST'
        });
    }

    async getChampionshipStandings() {
        return this.request('/scores/championship');
    }

    async toggleChampionshipVisibility(visible) {
        return this.request('/scores/championship/visibility', {
            method: 'POST',
            body: JSON.stringify({ visible })
        });
    }

    // Appeal endpoints
    async submitAppeal(appealData) {
        return this.request('/appeals', {
            method: 'POST',
            body: JSON.stringify(appealData)
        });
    }

    async listAppeals(eventId = null, status = null) {
        let query = '?';
        if (eventId) query += `eventId=${eventId}&`;
        if (status) query += `status=${status}&`;
        return this.request(`/appeals${query}`);
    }

    async updateAppeal(id, appealData) {
        return this.request(`/appeals/${id}`, {
            method: 'PUT',
            body: JSON.stringify(appealData)
        });
    }

    // Export endpoints
    getParticipantPDFUrl(participantNumber) {
        return `${this.baseURL}/exports/participant/${participantNumber}/pdf`;
    }

    getParticipantExcelUrl(participantNumber) {
        return `${this.baseURL}/exports/participant/${participantNumber}/excel`;
    }

    getEventResultsExcelUrl(eventId) {
        return `${this.baseURL}/exports/event/${eventId}/excel`;
    }

    downloadFile(url) {
        const link = document.createElement('a');
        link.href = url;
        link.download = '';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// Create global API instance
const api = new API();
