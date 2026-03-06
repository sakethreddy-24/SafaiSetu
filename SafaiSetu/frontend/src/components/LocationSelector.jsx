
import { useState, useEffect } from 'react';
import { fetchLocations } from '../services/api';
import TruckLoader from './TruckLoader';

const LocationSelector = ({ onLocationSelect }) => {
    const [locations, setLocations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const loadLocations = async () => {
            try {
                setLoading(true);
                const data = await fetchLocations();
                setLocations(data);
                setError(null);
            } catch (err) {
                setError('Failed to load locations. Please try again.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        loadLocations();
    }, []);

    if (loading) {
        return <TruckLoader isLoading={loading} />;
    }

    if (error) {
        return <div className="error">{error}</div>;
    }

    return (
        <div className="location-selector">
            <h1>🗑️ Waste Collection Reminder</h1>
            <p className="subtitle">Select your location to view collection schedules</p>

            <div className="location-grid">
                {locations.map((location) => (
                    <div
                        key={location.id}
                        className="location-card"
                        onClick={() => onLocationSelect(location)}
                    >
                        <div className="location-icon">📍</div>
                        <h3>{location.name}</h3>
                        <p className="location-area">{location.area}</p>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default LocationSelector;
