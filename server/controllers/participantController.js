const db = require('../config/database');

const listRegions = async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM regions ORDER BY name');
        res.json({ regions: result.rows });
    } catch (error) {
        console.error('List regions error:', error);
        res.status(500).json({ error: 'Failed to list regions' });
    }
};

const createRegion = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Region name is required' });
        }

        const result = await db.query(
            'INSERT INTO regions (name) VALUES ($1) RETURNING *',
            [name]
        );

        res.status(201).json({ region: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Region already exists' });
        }
        console.error('Create region error:', error);
        res.status(500).json({ error: 'Failed to create region' });
    }
};

const listMissions = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT m.*, r.name as region_name
            FROM missions m
            JOIN regions r ON m.region_id = r.id
            ORDER BY r.name, m.name
        `);

        res.json({ missions: result.rows });
    } catch (error) {
        console.error('List missions error:', error);
        res.status(500).json({ error: 'Failed to list missions' });
    }
};

const createMission = async (req, res) => {
    try {
        const { name, regionId } = req.body;

        if (!name || !regionId) {
            return res.status(400).json({ error: 'Mission name and region are required' });
        }

        const result = await db.query(
            'INSERT INTO missions (name, region_id) VALUES ($1, $2) RETURNING *',
            [name, regionId]
        );

        res.status(201).json({ mission: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Mission already exists in this region' });
        }
        console.error('Create mission error:', error);
        res.status(500).json({ error: 'Failed to create mission' });
    }
};

const listParticipants = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT p.*, m.name as mission_name, r.name as region_name,
                (SELECT COUNT(*) FROM event_registrations WHERE participant_id = p.id) as event_count
            FROM participants p
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            ORDER BY p.participant_number
        `);

        res.json({ participants: result.rows });
    } catch (error) {
        console.error('List participants error:', error);
        res.status(500).json({ error: 'Failed to list participants' });
    }
};

const createParticipant = async (req, res) => {
    try {
        const { fullName, age, missionId, contactEmail, contactPhone } = req.body;

        if (!fullName || !missionId) {
            return res.status(400).json({ error: 'Full name and mission are required' });
        }

        const numberResult = await db.query('SELECT generate_participant_number() as number');
        const participantNumber = numberResult.rows[0].number;

        const result = await db.query(
            'INSERT INTO participants (participant_number, full_name, age, mission_id, contact_email, contact_phone) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [participantNumber, fullName, age, missionId, contactEmail, contactPhone]
        );

        res.status(201).json({ participant: result.rows[0] });
    } catch (error) {
        console.error('Create participant error:', error);
        res.status(500).json({ error: 'Failed to create participant' });
    }
};

const updateParticipant = async (req, res) => {
    try {
        const { id } = req.params;
        const { fullName, age, missionId, contactEmail, contactPhone } = req.body;

        const result = await db.query(
            `UPDATE participants SET
                full_name = COALESCE($1, full_name),
                age = COALESCE($2, age),
                mission_id = COALESCE($3, mission_id),
                contact_email = COALESCE($4, contact_email),
                contact_phone = COALESCE($5, contact_phone),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $6 RETURNING *`,
            [fullName, age, missionId, contactEmail, contactPhone, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }

        res.json({ participant: result.rows[0] });
    } catch (error) {
        console.error('Update participant error:', error);
        res.status(500).json({ error: 'Failed to update participant' });
    }
};

const deleteParticipant = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM participants WHERE id = $1 RETURNING *', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }

        res.json({ message: 'Participant deleted successfully' });
    } catch (error) {
        console.error('Delete participant error:', error);
        res.status(500).json({ error: 'Failed to delete participant' });
    }
};

const registerParticipant = async (req, res) => {
    try {
        const { eventId, participantId, isGroup, groupName } = req.body;

        if (!eventId || !participantId) {
            return res.status(400).json({ error: 'Event and participant are required' });
        }

        // Check for scheduling conflicts
        const conflictCheck = await db.query(`
            SELECT e1.name, e1.start_time, e1.end_time, e1.stage_location
            FROM event_registrations er
            JOIN events e1 ON er.event_id = e1.id
            JOIN events e2 ON e2.id = $1
            WHERE er.participant_id = $2
            AND e1.event_date = e2.event_date
            AND e1.id != e2.id
            AND (
                (e1.start_time, e1.end_time) OVERLAPS (e2.start_time, e2.end_time)
                OR e1.start_time IS NULL OR e2.start_time IS NULL
            )
        `, [eventId, participantId]);

        if (conflictCheck.rows.length > 0) {
            return res.status(409).json({
                error: 'Scheduling conflict detected',
                conflicts: conflictCheck.rows
            });
        }

        const result = await db.query(
            'INSERT INTO event_registrations (event_id, participant_id, is_group, group_name) VALUES ($1, $2, $3, $4) RETURNING *',
            [eventId, participantId, isGroup, groupName]
        );

        res.status(201).json({ registration: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Participant already registered for this event' });
        }
        console.error('Register participant error:', error);
        res.status(500).json({ error: 'Failed to register participant' });
    }
};

const unregisterParticipant = async (req, res) => {
    try {
        const { eventId, participantId } = req.params;

        const result = await db.query(
            'DELETE FROM event_registrations WHERE event_id = $1 AND participant_id = $2 RETURNING *',
            [eventId, participantId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Registration not found' });
        }

        res.json({ message: 'Participant unregistered successfully' });
    } catch (error) {
        console.error('Unregister participant error:', error);
        res.status(500).json({ error: 'Failed to unregister participant' });
    }
};

const getParticipantSchedule = async (req, res) => {
    try {
        const { id } = req.params;

        const participantResult = await db.query(`
            SELECT p.*, m.name as mission_name, r.name as region_name
            FROM participants p
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE p.id = $1
        `, [id]);

        if (participantResult.rows.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }

        const eventsResult = await db.query(`
            SELECT e.*, ec.name as category_name, er.group_name
            FROM event_registrations er
            JOIN events e ON er.event_id = e.id
            JOIN event_categories ec ON e.category_id = ec.id
            WHERE er.participant_id = $1
            ORDER BY e.event_date, e.start_time
        `, [id]);

        res.json({
            participant: participantResult.rows[0],
            events: eventsResult.rows
        });
    } catch (error) {
        console.error('Get participant schedule error:', error);
        res.status(500).json({ error: 'Failed to get participant schedule' });
    }
};

module.exports = {
    listRegions,
    createRegion,
    listMissions,
    createMission,
    listParticipants,
    createParticipant,
    updateParticipant,
    deleteParticipant,
    registerParticipant,
    unregisterParticipant,
    getParticipantSchedule
};
