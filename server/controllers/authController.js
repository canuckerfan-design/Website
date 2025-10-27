const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        const result = await db.query(
            'SELECT id, username, password_hash, full_name, role, is_active FROM users WHERE username = $1',
            [username]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = result.rows[0];

        if (!user.is_active) {
            return res.status(401).json({ error: 'Account is inactive' });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password_hash);

        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { userId: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
};

const getCurrentUser = async (req, res) => {
    try {
        res.json({
            user: {
                id: req.user.id,
                username: req.user.username,
                fullName: req.user.full_name,
                role: req.user.role
            }
        });
    } catch (error) {
        console.error('Get current user error:', error);
        res.status(500).json({ error: 'Failed to get user info' });
    }
};

const createUser = async (req, res) => {
    try {
        const { username, password, fullName, role } = req.body;

        if (!username || !password || !fullName || !role) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        const validRoles = ['superadmin', 'admin', 'dataentry', 'verifier', 'viewer'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: 'Invalid role' });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const result = await db.query(
            'INSERT INTO users (username, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id, username, full_name, role',
            [username, passwordHash, fullName, role]
        );

        res.status(201).json({ user: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Username already exists' });
        }
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Failed to create user' });
    }
};

const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { fullName, role, isActive, password } = req.body;

        let query = 'UPDATE users SET updated_at = CURRENT_TIMESTAMP';
        const params = [];
        let paramCount = 1;

        if (fullName !== undefined) {
            query += `, full_name = $${paramCount}`;
            params.push(fullName);
            paramCount++;
        }

        if (role !== undefined) {
            const validRoles = ['superadmin', 'admin', 'dataentry', 'verifier', 'viewer'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({ error: 'Invalid role' });
            }
            query += `, role = $${paramCount}`;
            params.push(role);
            paramCount++;
        }

        if (isActive !== undefined) {
            query += `, is_active = $${paramCount}`;
            params.push(isActive);
            paramCount++;
        }

        if (password) {
            const passwordHash = await bcrypt.hash(password, 10);
            query += `, password_hash = $${paramCount}`;
            params.push(passwordHash);
            paramCount++;
        }

        query += ` WHERE id = $${paramCount} RETURNING id, username, full_name, role, is_active`;
        params.push(id);

        const result = await db.query(query, params);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ user: result.rows[0] });
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Failed to update user' });
    }
};

const listUsers = async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, username, full_name, role, is_active, created_at FROM users ORDER BY created_at DESC'
        );

        res.json({ users: result.rows });
    } catch (error) {
        console.error('List users error:', error);
        res.status(500).json({ error: 'Failed to list users' });
    }
};

module.exports = {
    login,
    getCurrentUser,
    createUser,
    updateUser,
    listUsers
};
