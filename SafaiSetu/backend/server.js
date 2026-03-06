const express = require('express');
const cors = require('cors');
require('dotenv').config();

const locations = require('./data/locations');
const schedules = require('./data/schedules');
const users = require('./data/users');
const holidays = require('./data/holidays');
const exceptions = require('./data/exceptions');
const notificationService = require('./services/notificationService');
const authService = require('./services/authService');
const gpsTrackingService = require('./services/gpsTrackingService');
const { requireAdmin } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ==================== GPS TRACKING ROUTES ====================

// SSE endpoint for live tracking
app.get('/api/tracking/live/:locationId', (req, res) => {
    const { locationId } = req.params;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    gpsTrackingService.addSSEClient(locationId, res);

    const keepAlive = setInterval(() => {
        try { res.write(': ping\n\n'); } catch (err) { clearInterval(keepAlive); }
    }, 15000);

    req.on('close', () => {
        clearInterval(keepAlive);
        gpsTrackingService.removeSSEClient(locationId, res);
    });
});

// Start tracking session
app.post('/api/tracking/start', (req, res) => {
    const { locationId, vehicleId } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot start tracking for a village outside your assignment' });
    }

    if (!locationId) {
        return res.status(400).json({ error: 'locationId is required' });
    }

    const session = gpsTrackingService.startSession(locationId, vehicleId || 'DEFAULT', decoded.userId);
    res.json({ success: true, session });
});

// Submit GPS coordinates
app.post('/api/tracking/gps', (req, res) => {
    const { locationId, lat, lng, heading, speed, accuracy } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot submit GPS for a village outside your assignment' });
    }

    const result = gpsTrackingService.updatePosition(locationId, { lat, lng, heading, speed, accuracy });
    if (!result.success) return res.status(400).json(result);
    res.json(result);
});

// Update simulation state (position + stop progress)
app.post('/api/tracking/update-state', (req, res) => {
    const { locationId, state } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Enforce one-admin-one-village
    if (parseInt(locationId) !== decoded.assignedLocation) {
        return res.status(403).json({ error: 'Cannot update state for a village outside your assignment' });
    }

    const result = gpsTrackingService.updateSimulationState(locationId, state);
    if (!result.success) return res.status(400).json(result);
    res.json(result);
});

// Get tracking status
app.get('/api/tracking/status/:locationId', (req, res) => {
    const { locationId } = req.params;
    const session = gpsTrackingService.getSession(locationId);
    const position = gpsTrackingService.getPosition(locationId);
    res.json({ hasActiveSession: !!session && session.status === 'active', session, position });
});

// Complete tracking
app.post('/api/tracking/complete', (req, res) => {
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

    const result = gpsTrackingService.completeSession(locationId);
    res.json(result);
});

// Get ward boundary
app.get('/api/tracking/ward/:locationId', (req, res) => {
    const { locationId } = req.params;
    const boundary = gpsTrackingService.getWardBoundary(locationId);
    res.json(boundary);
});

// ==================== HELPER FUNCTIONS ====================
function isHoliday(date, locationId) {
    const dateStr = date.toISOString().split('T')[0];
    return holidays.find(h =>
        h.date === dateStr &&
        h.affectedLocations.includes(locationId)
    );
}

function getException(date, locationId) {
    const dateStr = date.toISOString().split('T')[0];
    return exceptions.find(e =>
        e.originalDate === dateStr &&
        e.locationId === locationId
    );
}

function getRescheduledCollections(date, locationId) {
    const dateStr = date.toISOString().split('T')[0];
    return exceptions.filter(e =>
        e.newDate === dateStr &&
        e.locationId === locationId
    );
}

// ==================== HEALTH CHECK ====================
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Backend is running' });
});

// ==================== LOCATIONS ====================
app.get('/api/locations', (req, res) => {
    res.json(locations);
});

// ==================== SCHEDULES (with exception handling) ====================
app.get('/api/schedules/:locationId', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const locationSchedules = schedules.filter(s => s.locationId === locationId);
    res.json(locationSchedules);
});

