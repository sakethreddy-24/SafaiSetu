import { useLanguage } from '../i18n/LanguageContext';
import VehicleMap from './VehicleMap';
import './DayDetailModal.css';

function DayDetailModal({
    day,
    dayIndex,
    schedules,
    wardName,
    vehiclePosition,
    onClose
}) {
    const { t } = useLanguage();

    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const daySchedules = schedules.filter(s => s.dayOfWeek === dayIndex);

    const getWasteIcon = (type) => {
        switch (type) {
            case 'General': return '🗑️';
            case 'Recycling': return '♻️';
            case 'Organic': return '🌱';
            default: return '📦';
        }
    };

    return (
        <div className="day-detail-overlay" onClick={onClose}>
            <div className="day-detail-modal" onClick={e => e.stopPropagation()}>
                <button className="modal-close-btn" onClick={onClose}>✕</button>

                <div className="modal-header">
                    <h2>{daysOfWeek[dayIndex]}</h2>
                    <span className="ward-badge">{wardName || t('yourWard') || 'Your Ward'}</span>
                </div>

                <div className="modal-content">
                    {/* Schedules for this day */}
                    <div className="day-schedules">
                        <h3>{t('scheduledCollections') || 'Scheduled Collections'}</h3>
                        {daySchedules.length > 0 ? (
                            <div className="schedule-list">
                                {daySchedules.map((schedule, index) => (
                                    <div key={index} className={`schedule-item ${schedule.wasteType.toLowerCase()}`}>
                                        <span className="schedule-icon">{getWasteIcon(schedule.wasteType)}</span>
                                        <div className="schedule-info">
                                            <span className="schedule-type">{schedule.wasteType}</span>
                                            <span className="schedule-time">{schedule.time} IST</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="no-schedules">{t('noCollections') || 'No collections scheduled for this day.'}</p>
                        )}
                    </div>

                    {/* Map View */}
                    <div className="day-map-section">
                        <h3>{t('wardRouteMap') || 'Ward Route Map'}</h3>
                        <VehicleMap
                            vehiclePosition={vehiclePosition}
                            wardName={wardName}
                            height="250px"
                            showUserLocation={false}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DayDetailModal;
