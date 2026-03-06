/**
 * Geolocation Utilities
 * Server-side distance calculations for proximity detection
 */

/**
 * Calculate distance between two GPS coordinates using Haversine formula
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1  
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @returns {number} Distance in meters
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth's radius in meters

    const toRadians = (degrees) => degrees * (Math.PI / 180);

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
}

/**
 * Check if a vehicle is within proximity threshold of user location
 * @param {object} vehicle - Vehicle with lastLatitude, lastLongitude
 * @param {number} userLat - User's latitude
 * @param {number} userLon - User's longitude
 * @param {number} thresholdMeters - Proximity threshold (default: 30m)
 * @returns {object} { isWithinProximity, distance }
 */
function isWithinProximity(vehicle, userLat, userLon, thresholdMeters = 30) {
    if (!vehicle.lastLatitude || !vehicle.lastLongitude) {
        return { isWithinProximity: false, distance: null, reason: 'No GPS data' };
    }

    if (vehicle.status !== 'ACTIVE') {
        return { isWithinProximity: false, distance: null, reason: 'Vehicle inactive' };
    }

    // Check if GPS data is stale (> 5 minutes old)
    if (vehicle.lastUpdatedAt) {
        const lastUpdate = new Date(vehicle.lastUpdatedAt);
        const now = new Date();
        const ageMinutes = (now - lastUpdate) / (1000 * 60);

        if (ageMinutes > 5) {
            return { isWithinProximity: false, distance: null, reason: 'GPS data stale' };
        }
    }

    const distance = calculateDistance(
        vehicle.lastLatitude,
        vehicle.lastLongitude,
        userLat,
        userLon
    );

    return {
        isWithinProximity: distance <= thresholdMeters,
        distance: Math.round(distance),
        reason: distance <= thresholdMeters ? 'Within range' : 'Out of range'
    };
}

/**
 * Validate GPS coordinates
 * @param {number} latitude
 * @param {number} longitude
 * @returns {boolean}
 */
function isValidCoordinates(latitude, longitude) {
    return (
        typeof latitude === 'number' &&
        typeof longitude === 'number' &&
        latitude >= -90 && latitude <= 90 &&
        longitude >= -180 && longitude <= 180
    );
}

module.exports = {
    calculateDistance,
    isWithinProximity,
    isValidCoordinates
};