app.get('/api/schedules/:locationId/today', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const today = new Date();
    const dayOfWeek = today.getDay();

    // Check if today is a holiday
    const holiday = isHoliday(today, locationId);
    if (holiday) {
        return res.json({
            isHoliday: true,
            holidayName: holiday.name,
            schedules: [],
            message: `No collection today - ${holiday.name}`
        });
    }

    // Check for exceptions (cancelled collections)
    const exception = getException(today, locationId);

    // Get normal schedules for today
    let todaySchedules = schedules.filter(
        s => s.locationId === locationId && s.dayOfWeek === dayOfWeek
    );

    // If there's a cancellation exception, filter those out
    if (exception && exception.newDate === null) {
        return res.json({
            isException: true,
            reason: exception.reason,
            schedules: [],
            message: exception.reason
        });
    }

    // Check for rescheduled collections that happen today
    const rescheduled = getRescheduledCollections(today, locationId);

    res.json({
        isHoliday: false,
        isException: exception ? true : false,
        schedules: todaySchedules,
        rescheduledCollections: rescheduled.length > 0 ? rescheduled : undefined
    });
});

// ==================== HOLIDAYS ====================
app.get('/api/holidays', (req, res) => {
    res.json(holidays);
});

app.get('/api/holidays/:locationId', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const locationHolidays = holidays.filter(h =>
        h.affectedLocations.includes(locationId)
    );
    res.json(locationHolidays);
});

// ==================== EXCEPTIONS ====================
app.get('/api/exceptions', (req, res) => {
    res.json(exceptions);
});

app.get('/api/exceptions/:locationId', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const locationExceptions = exceptions.filter(e => e.locationId === locationId);
    res.json(locationExceptions);
});

// ==================== USERS ====================
app.get('/api/users', (req, res) => {
    // Return users without sensitive data
    const safeUsers = users.map(u => ({
        id: u.id,
        name: u.name,
        locationId: u.locationId,
        isAdmin: u.isAdmin,
        preferences: u.preferences
    }));
    res.json(safeUsers);
});

app.get('/api/users/:id', (req, res) => {
    const userId = parseInt(req.params.id);
    const user = users.find(u => u.id === userId);
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
});

app.put('/api/users/:id/preferences', (req, res) => {
    const userId = parseInt(req.params.id);
    const userIndex = users.findIndex(u => u.id === userId);

    if (userIndex === -1) {
        return res.status(404).json({ error: 'User not found' });
    }

    const { push, sms, phone } = req.body;

    if (push !== undefined) users[userIndex].preferences.push = push;
    if (sms !== undefined) users[userIndex].preferences.sms = sms;
    if (phone !== undefined) users[userIndex].preferences.phone = phone;

    res.json({ success: true, preferences: users[userIndex].preferences });
});

// ==================== NOTIFICATIONS ====================
app.post('/api/notifications/test', async (req, res) => {
    const { userId, message } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    const result = await notificationService.sendNotification(
        userId,
        message || 'This is a test notification!'
    );

    res.json(result);
});

app.post('/api/notifications/reminder', async (req, res) => {
    const { userId, wasteType, time } = req.body;

    if (!userId || !wasteType || !time) {
        return res.status(400).json({ error: 'userId, wasteType, and time are required' });
    }

    const result = await notificationService.sendCollectionReminder(userId, wasteType, time);
    res.json(result);
});

app.get('/api/notifications/logs', (req, res) => {
    res.json(notificationService.getLogs());
});

// ==================== COLLECTION MANAGEMENT ====================
// In-memory collection status store
const collectionStatus = {};

// Start collection (admin action)
app.post('/api/collection/start', async (req, res) => {
    const { locationId, dayOfWeek } = req.body;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    // Verify admin token
    const decoded = authService.verifyToken(token);
    if (!decoded || decoded.role !== 'ADMIN') {
        return res.status(401).json({ error: 'Admin authentication required' });
    }

    if (!locationId || dayOfWeek === undefined) {
        return res.status(400).json({ error: 'locationId and dayOfWeek are required' });
    }

    const statusKey = `${locationId}-${dayOfWeek}`;

    // Check if already started today
    if (collectionStatus[statusKey] === 'in_progress' || collectionStatus[statusKey] === 'completed') {
        return res.status(400).json({ error: 'Collection already started for this day' });
    }

    // Set status to in progress
    collectionStatus[statusKey] = 'in_progress';

    // Get location name for notification
    const location = locations.find(l => l.id === parseInt(locationId));
    const locationName = location ? location.name : 'your area';

    // Broadcast notification to all users in the location
    const usersInLocation = users.filter(u => u.locationId === parseInt(locationId));
    const notifications = [];

    for (const user of usersInLocation) {
        const result = await notificationService.sendNotification(
            user.id,
            `🚛 Garbage collection truck has started from the office for ${locationName}. Please prepare your waste.`
        );
        notifications.push({ userId: user.id, ...result });
    }

    console.log(`[COLLECTION] Started for location ${locationId}, day ${dayOfWeek}. ${notifications.length} notifications sent.`);

    res.json({
        success: true,
        status: 'in_progress',
        notificationsSent: notifications.length,
        locationName
    });
});

