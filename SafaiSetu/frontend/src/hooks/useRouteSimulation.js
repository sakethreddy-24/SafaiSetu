import { useState, useEffect, useRef, useCallback } from 'react';
import { updateTrackingState } from '../services/api';

const SIMULATION_SPEED = 0.00005; // Lat/Lng degrees per tick
const TICK_RATE = 100; // ms
const STOP_RADIUS_METERS = 20;
const DEMO_STOP_DURATION = 10; // seconds
const NORMAL_STOP_DURATION = 120; // seconds
const VEHICLE_SPEED_KMH = 10; // Configurable average speed for ETA calculation
const PRE_ARRIVAL_THRESHOLD_METERS = 83; // 30 sec × (10 km/h in m/s) ≈ 83 m

// Haversine distance in meters (client-side, no server call needed)
function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (d) => d * (Math.PI / 180);
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const useRouteSimulation = (route, stops, isDemoMode = false, userToken, locationId) => {
    const [position, setPosition] = useState(null);
    const [status, setStatus] = useState('IDLE'); // IDLE, MOVING, STOPPED, COMPLETED
    const [currentStopIndex, setCurrentStopIndex] = useState(0);
    const [visitedStops, setVisitedStops] = useState([]);
    const [timeLeft, setTimeLeft] = useState(0);
    const [nextStopName, setNextStopName] = useState('');
    const [eta, setEta] = useState(null); // minutes to next stop, 0 = arrived, null = inactive
    const [preArrivalAlert, setPreArrivalAlert] = useState(false); // true = show 30-sec warning

    // Tracks which stop IDs have already fired the pre-arrival alert (prevents duplicates)
    const notifiedStopsRef = useRef(new Set());

    const stateRef = useRef({
        idx: 0, // Route point index (float)
        lat: 0,
        lng: 0,
        status: 'IDLE',
        stopIndex: 0
    });

    // Initialize position
    useEffect(() => {
        if (route && route.length > 0 && !position) {
            const start = route[0];
            setPosition({ lat: start[0], lng: start[1] });
            stateRef.current.lat = start[0];
            stateRef.current.lng = start[1];
            stateRef.current.idx = 0;
            if (stops && stops.length > 0) {
                setNextStopName(stops[0].name);
            }
        }
    }, [route, stops]);

    // Backend Sync
    const syncBackend = useCallback(async (extraData = {}) => {
        if (!userToken || !locationId) return;

        const payload = {
            lat: stateRef.current.lat,
            lng: stateRef.current.lng,
            simulationStatus: stateRef.current.status,
            currentStopIndex: stateRef.current.stopIndex,
            completedStops: visitedStops,
            ...extraData
        };

        try {
            await updateTrackingState(locationId, payload, userToken);
        } catch (err) {
            console.error("Sync failed", err);
        }
    }, [userToken, locationId, visitedStops]);

    // Periodic Sync
    useEffect(() => {
        if (status === 'IDLE' || status === 'COMPLETED') return;
        const interval = setInterval(() => syncBackend(), 3000);
        return () => clearInterval(interval);
    }, [status, syncBackend]);

    // Timer logic
    useEffect(() => {
        let timer;
        if (status === 'STOPPED' && timeLeft > 0) {
            timer = setInterval(() => {
                setTimeLeft((prev) => prev - 1);
            }, 1000);
        } else if (status === 'STOPPED' && timeLeft === 0) {
            // Timer finished, resume moving
            const stop = stops[currentStopIndex];
            setVisitedStops(prev => [...prev, stop.id]);

            const nextIdx = currentStopIndex + 1;

            // Update ref first to avoid race conditions in loop
            stateRef.current.status = 'MOVING';
            stateRef.current.stopIndex = nextIdx;
            setStatus('MOVING');
            setEta(null); // reset while we compute new ETA on next tick

            if (nextIdx < stops.length) {
                setCurrentStopIndex(nextIdx);
                setNextStopName(stops[nextIdx].name);
            } else {
                stateRef.current.status = 'COMPLETED';
                setStatus('COMPLETED');
                setNextStopName('Collection Completed');
                setEta(null);
            }
        }
        return () => clearInterval(timer);
    }, [status, timeLeft, stops, currentStopIndex]);

    // Physics Loop
    useEffect(() => {
        if (status !== 'MOVING' || !route) return;

        const loop = setInterval(() => {
            const currentIdx = stateRef.current.idx;
            const nextIdx = Math.floor(currentIdx) + 1;

            if (nextIdx >= route.length) {
                setStatus('COMPLETED');
                stateRef.current.status = 'COMPLETED';
                return;
            }

            const p1 = route[Math.floor(currentIdx)];
            const p2 = route[nextIdx];
            const dx = p2[0] - p1[0];
            const dy = p2[1] - p1[1];
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist === 0) {
                stateRef.current.idx += 1;
                return;
            }

            const step = SIMULATION_SPEED / dist;
            stateRef.current.idx += step;

            const progress = stateRef.current.idx - Math.floor(currentIdx);
            const newLat = p1[0] + dx * progress;
            const newLng = p1[1] + dy * progress;

            stateRef.current.lat = newLat;
            stateRef.current.lng = newLng;
            setPosition({ lat: newLat, lng: newLng });

            // Check Stop Proximity
            if (stops && stateRef.current.stopIndex < stops.length) {
                const targetStop = stops[stateRef.current.stopIndex];
                const dLat = newLat - targetStop.lat;
                const dLng = newLng - targetStop.lng;
                const distToStop = Math.sqrt(dLat * dLat + dLng * dLng) * 111000; // rough meters

                if (distToStop < STOP_RADIUS_METERS) {
                    // Arrived at stop
                    stateRef.current.status = 'STOPPED';
                    setStatus('STOPPED');
                    setTimeLeft(isDemoMode ? DEMO_STOP_DURATION : NORMAL_STOP_DURATION);
                    setPosition({ lat: targetStop.lat, lng: targetStop.lng }); // Snap
                    setEta(0); // Show "Arrived"

                    syncBackend({ event: 'STOP_ARRIVED', stopId: targetStop.id });
                } else {
                    // Pre-arrival notification: fire ONCE when within 30-second distance
                    if (
                        distToStop < PRE_ARRIVAL_THRESHOLD_METERS &&
                        !notifiedStopsRef.current.has(targetStop.id)
                    ) {
                        notifiedStopsRef.current.add(targetStop.id);
                        setPreArrivalAlert(true);
                    }

                    // Compute ETA to next stop
                    const speedMetersPerMin = (VEHICLE_SPEED_KMH * 1000) / 60;
                    const distMeters = calculateDistanceMeters(newLat, newLng, targetStop.lat, targetStop.lng);
                    const etaMinutes = Math.ceil(distMeters / speedMetersPerMin);
                    setEta(etaMinutes < 1 ? 1 : etaMinutes);
                }
            }
        }, TICK_RATE);

        return () => clearInterval(loop);
    }, [status, route, stops, isDemoMode, syncBackend]);

    const startSimulation = () => {
        setStatus('MOVING');
        stateRef.current.status = 'MOVING';
        setEta(null);
        setPreArrivalAlert(false);
        notifiedStopsRef.current = new Set();
    };

    const stopSimulation = () => {
        setStatus('IDLE');
        stateRef.current.status = 'IDLE';
        setEta(null);
        setPreArrivalAlert(false);
        notifiedStopsRef.current = new Set();
    };

    const dismissPreArrivalAlert = () => setPreArrivalAlert(false);

    return {
        position,
        status,
        currentStopIndex,
        visitedStops,
        timeLeft,
        nextStopName,
        eta,
        preArrivalAlert,
        dismissPreArrivalAlert,
        startSimulation,
        stopSimulation
    };
};
