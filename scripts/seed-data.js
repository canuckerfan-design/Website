const bcrypt = require('bcryptjs');
const { Client } = require('pg');
require('dotenv').config();

const seedData = async () => {
    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'talent_competition',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD
    });

    try {
        await client.connect();
        console.log('Connected to database');

        // Create superadmin user
        const passwordHash = await bcrypt.hash('admin123', 10);

        await client.query(`
            INSERT INTO users (username, password_hash, full_name, role)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (username) DO NOTHING
        `, ['admin', passwordHash, 'System Administrator', 'superadmin']);
        console.log('Created superadmin user (username: admin, password: admin123)');

        // Create sample regions
        const region1 = await client.query(`
            INSERT INTO regions (name) VALUES ('North Region')
            ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
        `);
        const region2 = await client.query(`
            INSERT INTO regions (name) VALUES ('South Region')
            ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
        `);
        console.log('Created sample regions');

        // Create sample missions
        await client.query(`
            INSERT INTO missions (name, region_id) VALUES
            ('Mission A', $1),
            ('Mission B', $1),
            ('Mission C', $2),
            ('Mission D', $2)
            ON CONFLICT (name, region_id) DO NOTHING
        `, [region1.rows[0].id, region2.rows[0].id]);
        console.log('Created sample missions');

        // Create sample event categories with criteria
        const soloSongCategory = await client.query(`
            INSERT INTO event_categories (name, description)
            VALUES ('Solo Song', 'Individual singing performance')
            ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
        `);

        await client.query(`
            INSERT INTO category_criteria (category_id, criteria_number, criteria_name, max_points, weightage_percentage)
            VALUES
            ($1, 1, 'Vocal Quality', 40, 35),
            ($1, 2, 'Expression & Emotion', 40, 30),
            ($1, 3, 'Stage Presence', 30, 15),
            ($1, 4, 'Rhythm & Timing', 30, 12),
            ($1, 5, 'Overall Performance', 30, 8)
            ON CONFLICT (category_id, criteria_number) DO NOTHING
        `, [soloSongCategory.rows[0].id]);

        const groupDanceCategory = await client.query(`
            INSERT INTO event_categories (name, description)
            VALUES ('Group Dance', 'Group dance performance')
            ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
            RETURNING id
        `);

        await client.query(`
            INSERT INTO category_criteria (category_id, criteria_number, criteria_name, max_points, weightage_percentage)
            VALUES
            ($1, 1, 'Choreography', 40, 35),
            ($1, 2, 'Synchronization', 40, 30),
            ($1, 3, 'Energy & Enthusiasm', 30, 15),
            ($1, 4, 'Costume & Presentation', 30, 12),
            ($1, 5, 'Creativity', 30, 8)
            ON CONFLICT (category_id, criteria_number) DO NOTHING
        `, [groupDanceCategory.rows[0].id]);

        console.log('Created sample event categories with criteria');

        // Create sample judges
        await client.query(`
            INSERT INTO judges (judge_number, full_name, email)
            VALUES
            (0, 'Judge Zero', 'judge0@example.com'),
            (1, 'Judge One', 'judge1@example.com'),
            (2, 'Judge Two', 'judge2@example.com')
            ON CONFLICT DO NOTHING
        `);
        console.log('Created sample judges');

        await client.end();
        console.log('\nSeed data created successfully!');
        console.log('\nLogin credentials:');
        console.log('Username: admin');
        console.log('Password: admin123');
        console.log('\nYou can now run: npm start');

    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
};

seedData();
