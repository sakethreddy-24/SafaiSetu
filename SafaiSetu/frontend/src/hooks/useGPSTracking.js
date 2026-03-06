import { useState, useEffect, useCallback, useRef } from 'react';

const API_BASE = 'http://localhost:5000/api';

/**
 * Custom hook for GPS tracking functionality
 * Handles SSE connection, GPS streaming, and position updates
 */
export function useGPSTracking(locationId, isAdmin = false) {
    const [position, setPosition] = useState(null);
    const [session, setSession] = useState(null);
    const [connectionStatus, setConnectionStatus] = useState('disconnected'); // connected, disconnected, reconnecting
    const [error, setError] = useState(null);
    const [isTracking, setIsTracking] = useState(false);
    const [currentAlert, setCurrentAlert] = useState(null);

    const eventSourceRef = useRef(null);
    const watchIdRef = useRef(null);
    const reconnectTimeoutRef = useRef(null);
    const retryCountRef = useRef(0);
    const connectRef = useRef(null);

    // Connect to SSE stream
    const connect = useCallback(() => {
        if (!locationId) return;

        // Close existing connection
        if (eventSourceRef.current) {
            eventSourceRef.current.close();
        }

        setConnectionStatus('connecting');

        // Ensure locationId is valid
        if (!locationId || locationId === 'undefined' || locationId === 'null') {
            setConnectionStatus('disconnected');
            setError('Invalid location ID');
            return;
        }

        const eventSource = new EventSource(`${API_BASE}/tracking/live/${locationId}`);
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
            setConnectionStatus('connected');
            setError(null);
            retryCountRef.current = 0;
            console.log('[GPS] SSE connected');
        };

        eventSource.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                switch (data.type) {
                    case 'session_status':
                        setSession(data.session);
                        if (data.position) setPosition(data.position);
                        break;
                    case 'session_started':
                        setCurrentAlert({ type: 'started', timestamp: Date.now() });
                        setSession(data.session);
                        if (data.position) setPosition(data.position);
                        break;
                    case 'state_update':
                        setSession(data.session);
                        if (data.position) setPosition(data.position);
                        break;
                    case 'buzzer_trigger':
                        setCurrentAlert({ type: 'arrived', timestamp: Date.now() });
                        break;
                    case 'position_update':
                        setPosition(data.position);
                        break;
                    case 'position_stale':
                        setPosition({ ...data.position, stale: true });
                        break;
                    case 'session_paused':
                        setSession(data.session);
                        break;
                    case 'session_completed':
                        setSession(data.session);
                        setPosition(null);
                        break;
                    case 'no_session':
                        setSession(null);
                        setPosition(null);
                        break;
                    default:
                        console.log('[GPS] Unknown message type:', data.type);
                }
            } catch (err) {
                console.error('[GPS] Error parsing message:', err);
            }
        };

        eventSource.onerror = () => {
            setConnectionStatus('disconnected');
            eventSource.close();

            // Reconnect with exponential backoff
            const delay = Math.min(1000 * Math.pow(2, retryCountRef.current), 30000);
            retryCountRef.current++;

            console.log(`[GPS] Connection lost. Reconnecting in ${delay}ms...`);
            setConnectionStatus('reconnecting');

            reconnectTimeoutRef.current = setTimeout(() => {
                connectRef.current?.();
            }, delay);
        };
    }, [locationId]);

    // Keep connectRef in sync
    connectRef.current = connect;

    // Disconnect from SSE
    const disconnect = useCallback(() => {
        if (eventSourceRef.current) {
            eventSourceRef.current.close();
            eventSourceRef.current = null;
        }
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
        }
        setConnectionStatus('disconnected');
    }, []);

    // Start GPS streaming (admin only)
    const startTracking = useCallback(async () => {
        if (!isAdmin) return { success: false, error: 'Admin only' };

        try {
            const token = JSON.parse(localStorage.getItem('safaisetu_admin'))?.token;

            // Start session
            const response = await fetch(`${API_BASE}/tracking/start`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ locationId })
            });

            if (!response.ok) {
                const data = await response.json();
                return { success: false, error: data.error };
            }

            // Start GPS watch
            if (navigator.geolocation) {
                watchIdRef.current = navigator.geolocation.watchPosition(
                    async (pos) => {
                        const { latitude, longitude, heading, speed, accuracy } = pos.coords;

                        // Validate coordinates
                        if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
                            console.error('[GPS] Invalid coordinates received:', { latitude, longitude });
                            return;
                        }

                        try {
                            await fetch(`${API_BASE}/tracking/gps`, {
                                method: 'POST',
                                headers: {
                                    'Content-Type': 'application/json',
                                    'Authorization': `Bearer ${token}`
                                },
                                body: JSON.stringify({
                                    locationId,
                                    lat: latitude,
                                    lng: longitude,
                                    heading: heading || 0,
                                    speed: speed || 0,
                                    accuracy
                                })
                            });
                        } catch (err) {
                            console.error('[GPS] Error sending position:', err);
                        }
                    },
                    (err) => {
                        console.error('[GPS] Geolocation error:', err);
                        setError(`GPS Error: ${err.message}`);
                    },
                    {
                        enableHighAccuracy: true,
                        timeout: 30000, // Increased to 30s
                        maximumAge: 10000 // Accept positions up to 10s old
                    }
                );

                setIsTracking(true);
                return { success: true };
            } else {
                return { success: false, error: 'Geolocation not supported' };
            }
        } catch (err) {
            return { success: false, error: err.message };
        }
    }, [locationId, isAdmin]);

    // Stop GPS streaming
    const stopTracking = useCallback(async () => {
        if (watchIdRef.current) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }

        setIsTracking(false);

        if (!isAdmin) return;

        try {
            const token = JSON.parse(localStorage.getItem('safaisetu_admin'))?.token;

            await fetch(`${API_BASE}/tracking/complete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ locationId })
            });
        } catch (err) {
            console.error('[GPS] Error stopping tracking:', err);
        }
    }, [locationId, isAdmin]);

    // Auto-connect on mount
    useEffect(() => {
        if (locationId) {
            connect();
        }

        return () => {
            disconnect();
            if (watchIdRef.current) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [locationId, connect, disconnect]);

    return {
        position,
        session,
        connectionStatus,
        error,
        isTracking,
        currentAlert,
        startTracking,
        stopTracking,
        connect,
        disconnect
    };
}

/**
 * Hook for fetching ward boundary
 */
export function useWardBoundary(locationId) {
    const [boundary, setBoundary] = useState(null);

    useEffect(() => {
        if (!locationId) return;

        fetch(`${API_BASE}/tracking/ward/${locationId}`)
            .then(res => res.json())
            .then(data => setBoundary(data))
            .catch(err => console.error('[GPS] Error fetching boundary:', err));
    }, [locationId]);

    return boundary;
}
