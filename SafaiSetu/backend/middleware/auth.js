/**
 * Admin authentication middleware
 * Uses JWT token to verify admin identity and extract assignedLocation.
 * Enforces one-admin-one-village constraint by attaching admin info to req.admin.
 */

const authService = require('../services/authService');

const requireAdmin = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    console.log(`[AUTH] requireAdmin: token present? ${!!token}`);

    if (!token) {
        return res.status(401).json({ error: 'Authentication required. Provide Authorization: Bearer <token> header.' });
    }

    const decoded = authService.verifyToken(token);

    if (!decoded) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (decoded.role !== 'ADMIN') {
        console.log(`[AUTH] requireAdmin: access denied - not ADMIN`);
        return res.status(403).json({ error: 'Admin access required' });
    }

    if (!decoded.assignedLocation) {
        return res.status(403).json({ error: 'Admin has no assigned village/location' });
    }

    // Attach admin info for downstream route handlers
    req.admin = {
        adminId: decoded.adminId,
        name: decoded.name,
        role: decoded.role,
        assignedLocation: decoded.assignedLocation
    };

    console.log(`[AUTH] requireAdmin: authorized for Location ${decoded.assignedLocation}`);

    next();
};

module.exports = { requireAdmin };
