/**
 * GPS Tracking Routes
 * SSE streaming and GPS management endpoints
 */

const express = require('express');
const router = express.Router();
const gpsService = require('../services/gpsTrackingService');
const authService = require('../services/authService');

/**
 * SSE endpoint for live tracking
 * GET /api/tracking/live/:locationId
 */
router.get('/live/:locationId', (req, res) => {
    const { locationId } = req.params;

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    // Register client
    gpsService.addSSEClient(locationId, res);

    // Keep-alive ping every 15 seconds
    const keepAlive = setInterval(() => {
        try {
            res.write(': ping\n\n');
        } catch (err) {
            clearInterval(keepAlive);
        }
    }, 15000);

    // Handle disconnect
    req.on('close', () => {
        clearInterval(keepAlive);
        gpsService.removeSSEClient(locationId, res);
    });
});

/**
 * Start tracking session
 * POST /api/tracking/start
 */
router.post('/start', (req, res) => {
    const { locationId, vehicleId } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    // Verify admin token
    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    console.log(`[DEBUG] Tracking Start: ReqLoc=${locationId} (${typeof locationId}), AdminLoc=${decoded.assignedLocation} (${typeof decoded.assignedLocation})`);

    // Enforce one-admin-one-village: reject if locationId doesn't match
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot start tracking for a village outside your assignment' });
    }

    if (!locationId) {
        return res.status(400).json({ error: 'locationId is required' });
    }

    const session = gpsService.startSession(
        locationId,
        vehicleId || 'DEFAULT_VEHICLE',
        decoded.userId
    );

    res.json({ success: true, session });
});

/**
 * Submit GPS coordinates
 * POST /api/tracking/gps
 */
router.post('/gps', (req, res) => {
    const { locationId, lat, lng, heading, speed, accuracy } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    // Verify admin token
    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot submit GPS for a village outside your assignment' });
    }

    // Rate limiting check (simple in-memory)
    const lastUpdate = req._gpsLastUpdate || 0;
    if (Date.now() - lastUpdate < 1000) {
        return res.status(429).json({ error: 'Rate limit: max 1 update per second' });
    }
    req._gpsLastUpdate = Date.now();

    const result = gpsService.updatePosition(locationId, {
        lat, lng, heading, speed, accuracy
    });

    if (!result.success) {
        return res.status(400).json(result);
    }

    res.json(result);
});

/**
 * Get current tracking status
 * GET /api/tracking/status/:locationId
 */
router.get('/status/:locationId', (req, res) => {
    const { locationId } = req.params;

    const session = gpsService.getSession(locationId);
    const position = gpsService.getPosition(locationId);

    res.json({
        hasActiveSession: !!session && session.status === 'active',
        session,
        position
    });
});

/**
 * Pause tracking
 * POST /api/tracking/pause
 */
router.post('/pause', (req, res) => {
    const { locationId } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot pause tracking for a village outside your assignment' });
    }

    const result = gpsService.pauseSession(locationId);
    res.json(result);
});

/**
 * Complete tracking
 * POST /api/tracking/complete
 */
router.post('/complete', (req, res) => {
    const { locationId } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot complete tracking for a village outside your assignment' });
    }

    const result = gpsService.completeSession(locationId);
    res.json(result);
});

/**
 * Get ward boundary
 * GET /api/tracking/ward/:locationId
 */
router.get('/ward/:locationId', (req, res) => {
    const { locationId } = req.params;
    const boundary = gpsService.getWardBoundary(locationId);
    res.json(boundary);
});

module.exports = router;
