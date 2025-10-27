const db = require('../config/database');

const submitAppeal = async (req, res) => {
    try {
        const { eventId, participantId, appealReason } = req.body;

        if (!eventId || !participantId || !appealReason) {
            return res.status(400).json({ error: 'Event, participant, and reason are required' });
        }

        // Check if results are in the 30-minute appeal window
        const resultCheck = await db.query(`
            SELECT published_at
            FROM event_results
            WHERE event_id = $1 AND participant_id = $2 AND status = 'published'
        `, [eventId, participantId]);

        if (resultCheck.rows.length === 0) {
            return res.status(400).json({ error: 'Results not yet published for this participant' });
        }

        const publishedTime = new Date(resultCheck.rows[0].published_at);
        const now = new Date();
        const minutesSincePublish = (now - publishedTime) / (1000 * 60);
        const appealWindow = parseInt(process.env.RESULTS_REVEAL_DELAY_MINUTES || '30');

        if (minutesSincePublish > appealWindow) {
            return res.status(400).json({ error: 'Appeal window has closed' });
        }

        const result = await db.query(
            'INSERT INTO appeals (event_id, participant_id, appeal_reason) VALUES ($1, $2, $3) RETURNING *',
            [eventId, participantId, appealReason]
        );

        res.status(201).json({
            appeal: result.rows[0],
            appealCost: process.env.APPEAL_COST || '25',
            minutesRemaining: Math.ceil(appealWindow - minutesSincePublish)
        });
    } catch (error) {
        console.error('Submit appeal error:', error);
        res.status(500).json({ error: 'Failed to submit appeal' });
    }
};

const listAppeals = async (req, res) => {
    try {
        const { eventId, status } = req.query;

        let query = `
            SELECT a.*,
                p.participant_number,
                p.full_name as participant_name,
                e.name as event_name,
                u.full_name as resolved_by_name
            FROM appeals a
            JOIN participants p ON a.participant_id = p.id
            JOIN events e ON a.event_id = e.id
            LEFT JOIN users u ON a.resolved_by = u.id
            WHERE 1=1
        `;

        const params = [];
        let paramCount = 1;

        if (eventId) {
            query += ` AND a.event_id = $${paramCount}`;
            params.push(eventId);
            paramCount++;
        }

        if (status) {
            query += ` AND a.appeal_status = $${paramCount}`;
            params.push(status);
            paramCount++;
        }

        query += ' ORDER BY a.submitted_at DESC';

        const result = await db.query(query, params);

        res.json({ appeals: result.rows });
    } catch (error) {
        console.error('List appeals error:', error);
        res.status(500).json({ error: 'Failed to list appeals' });
    }
};

const updateAppeal = async (req, res) => {
    try {
        const { id } = req.params;
        const { paymentReceived, appealStatus, resolutionNotes } = req.body;

        let query = 'UPDATE appeals SET';
        const params = [];
        let paramCount = 1;
        const updates = [];

        if (paymentReceived !== undefined) {
            updates.push(`payment_received = $${paramCount}`);
            params.push(paymentReceived);
            paramCount++;
        }

        if (appealStatus) {
            updates.push(`appeal_status = $${paramCount}`);
            params.push(appealStatus);
            paramCount++;

            if (['approved', 'rejected'].includes(appealStatus)) {
                updates.push(`resolved_at = CURRENT_TIMESTAMP`);
                updates.push(`resolved_by = $${paramCount}`);
                params.push(req.user.id);
                paramCount++;
            }
        }

        if (resolutionNotes !== undefined) {
            updates.push(`resolution_notes = $${paramCount}`);
            params.push(resolutionNotes);
            paramCount++;
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No updates provided' });
        }

        query += ' ' + updates.join(', ') + ` WHERE id = $${paramCount} RETURNING *`;
        params.push(id);

        const result = await db.query(query, params);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Appeal not found' });
        }

        res.json({ appeal: result.rows[0] });
    } catch (error) {
        console.error('Update appeal error:', error);
        res.status(500).json({ error: 'Failed to update appeal' });
    }
};

module.exports = {
    submitAppeal,
    listAppeals,
    updateAppeal
};
