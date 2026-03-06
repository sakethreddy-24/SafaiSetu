import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './VehicleMap.css';

// Fix for default marker icons in webpack/vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom truck icon
const truckIcon = new L.DivIcon({
    className: 'truck-marker',
    html: '<div class="truck-icon-container">🚛</div>',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
});

// Custom user location icon
const userIcon = new L.DivIcon({
    className: 'user-marker',
    html: '<div class="user-icon-container">📍</div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
});

// Component to auto-center map on vehicle
function MapUpdater({ vehiclePosition }) {
    const map = useMap();

    useEffect(() => {
        if (vehiclePosition) {
            map.setView([vehiclePosition.lat, vehiclePosition.lng], 15, { animate: true });
        }
    }, [vehiclePosition, map]);

    return null;
}

function VehicleMap({
    vehiclePosition,
    userPosition,
    wardCenter,
    wardName,
    showUserLocation = true,
    height = '300px',
    zoom = 15
}) {
    // Default to a central India location if no position provided
    const defaultCenter = wardCenter || { lat: 17.385044, lng: 78.486671 }; // Hyderabad
    const center = vehiclePosition || defaultCenter;

    return (
        <div className="vehicle-map-container" style={{ height }}>
            <MapContainer
                center={[center.lat, center.lng]}
                zoom={zoom}
                style={{ height: '100%', width: '100%', borderRadius: '0.75rem' }}
                scrollWheelZoom={false}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapUpdater vehiclePosition={vehiclePosition} userPosition={userPosition} />

                {/* Vehicle marker */}
                {vehiclePosition && (
                    <Marker position={[vehiclePosition.lat, vehiclePosition.lng]} icon={truckIcon}>
                        <Popup>
                            <div className="popup-content">
                                <strong>🚛 Collection Vehicle</strong>
                                <p>{vehiclePosition.status || 'En route'}</p>
                            </div>
                        </Popup>
                    </Marker>
                )}

                {/* User location marker */}
                {showUserLocation && userPosition && (
                    <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon}>
                        <Popup>
                            <div className="popup-content">
                                <strong>📍 Your Location</strong>
                                <p>{wardName || 'Current position'}</p>
                            </div>
                        </Popup>
                    </Marker>
                )}
            </MapContainer>

            {/* Legend */}
            <div className="map-legend">
                <div className="legend-item">
                    <span>🚛</span> Collection Vehicle
                </div>
                {showUserLocation && (
                    <div className="legend-item">
                        <span>📍</span> Your Location
                    </div>
                )}
            </div>
        </div>
    );
}

export default VehicleMap;
