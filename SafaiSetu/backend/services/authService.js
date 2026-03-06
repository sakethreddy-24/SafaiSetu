/**
 * Authentication Service
 * Handles admin authentication with bcrypt password hashing and JWT tokens
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// JWT secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'smartwaste-admin-secret-key-2026';
const JWT_EXPIRES_IN = '24h';

// Admin credentials store (in production, use a database)
// Passwords are pre-hashed with bcrypt
const adminCredentials = [
    {
        adminId: 'TS1234EH',
        name: 'Admin User 1',
        // Password: 'admin123' (hashed)
        passwordHash: '$2b$10$0577jbZESBoJnCqI6zX6HO3D0tKapKVyLMhYA493uouPo1mPbfspO',
        role: 'ADMIN',
        assignedLocation: 1 // Downtown
    },
    {
        adminId: 'TS5678AB',
        name: 'Admin User 2',
        // Password: 'password456' (hashed)
        passwordHash: '$2b$10$ytMiglOQxD5D00kpwLHb9eJ4MDWYdIP1kGu4D7no7iUjxU3WZCfnK',
        role: 'ADMIN',
        assignedLocation: 2 // Suburb North
    }
];

/**
 * Hash a password
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
async function hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
}

/**
 * Verify password against hash
 * @param {string} password - Plain text password
 * @param {string} hash - Stored password hash
 * @returns {Promise<boolean>}
 */
async function verifyPassword(password, hash) {
    return bcrypt.compare(password, hash);
}

/**
 * Generate JWT token for authenticated admin
 * @param {object} admin - Admin object
 * @returns {string} - JWT token
 */
function generateToken(admin) {
    return jwt.sign(
        {
            adminId: admin.adminId,
            name: admin.name,
            role: admin.role,
            assignedLocation: admin.assignedLocation
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

/**
 * Verify JWT token
 * @param {string} token - JWT token
 * @returns {object|null} - Decoded token payload or null if invalid
 */
function verifyToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
}

/**
 * Authenticate admin with ID and password
 * @param {string} adminId - Admin ID
 * @param {string} password - Plain text password
 * @returns {Promise<object>} - { success, token, admin, error }
 */
async function login(adminId, password) {
    // Find admin by ID
    const admin = adminCredentials.find(a => a.adminId === adminId);

    if (!admin) {
        return { success: false, error: 'Invalid admin ID' };
    }

    // Verify password
    const isValid = await verifyPassword(password, admin.passwordHash);

    if (!isValid) {
        return { success: false, error: 'Invalid password' };
    }

    // Generate token
    const token = generateToken(admin);

    // Look up location name
    const locations = require('../data/locations');
    const location = locations.find(l => l.id === admin.assignedLocation);

    return {
        success: true,
        token,
        admin: {
            adminId: admin.adminId,
            name: admin.name,
            role: admin.role,
            assignedLocation: admin.assignedLocation,
            assignedLocationName: location ? location.name : `Location ${admin.assignedLocation}`
        }
    };
}

/**
 * Express middleware for JWT authentication
 */
function requireJWTAuth(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Authentication required. Provide Bearer token.' });
    }

    const decoded = verifyToken(token);

    if (!decoded) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (decoded.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    req.admin = decoded;
    next();
}

/**
 * Register new admin (admin-only operation)
 * @param {string} adminId
 * @param {string} name
 * @param {string} password
 * @returns {Promise<object>}
 */
async function registerAdmin(adminId, name, password) {
    // Check if admin already exists
    if (adminCredentials.find(a => a.adminId === adminId)) {
        return { success: false, error: 'Admin ID already exists' };
    }

    const passwordHash = await hashPassword(password);

    const newAdmin = {
        adminId,
        name,
        passwordHash,
        role: 'ADMIN'
    };

    adminCredentials.push(newAdmin);

    return {
        success: true,
        admin: {
            adminId: newAdmin.adminId,
            name: newAdmin.name,
            role: newAdmin.role
        }
    };
}

module.exports = {
    hashPassword,
    verifyPassword,
    generateToken,
    verifyToken,
    login,
    requireJWTAuth,
    registerAdmin
};