// Get all collection statuses (admin) - must come before :locationId route
app.get('/api/collection/status/all', (req, res) => {
    res.json(collectionStatus);
});

// Get collection status for a location
app.get('/api/collection/status/:locationId', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const today = new Date().getDay();
    const statusKey = `${locationId}-${today}`;

    res.json({
        locationId,
        dayOfWeek: today,
        status: collectionStatus[statusKey] || 'not_started'
    });
});

// Complete collection — enforced to admin's assigned village
app.post('/api/collection/complete', requireAdmin, (req, res) => {
    const { locationId, dayOfWeek } = req.body;
    const adminLocation = req.admin.assignedLocation;

    // Reject if locationId doesn't match admin's assigned village
    if (parseInt(locationId) !== adminLocation) {
        return res.status(403).json({ error: 'Cannot complete collection for a village outside your assignment' });
    }

    const statusKey = `${adminLocation}-${dayOfWeek}`;
    collectionStatus[statusKey] = 'completed';

    console.log(`[COLLECTION] Completed for location ${adminLocation}, day ${dayOfWeek}`);

    res.json({ success: true, status: 'completed' });
});

// ==================== AUTHENTICATION ====================

// Admin login
app.post('/api/auth/login', async (req, res) => {
    const { adminId, password } = req.body;

    if (!adminId || !password) {
        return res.status(400).json({ error: 'adminId and password are required' });
    }

    const result = await authService.login(adminId, password);

    if (!result.success) {
        return res.status(401).json({ error: result.error });
    }

    console.log(`[AUTH] Admin ${adminId} logged in successfully`);
    res.json(result);
});

// Verify token
app.get('/api/auth/verify', (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ valid: false, error: 'No token provided' });
    }

    const decoded = authService.verifyToken(token);

    if (!decoded) {
        return res.status(401).json({ valid: false, error: 'Invalid or expired token' });
    }

    res.json({ valid: true, admin: decoded });
});

// ==================== ADMIN ROUTES ====================

// Get schedules for admin's assigned village only
app.get('/api/admin/schedules', requireAdmin, (req, res) => {
    const adminLocation = req.admin.assignedLocation;
    console.log(`[DATA] Fetching schedules for Location ${adminLocation}`);
    const filtered = schedules.filter(s => s.locationId === adminLocation);
    console.log(`[DATA] Found ${filtered.length} schedules`);
    res.json(filtered);
});

// Create new schedule — forced to admin's assigned village
app.post('/api/admin/schedules', requireAdmin, (req, res) => {
    const { wasteType, dayOfWeek, time } = req.body;
    const adminLocation = req.admin.assignedLocation;

    if (!wasteType || dayOfWeek === undefined || !time) {
        return res.status(400).json({ error: 'wasteType, dayOfWeek, and time are required' });
    }

    const newSchedule = {
        id: schedules.length > 0 ? Math.max(...schedules.map(s => s.id)) + 1 : 1,
        locationId: adminLocation, // Forced to admin's assigned village
        wasteType,
        dayOfWeek: parseInt(dayOfWeek),
        time
    };

    schedules.push(newSchedule);
    res.status(201).json(newSchedule);
});

// Update schedule — only if it belongs to admin's assigned village
app.put('/api/admin/schedules/:id', requireAdmin, (req, res) => {
    const scheduleId = parseInt(req.params.id);
    const adminLocation = req.admin.assignedLocation;
    const scheduleIndex = schedules.findIndex(s => s.id === scheduleId);

    if (scheduleIndex === -1) {
        return res.status(404).json({ error: 'Schedule not found' });
    }

    // Reject if schedule doesn't belong to admin's assigned village
    if (schedules[scheduleIndex].locationId !== adminLocation) {
        return res.status(403).json({ error: 'Cannot modify schedules outside your assigned village' });
    }

    const { wasteType, dayOfWeek, time } = req.body;

    // locationId cannot be changed — stays locked to admin's village
    if (wasteType !== undefined) schedules[scheduleIndex].wasteType = wasteType;
    if (dayOfWeek !== undefined) schedules[scheduleIndex].dayOfWeek = parseInt(dayOfWeek);
    if (time !== undefined) schedules[scheduleIndex].time = time;

    res.json(schedules[scheduleIndex]);
});

