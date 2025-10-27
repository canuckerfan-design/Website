const db = require('../config/database');

const listCategories = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT ec.*,
                json_agg(
                    json_build_object(
                        'id', cc.id,
                        'criteriaNumber', cc.criteria_number,
                        'criteriaName', cc.criteria_name,
                        'maxPoints', cc.max_points,
                        'weightagePercentage', cc.weightage_percentage
                    ) ORDER BY cc.criteria_number
                ) as criteria
            FROM event_categories ec
            LEFT JOIN category_criteria cc ON ec.id = cc.category_id
            GROUP BY ec.id
            ORDER BY ec.name
        `);

        res.json({ categories: result.rows });
    } catch (error) {
        console.error('List categories error:', error);
        res.status(500).json({ error: 'Failed to list categories' });
    }
};

const createCategory = async (req, res) => {
    const client = await db.getClient();
    try {
        const { name, description, criteria } = req.body;

        if (!name || !criteria || criteria.length !== 5) {
            return res.status(400).json({ error: 'Name and 5 criteria are required' });
        }

        await client.query('BEGIN');

        const categoryResult = await client.query(
            'INSERT INTO event_categories (name, description) VALUES ($1, $2) RETURNING *',
            [name, description]
        );

        const categoryId = categoryResult.rows[0].id;

        for (const criterion of criteria) {
            await client.query(
                'INSERT INTO category_criteria (category_id, criteria_number, criteria_name, max_points, weightage_percentage) VALUES ($1, $2, $3, $4, $5)',
                [categoryId, criterion.criteriaNumber, criterion.criteriaName, criterion.maxPoints, criterion.weightagePercentage]
            );
        }

        await client.query('COMMIT');

        const result = await db.query(
            'SELECT * FROM event_categories WHERE id = $1',
            [categoryId]
        );

        res.status(201).json({ category: result.rows[0] });
    } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Category name already exists' });
        }
        console.error('Create category error:', error);
        res.status(500).json({ error: 'Failed to create category' });
    } finally {
        client.release();
    }
};

const updateCategory = async (req, res) => {
    const client = await db.getClient();
    try {
        const { id } = req.params;
        const { name, description, criteria } = req.body;

        await client.query('BEGIN');

        if (name || description) {
            await client.query(
                'UPDATE event_categories SET name = COALESCE($1, name), description = COALESCE($2, description), updated_at = CURRENT_TIMESTAMP WHERE id = $3',
                [name, description, id]
            );
        }

        if (criteria && criteria.length === 5) {
            await client.query('DELETE FROM category_criteria WHERE category_id = $1', [id]);

            for (const criterion of criteria) {
                await client.query(
                    'INSERT INTO category_criteria (category_id, criteria_number, criteria_name, max_points, weightage_percentage) VALUES ($1, $2, $3, $4, $5)',
                    [id, criterion.criteriaNumber, criterion.criteriaName, criterion.maxPoints, criterion.weightagePercentage]
                );
            }
        }

        await client.query('COMMIT');

        const result = await db.query('SELECT * FROM event_categories WHERE id = $1', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.json({ category: result.rows[0] });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update category error:', error);
        res.status(500).json({ error: 'Failed to update category' });
    } finally {
        client.release();
    }
};

const deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM event_categories WHERE id = $1 RETURNING *', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.json({ message: 'Category deleted successfully' });
    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({ error: 'Cannot delete category with associated events' });
        }
        console.error('Delete category error:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
};

const listEvents = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT e.*, ec.name as category_name,
                (SELECT COUNT(*) FROM event_registrations WHERE event_id = e.id) as participant_count
            FROM events e
            JOIN event_categories ec ON e.category_id = ec.id
            ORDER BY e.event_date, e.start_time
        `);

        res.json({ events: result.rows });
    } catch (error) {
        console.error('List events error:', error);
        res.status(500).json({ error: 'Failed to list events' });
    }
};

const createEvent = async (req, res) => {
    try {
        const { name, categoryId, eventDate, startTime, endTime, stageLocation, ageGroup } = req.body;

        if (!name || !categoryId || !eventDate) {
            return res.status(400).json({ error: 'Name, category, and date are required' });
        }

        const result = await db.query(
            'INSERT INTO events (name, category_id, event_date, start_time, end_time, stage_location, age_group) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [name, categoryId, eventDate, startTime, endTime, stageLocation, ageGroup]
        );

        res.status(201).json({ event: result.rows[0] });
    } catch (error) {
        console.error('Create event error:', error);
        res.status(500).json({ error: 'Failed to create event' });
    }
};

const updateEvent = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, categoryId, eventDate, startTime, endTime, stageLocation, ageGroup, isActive } = req.body;

        const result = await db.query(
            `UPDATE events SET
                name = COALESCE($1, name),
                category_id = COALESCE($2, category_id),
                event_date = COALESCE($3, event_date),
                start_time = COALESCE($4, start_time),
                end_time = COALESCE($5, end_time),
                stage_location = COALESCE($6, stage_location),
                age_group = COALESCE($7, age_group),
                is_active = COALESCE($8, is_active),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $9 RETURNING *`,
            [name, categoryId, eventDate, startTime, endTime, stageLocation, ageGroup, isActive, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }

        res.json({ event: result.rows[0] });
    } catch (error) {
        console.error('Update event error:', error);
        res.status(500).json({ error: 'Failed to update event' });
    }
};

const deleteEvent = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM events WHERE id = $1 RETURNING *', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }

        res.json({ message: 'Event deleted successfully' });
    } catch (error) {
        console.error('Delete event error:', error);
        res.status(500).json({ error: 'Failed to delete event' });
    }
};

const getEventDetails = async (req, res) => {
    try {
        const { id } = req.params;

        const eventResult = await db.query(`
            SELECT e.*, ec.name as category_name
            FROM events e
            JOIN event_categories ec ON e.category_id = ec.id
            WHERE e.id = $1
        `, [id]);

        if (eventResult.rows.length === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }

        const criteriaResult = await db.query(`
            SELECT cc.*
            FROM category_criteria cc
            JOIN events e ON cc.category_id = e.category_id
            WHERE e.id = $1
            ORDER BY cc.criteria_number
        `, [id]);

        const participantsResult = await db.query(`
            SELECT p.*, m.name as mission_name, r.name as region_name, er.group_name
            FROM event_registrations er
            JOIN participants p ON er.participant_id = p.id
            JOIN missions m ON p.mission_id = m.id
            JOIN regions r ON m.region_id = r.id
            WHERE er.event_id = $1
            ORDER BY p.participant_number
        `, [id]);

        res.json({
            event: eventResult.rows[0],
            criteria: criteriaResult.rows,
            participants: participantsResult.rows
        });
    } catch (error) {
        console.error('Get event details error:', error);
        res.status(500).json({ error: 'Failed to get event details' });
    }
};

module.exports = {
    listCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    listEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    getEventDetails
};
