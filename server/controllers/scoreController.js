const db = require('../config/database');

const listJudges = async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM judges ORDER BY judge_number');
        res.json({ judges: result.rows });
    } catch (error) {
        console.error('List judges error:', error);
        res.status(500).json({ error: 'Failed to list judges' });
    }
};

const createJudge = async (req, res) => {
    try {
        const { judgeNumber, fullName, email } = req.body;

        if (judgeNumber === undefined || !fullName) {
            return res.status(400).json({ error: 'Judge number and full name are required' });
        }

        if (![0, 1, 2].includes(judgeNumber)) {
            return res.status(400).json({ error: 'Judge number must be 0, 1, or 2' });
        }

        const result = await db.query(
            'INSERT INTO judges (judge_number, full_name, email) VALUES ($1, $2, $3) RETURNING *',
            [judgeNumber, fullName, email]
        );

        res.status(201).json({ judge: result.rows[0] });
    } catch (error) {
        console.error('Create judge error:', error);
        res.status(500).json({ error: 'Failed to create judge' });
    }
};

const enterScores = async (req, res) => {
    try {
        const { eventId, participantId, judgeId, criteria1, criteria2, criteria3, criteria4, criteria5 } = req.body;

        if (!eventId || !participantId || !judgeId) {
            return res.status(400).json({ error: 'Event, participant, and judge are required' });
        }

        // Get criteria weightage for this event
        const criteriaResult = await db.query(`
            SELECT cc.criteria_number, cc.max_points, cc.weightage_percentage
            FROM category_criteria cc
            JOIN events e ON cc.category_id = e.category_id
            WHERE e.id = $1
            ORDER BY cc.criteria_number
        `, [eventId]);

        if (criteriaResult.rows.length !== 5) {
            return res.status(400).json({ error: 'Event criteria not properly configured' });
        }

        const criteria = criteriaResult.rows;
        const scores = [criteria1, criteria2, criteria3, criteria4, criteria5];

        // Validate scores against max points
        for (let i = 0; i < 5; i++) {
            if (scores[i] !== null && scores[i] !== undefined) {
                if (scores[i] < 0 || scores[i] > criteria[i].max_points) {
                    return res.status(400).json({
                        error: `Criteria ${i + 1} score must be between 0 and ${criteria[i].max_points}`
                    });
                }
            }
        }

        // Calculate weighted total
        let totalScore = 0;
        for (let i = 0; i < 5; i++) {
            if (scores[i] !== null && scores[i] !== undefined) {
                totalScore += scores[i] * (criteria[i].weightage_percentage / 100);
            }
        }

        const result = await db.query(
            `INSERT INTO scores (event_id, participant_id, judge_id, criteria_1, criteria_2, criteria_3, criteria_4, criteria_5, total_score, entered_by)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (event_id, participant_id, judge_id)
            DO UPDATE SET
                criteria_1 = $4,
                criteria_2 = $5,
                criteria_3 = $6,
                criteria_4 = $7,
                criteria_5 = $8,
                total_score = $9,
                entered_by = $10,
                entered_at = CURRENT_TIMESTAMP
            RETURNING *`,
            [eventId, participantId, judgeId, criteria1, criteria2, criteria3, criteria4, criteria5, totalScore, req.user.id]
        );

        res.status(201).json({ score: result.rows[0] });
    } catch (error) {
        console.error('Enter scores error:', error);
        res.status(500).json({ error: 'Failed to enter scores' });
    }
};

const getEventScores = async (req, res) => {
    try {
        const { eventId } = req.params;

        const result = await db.query(`
            SELECT s.*,
                p.participant_number,
                p.full_name as participant_name,
                j.judge_number,
                j.full_name as judge_name,
                u.full_name as entered_by_name
            FROM scores s
            JOIN participants p ON s.participant_id = p.id
            JOIN judges j ON s.judge_id = j.id
            LEFT JOIN users u ON s.entered_by = u.id
            WHERE s.event_id = $1
            ORDER BY p.participant_number, j.judge_number
        `, [eventId]);

        res.json({ scores: result.rows });
    } catch (error) {
        console.error('Get event scores error:', error);
        res.status(500).json({ error: 'Failed to get event scores' });
    }
};

const calculateResults = async (req, res) => {
    try {
        const { eventId } = req.params;

        await db.query('SELECT calculate_event_results($1)', [eventId]);

        const result = await db.query(`
            SELECT er.*,
                p.participant_number,
                p.full_name as participant_name,
                m.name as mission_name,
                r.name as region_name
            FROM event_results er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.event_id = $1
            ORDER BY er.rank_position
        `, [eventId]);

        res.json({ results: result.rows });
    } catch (error) {
        console.error('Calculate results error:', error);
        res.status(500).json({ error: 'Failed to calculate results' });
    }
};

