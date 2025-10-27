const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const initDatabase = async () => {
    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD,
        database: 'postgres' // Connect to default database first
    });

    try {
        await client.connect();
        console.log('Connected to PostgreSQL server');

        // Check if database exists
        const dbName = process.env.DB_NAME || 'talent_competition';
        const dbCheck = await client.query(
            'SELECT 1 FROM pg_database WHERE datname = $1',
            [dbName]
        );

        if (dbCheck.rows.length === 0) {
            console.log(`Creating database: ${dbName}`);
            await client.query(`CREATE DATABASE ${dbName}`);
            console.log('Database created successfully');
        } else {
            console.log(`Database ${dbName} already exists`);
        }

        await client.end();

        // Connect to the newly created database and run schema
        const appClient = new Client({
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            database: dbName,
            user: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD
        });

        await appClient.connect();
        console.log(`Connected to database: ${dbName}`);

        // Read and execute schema file
        const schemaPath = path.join(__dirname, '../database-schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');

        console.log('Executing database schema...');
        await appClient.query(schema);
        console.log('Schema created successfully');

        await appClient.end();
        console.log('\nDatabase initialization complete!');
        console.log('You can now run: npm run seed (to add sample data)');
        console.log('Or run: npm start (to start the server)');

    } catch (error) {
        console.error('Error initializing database:', error);
        process.exit(1);
    }
};

initDatabase();
