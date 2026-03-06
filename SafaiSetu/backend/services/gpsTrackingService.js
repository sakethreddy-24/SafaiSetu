/**
 * GPS Tracking Service
 * Manages real-time vehicle tracking sessions and GPS data
 */

// In-memory storage for active tracking sessions
const activeSessions = new Map();
const gpsPositions = new Map();
const sseClients = new Map(); // locationId -> Set of response objects

// Ward boundaries (static config - can be moved to database later)
const wardBoundaries = {
    1: { center: { lat: 17.5186, lng: 78.3072 }, bounds: [[17.50, 78.29], [17.53, 78.32]], zoom: 15 },
    2: { center: { lat: 17.440081, lng: 78.348915 }, bounds: [[17.43, 78.34], [17.45, 78.36]], zoom: 16 },
    3: { center: { lat: 17.361512, lng: 78.474434 }, bounds: [[17.35, 78.47], [17.37, 78.48]], zoom: 16 },
    4: { center: { lat: 17.426820, lng: 78.449020 }, bounds: [[17.42, 78.44], [17.43, 78.46]], zoom: 16 },
    5: { center: { lat: 17.412345, lng: 78.456789 }, bounds: [[17.40, 78.45], [17.42, 78.47]], zoom: 16 }
};

/**
 * Start a new tracking session
 */
function startSession(locationId, vehicleId, driverId) {
    const sessionId = `session_${Date.now()}_${locationId}`;

    const session = {
        sessionId,
        locationId: parseInt(locationId),
        vehicleId,
        driverId,
        startedAt: Date.now(),
        endedAt: null,
        status: 'active',
        // Simulation state
        currentStopIndex: 0,
        completedStops: [],
        simulationStatus: 'MOVING' // MOVING | STOPPED
    };

    activeSessions.set(locationId, session);

    console.log(`[GPS] Session started: ${sessionId} for location ${locationId}`);

    // Notify all SSE clients for this location
    broadcastToClients(locationId, {
        type: 'session_started',
        session
    });

    return session;
}

/**
 * Update GPS position and Simulation State
 */
function updateSimulationState(locationId, stateData) {
    const session = activeSessions.get(parseInt(locationId));

    if (!session || session.status !== 'active') {
        return { success: false, error: 'No active session' };
    }

    // Update position
    if (stateData.lat && stateData.lng) {
        const position = {
            locationId: parseInt(locationId),
            vehicleId: session.vehicleId,
            lat: parseFloat(stateData.lat),
            lng: parseFloat(stateData.lng),
            heading: stateData.heading || 0,
            speed: stateData.speed || 0,
            accuracy: stateData.accuracy || 0,
            timestamp: Date.now(),
            status: 'active'
        };
        gpsPositions.set(parseInt(locationId), position);
    }

    // Update simulation specific state
    if (stateData.simulationStatus) session.simulationStatus = stateData.simulationStatus;
    if (stateData.currentStopIndex !== undefined) session.currentStopIndex = stateData.currentStopIndex;
    if (stateData.completedStops) session.completedStops = stateData.completedStops;

    // Check for Stop Arrival -> Trigger Auto Buzzer
    if (stateData.event === 'STOP_ARRIVED') {
        console.log(`[AUTO-BUZZER] 🔔 Vehicle arrived at stop ${stateData.stopId} in Location ${locationId}`);
        // In a real app, this would trigger notificationService.broadcastToWard(locationId, ...)
        broadcastToClients(locationId, {
            type: 'buzzer_trigger',
            stopId: stateData.stopId,
            message: 'Garbage truck has arrived. Please come out.'
        });
    }

    // Broadcast full update
    broadcastToClients(locationId, {
        type: 'state_update',
        session,
        position: gpsPositions.get(parseInt(locationId))
    });

    return { success: true, session };
}

/**
 * Update GPS position for a location (Legacy/Simple)
 */
function updatePosition(locationId, gpsData) {
    const session = activeSessions.get(parseInt(locationId));

    if (!session || session.status !== 'active') {
        return { success: false, error: 'No active session for this location' };
    }

    const position = {
        locationId: parseInt(locationId),
        vehicleId: session.vehicleId,
        lat: parseFloat(gpsData.lat),
        lng: parseFloat(gpsData.lng),
        heading: gpsData.heading || 0,
        speed: gpsData.speed || 0,
        accuracy: gpsData.accuracy || 0,
        timestamp: Date.now(),
        status: 'active'
    };

    // Validate coordinates
    if (isNaN(position.lat) || isNaN(position.lng)) {
        return { success: false, error: 'Invalid coordinates' };
    }

    // Store position
    gpsPositions.set(parseInt(locationId), position);

    // Broadcast to SSE clients
    broadcastToClients(locationId, {
        type: 'position_update',
        position
    });

    return { success: true, position };
}