const getEventResults = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { status } = req.query;

        let query = `
            SELECT er.*,
                p.participant_number,
                p.full_name as participant_name,
                m.name as mission_name,
                r.name as region_name
            FROM event_results er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.event_id = $1
        `;

        const params = [eventId];

        if (status) {
            query += ' AND er.status = $2';
            params.push(status);
        }

        query += ' ORDER BY er.rank_position';

        const result = await db.query(query, params);

        // Check if 30-minute reveal window is active
        const publishedResult = result.rows.find(r => r.status === 'published' && r.published_at);
        let showNames = true;

        if (publishedResult) {
            const publishedTime = new Date(publishedResult.published_at);
            const now = new Date();
            const minutesSincePublish = (now - publishedTime) / (1000 * 60);
            const revealDelay = parseInt(process.env.RESULTS_REVEAL_DELAY_MINUTES || '30');

            if (minutesSincePublish < revealDelay) {
                showNames = false;
            }
        }

        res.json({
            results: result.rows,
            showNames,
            minutesUntilReveal: showNames ? 0 : Math.ceil(30 - ((new Date() - new Date(publishedResult.published_at)) / (1000 * 60)))
        });
    } catch (error) {
        console.error('Get event results error:', error);
        res.status(500).json({ error: 'Failed to get event results' });
    }
};

const verifyResults = async (req, res) => {
    try {
        const { eventId } = req.params;

        const result = await db.query(
            `UPDATE event_results SET
                status = 'verified',
                verified_by = $1,
                verified_at = CURRENT_TIMESTAMP
            WHERE event_id = $2 AND status = 'draft'
            RETURNING *`,
            [req.user.id, eventId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'No draft results found to verify' });
        }

        res.json({ message: 'Results verified successfully', results: result.rows });
    } catch (error) {
        console.error('Verify results error:', error);
        res.status(500).json({ error: 'Failed to verify results' });
    }
};

const publishResults = async (req, res) => {
    try {
        const { eventId } = req.params;

        const result = await db.query(
            `UPDATE event_results SET
                status = 'published',
                published_at = CURRENT_TIMESTAMP
            WHERE event_id = $1 AND status = 'verified'
            RETURNING *`,
            [eventId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'No verified results found to publish' });
        }

        res.json({ message: 'Results published successfully', results: result.rows });
    } catch (error) {
        console.error('Publish results error:', error);
        res.status(500).json({ error: 'Failed to publish results' });
    }
};

const getChampionshipStandings = async (req, res) => {
    try {
        // Mission standings
        const missionStandings = await db.query(`
            SELECT
                m.id as mission_id,
                m.name as mission_name,
                r.name as region_name,
                SUM(er.final_score) as total_score,
                COUNT(DISTINCT er.participant_id) as participant_count,
                COUNT(DISTINCT er.event_id) as event_count
            FROM event_results er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.status = 'published'
            GROUP BY m.id, m.name, r.name
            ORDER BY total_score DESC
        `);

        // Region standings
        const regionStandings = await db.query(`
            SELECT
                r.id as region_id,
                r.name as region_name,
                SUM(er.final_score) as total_score,
                COUNT(DISTINCT p.id) as participant_count,
                COUNT(DISTINCT p.mission_id) as mission_count,
                COUNT(DISTINCT er.event_id) as event_count
            FROM event_results er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.status = 'published'
            GROUP BY r.id, r.name
            ORDER BY total_score DESC
        `);

        // Check visibility setting
        const visibilitySetting = await db.query(
            'SELECT setting_value FROM championship_settings WHERE setting_key = $1',
            ['championship_visible']
        );

        const isVisible = visibilitySetting.rows.length > 0 ?
            visibilitySetting.rows[0].setting_value === 'true' : false;

        res.json({
            missionStandings: missionStandings.rows,
            regionStandings: regionStandings.rows,
            isVisible
        });
    } catch (error) {
        console.error('Get championship standings error:', error);
        res.status(500).json({ error: 'Failed to get championship standings' });
    }
};

const toggleChampionshipVisibility = async (req, res) => {
    try {
        const { visible } = req.body;

        const result = await db.query(
            `INSERT INTO championship_settings (setting_key, setting_value, updated_by)
            VALUES ('championship_visible', $1, $2)
            ON CONFLICT (setting_key)
            DO UPDATE SET setting_value = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
            RETURNING *`,
            [visible ? 'true' : 'false', req.user.id]
        );

        res.json({ setting: result.rows[0] });
    } catch (error) {
        console.error('Toggle championship visibility error:', error);
        res.status(500).json({ error: 'Failed to toggle championship visibility' });
    }
};

module.exports = {
    listJudges,
    createJudge,
    enterScores,
    getEventScores,
    calculateResults,
    getEventResults,
    verifyResults,
    publishResults,
    getChampionshipStandings,
    toggleChampionshipVisibility
};
