import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, Circle, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useGPSTracking } from '../hooks/useGPSTracking';
import { useRouteSimulation } from '../hooks/useRouteSimulation';
import { fetchLocations } from '../services/api';
import VehicleAlert from './VehicleAlert';
import './LiveTrackingMap.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Calculate bearing between two points
const getBearing = (startLat, startLng, destLat, destLng) => {
    const startLatRad = (startLat * Math.PI) / 180;
    const startLngRad = (startLng * Math.PI) / 180;
    const destLatRad = (destLat * Math.PI) / 180;
    const destLngRad = (destLng * Math.PI) / 180;

    const y = Math.sin(destLngRad - startLngRad) * Math.cos(destLatRad);
    const x = Math.cos(startLatRad) * Math.sin(destLatRad) -
        Math.sin(startLatRad) * Math.cos(destLatRad) * Math.cos(destLngRad - startLngRad);

    const brng = Math.atan2(y, x);
    const brngDeg = (brng * 180) / Math.PI;
    return (brngDeg + 360) % 360;
};

// Vehicle marker icon (Google Maps style arrow)
const createVehicleIcon = (heading = 0) => {
    return new L.DivIcon({
        className: 'vehicle-marker',
        html: `<div class="vehicle-icon" style="transform: rotate(${heading}deg);">
                 <svg viewBox="0 0 24 24" width="40" height="40">
                   <path d="M12 2L2 22L12 18L22 22L12 2Z" fill="#4285F4" stroke="white" stroke-width="2"/>
                 </svg>
               </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
    });
};

// Map controller for centering and recentering
function MapController({ center, zoom, vehiclePosition, triggerRecenter }) {
    const map = useMap();

    useEffect(() => {
        if (center) {
            map.setView(center, zoom || 17, { animate: true, duration: 1.5 });
        }
    }, [center, zoom, map]);

    useEffect(() => {
        if (triggerRecenter && vehiclePosition) {
            map.setView([vehiclePosition.lat, vehiclePosition.lng], 19, { animate: true, duration: 1 });
        }
    }, [triggerRecenter, vehiclePosition, map]);

    return null;
}

// Animated vehicle marker with smooth transitions
function AnimatedVehicleMarker({ position }) {
    const [displayPosition, setDisplayPosition] = useState(null);
    const [displayHeading, setDisplayHeading] = useState(0);
    const animationRef = useRef(null);
    const prevDataRef = useRef(null);

    useEffect(() => {
        if (!position) return;

        const targetLat = position.lat;
        const targetLng = position.lng;
        let targetHeading = position.heading !== undefined ? position.heading : 0;

        // First position - no animation
        if (!prevDataRef.current) {
            setDisplayPosition({ lat: targetLat, lng: targetLng });
            setDisplayHeading(targetHeading);
            prevDataRef.current = { lat: targetLat, lng: targetLng, heading: targetHeading };
            return;
        }

        const startLat = prevDataRef.current.lat;
        const startLng = prevDataRef.current.lng;
        const startHeading = prevDataRef.current.heading;

        // Calculate heading if not provided
        if (position.heading === undefined && (targetLat !== startLat || targetLng !== startLng)) {
            targetHeading = getBearing(startLat, startLng, targetLat, targetLng);
        }

        const duration = 2000; // 2 second smooth transition
        const startTime = Date.now();

        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3); // Ease-out cubic

            const currentLat = startLat + (targetLat - startLat) * ease;
            const currentLng = startLng + (targetLng - startLng) * ease;

            // Smooth heading rotation (shortest path)
            let diff = (targetHeading - startHeading + 180) % 360 - 180;
            const currentHeading = (startHeading + diff * ease + 360) % 360;

            setDisplayPosition({ lat: currentLat, lng: currentLng });
            setDisplayHeading(currentHeading);

            if (progress < 1) {
                animationRef.current = requestAnimationFrame(animate);
            } else {
                prevDataRef.current = { lat: targetLat, lng: targetLng, heading: targetHeading };
            }
        };

        animationRef.current = requestAnimationFrame(animate);
        return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); };
    }, [position]);

    if (!displayPosition) return null;

    return (
        <Marker position={[displayPosition.lat, displayPosition.lng]} icon={createVehicleIcon(displayHeading)}>
            <Popup>
                <div className="vehicle-popup">
                    <strong>🚛 Waste Collection Vehicle</strong>
                    <p>Speed: {Math.round(position?.speed || 0)} km/h</p>
                </div>
            </Popup>
        </Marker>
    );
}

function LiveTrackingMap({ locationId, height = '500px', onVehicleAlert }) {
    // 1. Fetch Route Data
    const [locationData, setLocationData] = useState(null);
    useEffect(() => {
        fetchLocations().then(locs => {
            const loc = locs.find(l => l.id === parseInt(locationId));
            setLocationData(loc);
        });
    }, [locationId]);

    // 2. Simulation Hook
    // Needs user token for backend sync - grabbing from localStorage for demo
    const userStr = localStorage.getItem('safaisetu_admin');
    const userToken = userStr ? JSON.parse(userStr).token : null;
    const isDemoMode = true; // Hardcoded for this task

    const {
        position: simPosition,
        status: simStatus,
        visitedStops,
        timeLeft,
        nextStopName,
        eta,
        preArrivalAlert,
        dismissPreArrivalAlert,
        startSimulation,
        stopSimulation
    } = useRouteSimulation(
        locationData?.route,
        locationData?.stops,
        isDemoMode,
        userToken,
        locationId
    );

    // 3. Live GPS (Viewer)
    const { position: livePosition, connectionStatus, error, currentAlert } = useGPSTracking(locationId, false);

    useEffect(() => {
        if (currentAlert && onVehicleAlert) {
            onVehicleAlert(currentAlert.type);
        }
    }, [currentAlert, onVehicleAlert]);

    // 4. Decide what to show (Simulation vs Live)
    // If simulation is running (MOVING/STOPPED), show sim state. Otherwise show live.
    const isSimActive = simStatus !== 'IDLE';
    const displayPosition = isSimActive ? simPosition : livePosition;

    // State
    const [mapCenter, setMapCenter] = useState([17.869284, 78.456124]); // Default Nagulapally
    const [hasReceivedFirstPosition, setHasReceivedFirstPosition] = useState(false);
    const [zoom] = useState(17);
    const [recenterToggle, setRecenterToggle] = useState(false);
    const [isFullScreen, setIsFullScreen] = useState(false);

    const containerRef = useRef(null);

    // Auto-center updates
    useEffect(() => {
        if (displayPosition && !hasReceivedFirstPosition) {
            setMapCenter([displayPosition.lat, displayPosition.lng]);
            setHasReceivedFirstPosition(true);
        }
    }, [displayPosition, hasReceivedFirstPosition]);

    const handleRecenter = () => {
        setRecenterToggle(prev => !prev);
    };

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen().catch(err => {
                console.error(`Fullscreen error: ${err.message}`);
            });
            setIsFullScreen(true);
        } else {
            document.exitFullscreen();
            setIsFullScreen(false);
        }
    };

    return (
        <div
            ref={containerRef}
            className={`live-tracking-container ${isFullScreen ? 'fullscreen-mode' : ''}`}
            style={{ height: isFullScreen ? '100vh' : height }}
        >
            {/* Header / HUD */}
            {/* Header removed */}

            {/* Pre-Arrival Alert: fires once when truck is ~83 m (30 sec) from next stop */}
            {preArrivalAlert && (
                <VehicleAlert
                    type="approaching"
                    onDismiss={dismissPreArrivalAlert}
                    autoDismissSeconds={30}
                />
            )}

            {/* Simulation Status Overlay (Countdown) */}
            {isSimActive && simStatus === 'STOPPED' && (
                <div className="simulation-hud overlay-center">
                    <div className="hud-card">
                        <h3>🛑 STOPPED</h3>
                        <div className="countdown-timer">{timeLeft}s</div>
                        <p>Auto-Buzzer Triggered 🔔</p>
                        <p>Leaving soon...</p>
                    </div>
                </div>
            )}

            {/* Simulation Completed Overlay */}
            {simStatus === 'COMPLETED' && (
                <div className="simulation-hud overlay-center">
                    <div className="hud-card success">
                        <h3>✅ COLLECTION COMPLETED</h3>
                        <p>All stops visited.</p>
                        <button onClick={stopSimulation}>Close</button>
                    </div>
                </div>
            )}

            {/* ETA Badge — shown while vehicle is moving toward next stop */}
            {isSimActive && simStatus === 'MOVING' && eta !== null && (
                <div style={{
                    position: 'absolute',
                    bottom: '60px',
                    left: '12px',
                    zIndex: 900,
                    background: 'rgba(0,0,0,0.72)',
                    color: '#fff',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '0.9rem',
                    fontWeight: '600',
                    backdropFilter: 'blur(6px)',
                    pointerEvents: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 12px rgba(0,0,0,0.35)'
                }}>
                    {eta === 0
                        ? '✅ Arrived'
                        : `🚛 Arriving in ${eta} min`
                    }
                </div>
            )}

            {/* Route Progress Bar — visible while simulation is active */}
            {isSimActive && locationData?.stops?.length > 0 && (() => {
                const total = locationData.stops.length;
                const completed = visitedStops.length;
                const pct = Math.round((completed / total) * 100);
                return (
                    <div style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        right: '52px',
                        zIndex: 900,
                        background: 'rgba(0,0,0,0.72)',
                        color: '#fff',
                        borderRadius: '10px',
                        padding: '8px 12px',
                        backdropFilter: 'blur(6px)',
                        pointerEvents: 'none',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.35)'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: '600', letterSpacing: '0.02em' }}>
                                🗺️ Route Progress
                            </span>
                            <span style={{ fontSize: '0.82rem', fontWeight: '700', color: completed === total ? '#34A853' : '#fff' }}>
                                {completed} / {total} stops completed
                            </span>
                        </div>
                        {/* Progress bar track */}
                        <div style={{ background: 'rgba(255,255,255,0.2)', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                            <div style={{
                                width: `${pct}%`,
                                height: '100%',
                                borderRadius: '4px',
                                background: completed === total
                                    ? '#34A853'  // green when all done
                                    : 'linear-gradient(90deg, #4285F4, #34A853)',
                                transition: 'width 0.4s ease'
                            }} />
                        </div>
                    </div>
                );
            })()}

            {/* Error display */}
            {error && !isSimActive && (
                <div className="tracking-error">
                    ⚠️ {error}
                </div>
            )}

            {/* Map */}
            <div className="map-wrapper">
                <MapContainer
                    center={mapCenter}
                    zoom={zoom}
                    style={{ height: '100%', width: '100%' }}
                    zoomControl={false}
                    scrollWheelZoom={true}
                >
                    <MapController
                        center={hasReceivedFirstPosition ? null : mapCenter}
                        zoom={zoom}
                        vehiclePosition={displayPosition}
                        triggerRecenter={recenterToggle}
                    />

                    {/* Base Layer */}
                    <TileLayer
                        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                        attribution='&copy; Esri'
                        maxZoom={20}
                    />

                    {/* Simulation Route Path */}
                    {locationData?.route && (
                        <Polyline
                            positions={locationData.route}
                            pathOptions={{
                                color: '#4285F4',
                                weight: 6,
                                opacity: 0.8,
                                lineCap: 'round'
                            }}
                        />
                    )}

                    {/* Simulation Stops */}
                    {locationData?.stops && locationData.stops.map(stop => {
                        const isVisited = visitedStops.includes(stop.id);
                        return (
                            <CircleMarker
                                key={stop.id}
                                center={[stop.lat, stop.lng]}
                                radius={8}
                                pathOptions={{
                                    color: 'white',
                                    fillColor: isVisited ? '#34A853' : '#EA4335', // Green if visited, Red pending
                                    fillOpacity: 1,
                                    weight: 2
                                }}
                            >
                                <Popup>{stop.name} ({stop.type})</Popup>
                            </CircleMarker>
                        );
                    })}

                    {/* Vehicle Marker */}
                    {displayPosition && <AnimatedVehicleMarker position={displayPosition} />}
                </MapContainer>

                {/* Floating Controls */}

                {/* 1. Fullscreen Toggle (Top Right) */}
                <button
                    className="custom-control-btn fullscreen-btn"
                    onClick={toggleFullScreen}
                    title="Toggle Fullscreen"
                >
                    {isFullScreen ? (
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2-2v3" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                        </svg>
                    )}
                </button>

                {/* 2. Start Simulation (Bottom Left - Floating) */}
                {userToken && !isSimActive && locationData?.route && (
                    <button
                        className="custom-control-btn simulation-btn"
                        onClick={startSimulation}
                        title="Start Automated Collection"
                    >
                        ▶️ Start
                    </button>
                )}

                {/* 3. GPS Recenter (Bottom Right) */}
                <button
                    className="custom-control-btn gps-btn"
                    onClick={handleRecenter}
                    disabled={!displayPosition}
                    title="Recenter on Vehicle"
                >
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="22" y1="12" x2="18" y2="12" />
                        <line x1="6" y1="12" x2="2" y2="12" />
                        <line x1="12" y1="6" x2="12" y2="2" />
                        <line x1="12" y1="22" x2="12" y2="18" />
                        <circle cx="12" cy="12" r="2" fill="currentColor" />
                    </svg>
                </button>
            </div>
        </div>
    );
}

export default LiveTrackingMap;
