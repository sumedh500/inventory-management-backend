const query = require('../database').query;
const bcrypt = require('bcrypt');
const jwt = require ('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_change_me';
const JWT_EXPIRES = '7d';

// Create user
async function createUser(email, password) {
    try {

        if (!email || !password) return { status: 400, message: 'email & password required' };

        const dup = await query('SELECT 1 FROM users WHERE email = ?', [email]);
        if (dup.length) return { status: 409, message: 'email in use' };

        const hash = await bcrypt.hash(password, 12);
        await query('INSERT INTO users (email, password_hash) VALUES (?, ?)', [email, hash]);

        return { status: 200, message: 'user created' };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function findUserByEmail(email) {
    try {
        const users = await query('SELECT * FROM users WHERE email = ?', [email]);
        return users[0];
    } catch (error) {
        console.log(error);
        return null;
    }
}

async function verifyPassword(password, hash) {
    try {
        return await bcrypt.compare(password, hash);
    } catch (error) {
        console.log(error);
        return false;
    }
}

async function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

module.exports = { createUser, findUserByEmail, verifyPassword, signToken };
