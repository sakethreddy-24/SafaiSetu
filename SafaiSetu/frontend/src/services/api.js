const API_BASE_URL = 'http://localhost:5000/api';

export const fetchLocations = async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/locations`);
        if (!response.ok) {
            throw new Error('Failed to fetch locations');
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching locations:', error);
        throw error;
    }
};

export const fetchSchedules = async (locationId) => {
    try {
        const response = await fetch(`${API_BASE_URL}/schedules/${locationId}`);
        if (!response.ok) {
            throw new Error('Failed to fetch schedules');
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching schedules:', error);
        throw error;
    }
};

export const fetchTodaySchedules = async (locationId) => {
    try {
        const response = await fetch(`${API_BASE_URL}/schedules/${locationId}/today`);
        if (!response.ok) {
            throw new Error('Failed to fetch today\'s schedules');
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching today\'s schedules:', error);
        throw error;
    }
};

export const updateTrackingState = async (locationId, state, token) => {
    try {
        const response = await fetch(`${API_BASE_URL}/tracking/update-state`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ locationId, state })
        });
        if (!response.ok) {
            throw new Error('Failed to update tracking state');
        }
        return await response.json();
    } catch (error) {
        console.error('Error updating tracking state:', error);
        throw error;
    }
};
