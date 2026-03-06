import { useState, useEffect, useCallback } from 'react';
import { fetchSchedules, fetchTodaySchedules } from '../services/api';
import TruckLoader from './TruckLoader';
import WasteSegregationBanner from './WasteSegregationBanner';
import LiveTrackingMap from './LiveTrackingMap';
import VehicleAlert from './VehicleAlert';
import DayDetailModal from './DayDetailModal';

const API_BASE = 'http://localhost:5000/api';

const Dashboard = ({ location, onChangeLocation }) => {
    const [todaySchedules, setTodaySchedules] = useState([]);
    const [allSchedules, setAllSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [reminder, setReminder] = useState(null);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [todayInfo, setTodayInfo] = useState(null);

    // New state for real-time features
    const [selectedDay, setSelectedDay] = useState(null);
    const [vehiclePosition, setVehiclePosition] = useState(null);
    const [vehicleAlert, setVehicleAlert] = useState(null);
    const [collectionStatus, setCollectionStatus] = useState('not_started');
    const [reportStatus, setReportStatus] = useState(null); // null | 'submitting' | 'success' | 'already_reported' | 'error'

    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Format time in IST
    const formatTimeIST = (date) => {
        return date.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
    };

    const formatDateIST = (date) => {
        return date.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            weekday: 'long',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    // Update current time every second
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // Poll for vehicle position and collection status
    useEffect(() => {
        const pollVehicle = async () => {
            try {
                // Get vehicles for this location
                const response = await fetch(`${API_BASE}/vehicles/location/${location.id}`);
                if (response.ok) {
                    const vehicles = await response.json();
                    const activeVehicle = vehicles.find(v => v.status === 'ACTIVE');

                    if (activeVehicle && activeVehicle.hasGPS) {
                        // Get detailed vehicle position
                        const posResponse = await fetch(`${API_BASE}/vehicles`);
                        if (posResponse.ok) {
                            const allVehicles = await posResponse.json();
                            const vehicleData = allVehicles.find(v => v.vehicleId === activeVehicle.vehicleId);

                            if (vehicleData && vehicleData.lastLatitude) {
                                const newPosition = {
                                    lat: vehicleData.lastLatitude,
                                    lng: vehicleData.lastLongitude,
                                    status: vehicleData.status
                                };

                                // Check if vehicle just entered ward (simulated proximity)
                                if (!vehiclePosition && newPosition) {
                                    // Vehicle just appeared - show approaching alert
                                    setVehicleAlert('approaching');
                                }

                                setVehiclePosition(newPosition);
                            }
                        }
                    }
                }

                // Get collection status
                const statusResponse = await fetch(`${API_BASE}/collection/status/${location.id}`);
                if (statusResponse.ok) {
                    const status = await statusResponse.json();

                    // Check if collection just started
                    if (status.status === 'in_progress' && collectionStatus !== 'in_progress') {
                        setVehicleAlert('started');
                    }

                    setCollectionStatus(status.status || 'not_started');
                }
            } catch (err) {
                // Silently handle polling errors
                console.log('Vehicle polling error:', err);
            }
        };

        // Poll every 5 seconds
        pollVehicle();
        const pollInterval = setInterval(pollVehicle, 5000);

        return () => clearInterval(pollInterval);
    }, [location.id, vehiclePosition, collectionStatus]);

    const checkReminders = useCallback((schedules) => {
        if (!schedules || schedules.length === 0) {
            setReminder(null);
            return;
        }

        const now = new Date();
        const istTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const currentHour = istTime.getHours();
        const currentMinutes = istTime.getMinutes();
        const currentTimeInMinutes = currentHour * 60 + currentMinutes;

        for (const schedule of schedules) {
            const [scheduleHour, scheduleMinutes] = schedule.time.split(':').map(Number);
            const scheduleTimeInMinutes = scheduleHour * 60 + scheduleMinutes;
            const reminderTimeInMinutes = scheduleTimeInMinutes - 30;

            if (currentTimeInMinutes >= reminderTimeInMinutes && currentTimeInMinutes < scheduleTimeInMinutes) {
                const minutesRemaining = scheduleTimeInMinutes - currentTimeInMinutes;
                setReminder({
                    wasteType: schedule.wasteType,
                    time: schedule.time,
                    minutesRemaining
                });
                return;
            }
        }

        setReminder(null);
    }, []);

    useEffect(() => {
        const loadSchedules = async () => {
            try {
                setLoading(true);
                const [todayResponse, all] = await Promise.all([
                    fetchTodaySchedules(location.id),
                    fetchSchedules(location.id)
                ]);

                const schedules = todayResponse.schedules || todayResponse || [];
                setTodaySchedules(schedules);
                setTodayInfo(todayResponse.isHoliday || todayResponse.isException ? todayResponse : null);
                setAllSchedules(all);
                setError(null);
                checkReminders(schedules);
            } catch (err) {
                setError('Failed to load schedules. Please try again.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        loadSchedules();
    }, [location.id, checkReminders]);

    useEffect(() => {
        if (todaySchedules.length === 0) return;

        const intervalId = setInterval(() => {
            checkReminders(todaySchedules);
        }, 60000);

        return () => clearInterval(intervalId);
    }, [todaySchedules, checkReminders]);

    const dismissReminder = () => {
        setReminder(null);
    };

    const dismissVehicleAlert = () => {
        setVehicleAlert(null);
    };

    const handleReportMissedPickup = async () => {
        setReportStatus('submitting');
        try {
            const userData = JSON.parse(localStorage.getItem('safaisetu_user') || '{}');
            const userId = userData.mobile || userData.name || 'anonymous';
            const ward = userData.ward || location.name;

            const res = await fetch(`${API_BASE}/reports/missed-pickup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, ward, locationId: location.id })
            });

            if (res.status === 429) {
                setReportStatus('already_reported');
            } else if (res.ok) {
                setReportStatus('success');
            } else {
                setReportStatus('error');
            }
        } catch {
            setReportStatus('error');
        }
    };

    const handleDayClick = (dayIndex) => {
        setSelectedDay(dayIndex);
    };

    const closeDayModal = () => {
        setSelectedDay(null);
    };

    const groupSchedulesByDay = () => {
        const grouped = {};
        allSchedules.forEach(schedule => {
            const day = daysOfWeek[schedule.dayOfWeek];
            if (!grouped[day]) {
                grouped[day] = [];
            }
            grouped[day].push(schedule);
        });
        return grouped;
    };

    const getWasteTypeClass = (wasteType) => {
        return wasteType.toLowerCase();
    };

    const getCollectionStatusBadge = () => {
        switch (collectionStatus) {
            case 'in_progress':
                return <span className="status-badge in-progress">🚛 Collection In Progress</span>;
            case 'completed':
                return <span className="status-badge completed">✅ Collection Completed</span>;
            default:
                return <span className="status-badge not-started">⏳ Not Started</span>;
        }
    };

    const groupedSchedules = groupSchedulesByDay();
    const currentDay = daysOfWeek[new Date().getDay()];

    if (loading) {
        return <TruckLoader isLoading={loading} />;
    }

    if (error) {
        return <div className="error">{error}</div>;
    }

    return (
        <div className="dashboard">
            {/* Vehicle Alert Overlay */}
            {vehicleAlert && (
                <VehicleAlert
                    type={vehicleAlert}
                    onDismiss={dismissVehicleAlert}
                    autoDismissSeconds={30}
                />
            )}

            {/* Day Detail Modal */}
            {selectedDay !== null && (
                <DayDetailModal
                    day={daysOfWeek[selectedDay]}
                    dayIndex={selectedDay}
                    schedules={allSchedules}
                    wardName={location.name}
                    vehiclePosition={vehiclePosition}
                    onClose={closeDayModal}
                />
            )}

            {reminder && (
                <div className="reminder-banner">
                    <div className="reminder-content">
                        <span className="reminder-icon">⏰</span>
                        <div className="reminder-text">
                            <strong>Reminder!</strong> {reminder.wasteType} collection in {reminder.minutesRemaining} minutes (at {reminder.time} IST)
                        </div>
                        <button className="reminder-dismiss" onClick={dismissReminder}>✕</button>
                    </div>
                </div>
            )}

            <header className="dashboard-header">
                <div className="header-info">
                    <h1>📍 {location.name}</h1>
                    <span className="location-area">{location.area}</span>
                    <div className="time-display">
                        <span className="time-icon">🕐</span>
                        <span>{formatTimeIST(currentTime)} IST</span>
                        <span>•</span>
                        <span>{formatDateIST(currentTime)}</span>
                    </div>
                </div>
                <button className="change-location-btn" onClick={onChangeLocation}>
                    ← Change Location
                </button>
            </header>

            {/* Waste Segregation Banner - Always Visible */}
            <WasteSegregationBanner />

            {/* Collection Status */}
            <div className="collection-status-section">
                {getCollectionStatusBadge()}
            </div>

            {/* Real-time Vehicle Map */}
            <LiveTrackingMap
                locationId={location.id}
                height="350px"
                onVehicleAlert={setVehicleAlert}
            />

            <div className="today-section">
                <div className="section-header">
                    <h2>🗓️ Today's Collection</h2>
                    <span className="section-badge">{currentDay}</span>
                </div>
                {todaySchedules.length > 0 ? (
                    <div className="today-schedules">
                        {todaySchedules.map((schedule) => (
                            <div key={schedule.id} className={`schedule-card today-card ${getWasteTypeClass(schedule.wasteType)}`}>
                                <div className="waste-type-icon">
                                    {schedule.wasteType === 'General' ? '🗑️' :
                                        schedule.wasteType === 'Recycling' ? '♻️' : '🌱'}
                                </div>
                                <div className="schedule-info">
                                    <h3>{schedule.wasteType}</h3>
                                    <p className="collection-time">
                                        🕐 Collection at {schedule.time} IST
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="no-collection">
                        <p>✅ No collection scheduled for today</p>
                    </div>
                )}
            </div>

            {/* Missed Pickup Report */}
            <div style={{ margin: '1.5rem 0', padding: '1.25rem 1.5rem', background: 'var(--bg-glass)', borderRadius: '1rem', border: '1px solid rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                    <div style={{ fontWeight: '700', fontSize: '1rem', color: 'var(--text-primary)' }}>🚨 Garbage not collected today?</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Let your admin know about the missed pickup.</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {reportStatus === 'success' && <span style={{ color: '#10b981', fontWeight: '600', fontSize: '0.9rem' }}>✅ Report submitted!</span>}
                    {reportStatus === 'already_reported' && <span style={{ color: '#f59e0b', fontWeight: '600', fontSize: '0.9rem' }}>⚠️ Already reported today</span>}
                    {reportStatus === 'error' && <span style={{ color: '#ef4444', fontWeight: '600', fontSize: '0.9rem' }}>❌ Failed to submit</span>}
                    <button
                        onClick={handleReportMissedPickup}
                        disabled={reportStatus === 'submitting' || reportStatus === 'success' || reportStatus === 'already_reported'}
                        style={{
                            background: (reportStatus === 'success' || reportStatus === 'already_reported') ? 'rgba(0,0,0,0.08)' : 'linear-gradient(135deg, #ef4444, #dc2626)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '0.6rem',
                            padding: '0.6rem 1.2rem',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            cursor: (reportStatus === 'submitting' || reportStatus === 'success' || reportStatus === 'already_reported') ? 'not-allowed' : 'pointer',
                            opacity: (reportStatus === 'success' || reportStatus === 'already_reported') ? 0.5 : 1,
                            transition: 'all 0.2s ease'
                        }}
                    >
                        {reportStatus === 'submitting' ? '⏳ Submitting…' : '🚨 Report Missed Pickup'}
                    </button>
                </div>
            </div>

            <div className="upcoming-section">
                <h2>📅 Weekly Schedule</h2>
                <p className="click-hint">Click on any day to view details</p>
                <div className="weekly-schedule">
                    {daysOfWeek.map((day, index) => {
                        const daySchedules = groupedSchedules[day] || [];
                        const isToday = day === currentDay;

                        return (
                            <div
                                key={day}
                                className={`day-card ${isToday ? 'current-day' : ''} clickable`}
                                onClick={() => handleDayClick(index)}
                            >
                                <h3>{day.slice(0, 3)} {isToday && '✦'}</h3>
                                {daySchedules.length > 0 ? (
                                    <div className="day-schedules">
                                        {daySchedules.map((schedule) => (
                                            <div key={schedule.id} className={`mini-schedule ${getWasteTypeClass(schedule.wasteType)}-mini`}>
                                                <span className="mini-icon">
                                                    {schedule.wasteType === 'General' ? '🗑️' :
                                                        schedule.wasteType === 'Recycling' ? '♻️' : '🌱'}
                                                </span>
                                                <span className="mini-type">{schedule.wasteType.slice(0, 3)}</span>
                                                <span className="mini-time">{schedule.time}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="no-schedule">—</p>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