// Delete schedule — only if it belongs to admin's assigned village
app.delete('/api/admin/schedules/:id', requireAdmin, (req, res) => {
    const scheduleId = parseInt(req.params.id);
    const adminLocation = req.admin.assignedLocation;
    const scheduleIndex = schedules.findIndex(s => s.id === scheduleId);

    if (scheduleIndex === -1) {
        return res.status(404).json({ error: 'Schedule not found' });
    }

    // Reject if schedule doesn't belong to admin's assigned village
    if (schedules[scheduleIndex].locationId !== adminLocation) {
        return res.status(403).json({ error: 'Cannot delete schedules outside your assigned village' });
    }

    const deleted = schedules.splice(scheduleIndex, 1)[0];
    res.json({ success: true, deleted });
});

// ==================== VEHICLE TRACKING ====================
const vehicles = require('./data/vehicles');
const { isValidCoordinates } = require('./utils/geoUtils');
const proximityService = require('./services/proximityService');

// Get all vehicles (public view - no tokens)
app.get('/api/vehicles', (req, res) => {
    const safeVehicles = vehicles.map(v => ({
        vehicleId: v.vehicleId,
        name: v.name,
        assignedLocation: v.assignedLocation,
        status: v.status,
        hasGPS: v.lastLatitude !== null,
        lastUpdatedAt: v.lastUpdatedAt
    }));
    res.json(safeVehicles);
});

// Get vehicles for a specific location
app.get('/api/vehicles/location/:locationId', (req, res) => {
    const locationId = parseInt(req.params.locationId);
    const locationVehicles = vehicles.filter(v => v.assignedLocation === locationId);
    const safeVehicles = locationVehicles.map(v => ({
        vehicleId: v.vehicleId,
        name: v.name,
        status: v.status,
        hasGPS: v.lastLatitude !== null,
        lastUpdatedAt: v.lastUpdatedAt
    }));
    res.json(safeVehicles);
});

// GPS Update endpoint (vehicle-authenticated)
app.post('/api/vehicles/:vehicleId/gps', async (req, res) => {
    const { vehicleId } = req.params;
    const { latitude, longitude, timestamp } = req.body;
    const authToken = req.headers['x-vehicle-token'];

    // Find vehicle
    const vehicleIndex = vehicles.findIndex(v => v.vehicleId === vehicleId);
    if (vehicleIndex === -1) {
        return res.status(404).json({ error: 'Vehicle not found' });
    }

    const vehicle = vehicles[vehicleIndex];

    // Validate token
    if (!authToken || authToken !== vehicle.token) {
        return res.status(401).json({ error: 'Invalid vehicle token' });
    }

    // Validate coordinates
    if (!isValidCoordinates(latitude, longitude)) {
        return res.status(400).json({ error: 'Invalid GPS coordinates' });
    }

    // Check for duplicate update (same coords within 1 second)
    const now = new Date();
    if (vehicle.lastLatitude === latitude &&
        vehicle.lastLongitude === longitude &&
        vehicle.lastUpdatedAt) {
        const lastUpdate = new Date(vehicle.lastUpdatedAt);
        if ((now - lastUpdate) < 1000) {
            return res.json({
                success: true,
                message: 'Duplicate update ignored',
                proximityResults: null
            });
        }
    }

    // Update vehicle GPS
    vehicles[vehicleIndex].lastLatitude = latitude;
    vehicles[vehicleIndex].lastLongitude = longitude;
    vehicles[vehicleIndex].lastUpdatedAt = timestamp || now.toISOString();

    // Check proximity and trigger notifications
    let proximityResults = null;
    if (vehicle.status === 'ACTIVE') {
        proximityResults = await proximityService.checkProximityAndNotify(vehicles[vehicleIndex]);
    }

    console.log(`[GPS] Vehicle ${vehicleId}: ${latitude}, ${longitude} - ${proximityResults?.notificationsSent || 0} notifications sent`);

    res.json({
        success: true,
        vehicle: {
            vehicleId: vehicle.vehicleId,
            lastLatitude: latitude,
            lastLongitude: longitude,
            lastUpdatedAt: vehicles[vehicleIndex].lastUpdatedAt
        },
        proximityResults
    });
});