/**
 * Get current position for a location
 */
function getPosition(locationId) {
    return gpsPositions.get(parseInt(locationId)) || null;
}

/**
 * Get active session for a location
 */
function getSession(locationId) {
    return activeSessions.get(parseInt(locationId)) || null;
}

/**
 * Pause tracking session
 */
function pauseSession(locationId) {
    const session = activeSessions.get(parseInt(locationId));

    if (!session) {
        return { success: false, error: 'No session found' };
    }

    session.status = 'paused';

    broadcastToClients(locationId, {
        type: 'session_paused',
        session
    });

    return { success: true, session };
}

/**
 * Complete tracking session
 */
function completeSession(locationId) {
    const session = activeSessions.get(parseInt(locationId));

    if (!session) {
        return { success: false, error: 'No session found' };
    }

    session.status = 'completed';
    session.endedAt = Date.now();

    broadcastToClients(locationId, {
        type: 'session_completed',
        session
    });

    // Clean up after a delay
    setTimeout(() => {
        activeSessions.delete(parseInt(locationId));
        gpsPositions.delete(parseInt(locationId));
    }, 60000); // Keep data for 1 minute after completion

    return { success: true, session };
}

/**
 * Register an SSE client
 */
function addSSEClient(locationId, res) {
    const locId = parseInt(locationId);

    if (!sseClients.has(locId)) {
        sseClients.set(locId, new Set());
    }

    sseClients.get(locId).add(res);

    console.log(`[SSE] Client connected for location ${locId}. Total: ${sseClients.get(locId).size}`);

    // Send current state immediately
    const session = activeSessions.get(locId);
    const position = gpsPositions.get(locId);

    if (session) {
        sendToClient(res, { type: 'session_status', session, position });
    } else {
        sendToClient(res, { type: 'no_session' });
    }
}

/**
 * Remove an SSE client
 */
function removeSSEClient(locationId, res) {
    const locId = parseInt(locationId);
    const clients = sseClients.get(locId);

    if (clients) {
        clients.delete(res);
        console.log(`[SSE] Client disconnected from location ${locId}. Remaining: ${clients.size}`);
    }
}

/**
 * Send data to a single SSE client
 */
function sendToClient(res, data) {
    try {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch (err) {
        console.error('[SSE] Error sending to client:', err.message);
    }
}

/**
 * Broadcast to all SSE clients for a location
 */
function broadcastToClients(locationId, data) {
    const locId = parseInt(locationId);
    const clients = sseClients.get(locId);

    if (!clients || clients.size === 0) return;

    const deadClients = [];

    clients.forEach(res => {
        try {
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        } catch (err) {
            deadClients.push(res);
        }
    });

    // Clean up dead clients
    deadClients.forEach(res => clients.delete(res));
}

/**
 * Get ward boundary for a location
 */
function getWardBoundary(locationId) {
    return wardBoundaries[parseInt(locationId)] || wardBoundaries[1];
}

/**
 * Calculate distance between two points (Haversine formula)
 */
function calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
}

/**
 * Check proximity and return alert type
 */
function checkProximity(vehicleLat, vehicleLng, userLat, userLng) {
    const distance = calculateDistance(vehicleLat, vehicleLng, userLat, userLng);

    if (distance <= 100) {
        return { alert: 'arrived', distance };
    } else if (distance <= 500) {
        return { alert: 'approaching', distance };
    }

    return { alert: null, distance };
}

/**
 * Mark position as stale after timeout
 */
function checkStalePositions() {
    const STALE_TIMEOUT = 30000; // 30 seconds
    const now = Date.now();

    gpsPositions.forEach((position, locationId) => {
        if (position.status === 'active' && now - position.timestamp > STALE_TIMEOUT) {
            position.status = 'stale';

            broadcastToClients(locationId, {
                type: 'position_stale',
                position
            });

            console.log(`[GPS] Position marked stale for location ${locationId}`);
        }
    });
}

// Run stale check every 10 seconds
setInterval(checkStalePositions, 10000);

module.exports = {
    startSession,
    updatePosition,
    getPosition,
    getSession,
    pauseSession,
    completeSession,
    addSSEClient,
    removeSSEClient,
    getWardBoundary,
    calculateDistance,
    checkProximity,
    updateSimulationState
};
