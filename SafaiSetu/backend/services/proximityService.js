/**
 * Proximity Service
 * Handles real-time proximity detection and notifications
 */

const users = require('../data/users');
const notificationService = require('./notificationService');
const { isWithinProximity } = require('../utils/geoUtils');

// In-memory store for user locations (in production, this would be a database)
const userLocations = new Map();

// Track recently notified users to avoid spam (vehicleId -> Set of userIds)
const recentlyNotified = new Map();
const NOTIFICATION_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Update user's current GPS location
 * @param {number} userId
 * @param {number} latitude
 * @param {number} longitude
 */
function updateUserLocation(userId, latitude, longitude) {
    userLocations.set(userId, {
        latitude,
        longitude,
        updatedAt: new Date().toISOString()
    });
}

/**
 * Get users in a specific location zone
 * @param {number} locationId
 * @returns {Array} Users in the location
 */
function getUsersInLocation(locationId) {
    return users.filter(u => u.locationId === locationId);
}

/**
 * Check if user was recently notified by this vehicle
 * @param {string} vehicleId
 * @param {number} userId
 * @returns {boolean}
 */
function wasRecentlyNotified(vehicleId, userId) {
    const notifiedUsers = recentlyNotified.get(vehicleId);
    if (!notifiedUsers) return false;

    const notificationTime = notifiedUsers.get(userId);
    if (!notificationTime) return false;

    return (Date.now() - notificationTime) < NOTIFICATION_COOLDOWN_MS;
}

/**
 * Mark user as notified by vehicle
 * @param {string} vehicleId
 * @param {number} userId
 */
function markAsNotified(vehicleId, userId) {
    if (!recentlyNotified.has(vehicleId)) {
        recentlyNotified.set(vehicleId, new Map());
    }
    recentlyNotified.get(vehicleId).set(userId, Date.now());
}

/**
 * Check proximity and send notifications to nearby users
 * @param {object} vehicle - Vehicle with updated GPS
 * @returns {object} Results of proximity check
 */
async function checkProximityAndNotify(vehicle) {
    const results = {
        vehicleId: vehicle.vehicleId,
        checkedUsers: 0,
        notificationsSent: 0,
        skipped: 0,
        errors: []
    };

    if (vehicle.status !== 'ACTIVE') {
        results.skipped = 'Vehicle inactive';
        return results;
    }

    // Get users in the vehicle's assigned location
    const usersInLocation = getUsersInLocation(vehicle.assignedLocation);
    results.checkedUsers = usersInLocation.length;

    for (const user of usersInLocation) {
        try {
            const userLocation = userLocations.get(user.id);

            if (!userLocation) {
                // User hasn't shared location, skip
                continue;
            }

            // Check proximity
            const proximityResult = isWithinProximity(
                vehicle,
                userLocation.latitude,
                userLocation.longitude,
                30 // 30 meter threshold
            );

            if (proximityResult.isWithinProximity) {
                // Check cooldown
                if (wasRecentlyNotified(vehicle.vehicleId, user.id)) {
                    results.skipped++;
                    continue;
                }

                // Send proximity notification
                const message = `🚛 Garbage vehicle ${vehicle.name} is nearby (${proximityResult.distance}m). Please bring your waste outside.`;

                await notificationService.sendNotification(user.id, message);
                markAsNotified(vehicle.vehicleId, user.id);
                results.notificationsSent++;
            }
        } catch (error) {
            results.errors.push({ userId: user.id, error: error.message });
        }
    }

    return results;
}

/**
 * Get proximity logs for debugging/admin
 * @returns {Array}
 */
function getProximityLogs() {
    const logs = [];
    recentlyNotified.forEach((users, vehicleId) => {
        users.forEach((time, userId) => {
            logs.push({ vehicleId, userId, notifiedAt: new Date(time).toISOString() });
        });
    });
    return logs;
}

module.exports = {
    updateUserLocation,
    getUsersInLocation,
    checkProximityAndNotify,
    getProximityLogs
};