// User location update (for proximity tracking)
app.post('/api/users/:userId/location', (req, res) => {
    const userId = parseInt(req.params.userId);
    const { latitude, longitude } = req.body;

    if (!isValidCoordinates(latitude, longitude)) {
        return res.status(400).json({ error: 'Invalid GPS coordinates' });
    }

    proximityService.updateUserLocation(userId, latitude, longitude);
    res.json({ success: true, message: 'Location updated' });
});

// Admin: Get all vehicles with full details
app.get('/api/admin/vehicles', requireAdmin, (req, res) => {
    res.json(vehicles.map(v => ({
        ...v,
        token: undefined // Hide token even from admin
    })));
});

// Admin: Update vehicle status
app.put('/api/admin/vehicles/:vehicleId/status', requireAdmin, (req, res) => {
    const { vehicleId } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
        return res.status(400).json({ error: 'Status must be ACTIVE or INACTIVE' });
    }

    const vehicleIndex = vehicles.findIndex(v => v.vehicleId === vehicleId);
    if (vehicleIndex === -1) {
        return res.status(404).json({ error: 'Vehicle not found' });
    }

    vehicles[vehicleIndex].status = status;
    console.log(`[ADMIN] Vehicle ${vehicleId} status changed to ${status}`);

    res.json({ success: true, vehicle: vehicles[vehicleIndex] });
});

// Admin: Assign vehicle to location
app.put('/api/admin/vehicles/:vehicleId/location', requireAdmin, (req, res) => {
    const { vehicleId } = req.params;
    const { locationId } = req.body;

    const vehicleIndex = vehicles.findIndex(v => v.vehicleId === vehicleId);
    if (vehicleIndex === -1) {
        return res.status(404).json({ error: 'Vehicle not found' });
    }

    const location = locations.find(l => l.id === parseInt(locationId));
    if (!location) {
        return res.status(400).json({ error: 'Location not found' });
    }

    vehicles[vehicleIndex].assignedLocation = parseInt(locationId);
    console.log(`[ADMIN] Vehicle ${vehicleId} assigned to location ${locationId}`);

    res.json({ success: true, vehicle: vehicles[vehicleIndex] });
});

// ==================== MISSED PICKUP REPORTS ====================

// In-memory store for missed pickup reports
const missedPickupReports = [];
let reportIdCounter = 1;

// Helper: Get today's date string in IST (YYYY-MM-DD)
function getTodayIST() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // returns YYYY-MM-DD
}

// POST /api/reports/missed-pickup — User submits a report (no auth required)
app.post('/api/reports/missed-pickup', (req, res) => {
    const { userId, ward, locationId } = req.body;

    if (!userId || !ward || !locationId) {
        return res.status(400).json({ error: 'userId, ward, and locationId are required' });
    }

    const parsedLocationId = parseInt(locationId);
    const todayIST = getTodayIST();

    // 1-per-day-per-user deduplication
    const alreadyReported = missedPickupReports.some(
        r => r.userId === userId && r.dateIST === todayIST
    );

    if (alreadyReported) {
        return res.status(429).json({ error: 'Already reported today. You can submit one report per day.' });
    }

    // Get current route status from GPS tracking service
    const session = gpsTrackingService.getSession(parsedLocationId);
    const routeStatus = session ? session.status : 'NO_ACTIVE_SESSION';

    const report = {
        id: reportIdCounter++,
        userId,
        ward,
        locationId: parsedLocationId,
        routeStatus,
        dateIST: todayIST,
        reportedAt: new Date().toISOString()
    };

    missedPickupReports.push(report);
    console.log(`[REPORT] Missed pickup reported by user ${userId} for ward ${ward} (Location ${parsedLocationId})`);

    res.status(201).json({ success: true, reportId: report.id });
});

// GET /api/admin/reports/missed-pickup — Admin views reports for their location
app.get('/api/admin/reports/missed-pickup', requireAdmin, (req, res) => {
    const adminLocation = req.admin.assignedLocation;
    const filtered = missedPickupReports
        .filter(r => r.locationId === adminLocation)
        .sort((a, b) => new Date(b.reportedAt) - new Date(a.reportedAt)); // newest first
    res.json(filtered);
});

// Proximity logs (for debugging)
app.get('/api/proximity/logs', (req, res) => {
    res.json(proximityService.getProximityLogs());
});

// ==================== START SERVER ====================
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
