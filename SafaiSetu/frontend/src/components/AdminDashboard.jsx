import { useState, useEffect } from 'react';
import LiveTrackingMap from './LiveTrackingMap';
import { useGPSTracking } from '../hooks/useGPSTracking';
import './AdminDashboard.css';

const API_BASE = 'http://localhost:5000/api';

const AdminDashboard = ({ onBack }) => {
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [missedReports, setMissedReports] = useState([]);
    const [formData, setFormData] = useState({
        wasteType: 'General',
        dayOfWeek: 0,
        time: '08:00'
    });

    // Admin's assigned village — single assignment, no switching
    const adminData = JSON.parse(localStorage.getItem('safaisetu_admin') || '{}');
    const assignedLocation = adminData.assignedLocation;
    const assignedLocationName = adminData.assignedLocationName || `Location ${assignedLocation}`;

    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const wasteTypes = ['General', 'Recycling', 'Organic'];
    const today = new Date().getDay();

    // Use GPS tracking hook for the selected location
    const {
        position,
        session,
        connectionStatus,
        isTracking,
        startTracking,
        stopTracking,
        error: gpsError
    } = useGPSTracking(assignedLocation, true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const token = adminData?.token;

            const schedulesRes = await fetch(`${API_BASE}/admin/schedules`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!schedulesRes.ok) {
                if (schedulesRes.status === 401) {
                    onBack(); // Force logout on 401
                    return;
                }
                throw new Error('Failed to load schedules');
            }

            const schedulesData = await schedulesRes.json();
            setSchedules(schedulesData);

            // Fetch missed pickup reports for this location
            try {
                const reportsRes = await fetch(`${API_BASE}/admin/reports/missed-pickup`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (reportsRes.ok) setMissedReports(await reportsRes.json());
            } catch { /* non-critical, ignore */ }

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleStartTracking = async () => {
        const result = await startTracking();
        if (!result.success) {
            alert(`Failed to start tracking: ${result.error}`);
        }
    };

    const handleStopTracking = async () => {
        await stopTracking();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const url = editingId
                ? `${API_BASE}/admin/schedules/${editingId}`
                : `${API_BASE}/admin/schedules`;

            const response = await fetch(url, {
                method: editingId ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${adminData?.token}`
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) throw new Error('Failed to save schedule');

            await loadData();
            resetForm();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleEdit = (schedule) => {
        setEditingId(schedule.id);
        setFormData({
            wasteType: schedule.wasteType,
            dayOfWeek: schedule.dayOfWeek,
            time: schedule.time
        });
    };

    const handleDelete = async (id) => {
        if (!confirm('Delete this schedule?')) return;

        try {
            const response = await fetch(`${API_BASE}/admin/schedules/${id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${adminData?.token}`
                }
            });

            if (!response.ok) throw new Error('Failed to delete schedule');
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    const resetForm = () => {
        setEditingId(null);
        setFormData({
            wasteType: 'General',
            dayOfWeek: 0,
            time: '08:00'
        });
    };


    const getTrackingStatus = () => {
        if (isTracking) return 'streaming';
        if (session?.status === 'active') return 'active';
        if (session?.status === 'completed') return 'completed';
        return 'not_started';
    };

    if (loading) return <div className="loading">Loading admin data...</div>;
    if (error) {
        return (
            <div className="admin-dashboard">
                <header className="admin-header">
                    <div>
                        <h1>🔧 Admin Dashboard</h1>
                        <p className="admin-subtitle">Manage waste collection schedules and tracking</p>
                    </div>
                    <button className="back-btn" onClick={onBack}>← Logout</button>
                </header>
                <div className="error-container" style={{ textAlign: 'center', padding: '4rem', background: 'var(--bg-glass)', borderRadius: '1.5rem', margin: '2rem' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
                    <h2 style={{ color: '#f87171', marginBottom: '1rem' }}>Error Loading Dashboard</h2>
                    <p className="error">{error}</p>
                    <button className="btn-primary" onClick={loadData} style={{ marginTop: '2rem' }}>Retry</button>
                </div>
            </div>
        );
    }

    const trackingStatus = getTrackingStatus();

    return (
        <div className="admin-dashboard">
            <header className="admin-header">
                <div>
                    <h1>🔧 Admin Dashboard</h1>
                    <p className="admin-subtitle">Manage waste collection schedules and tracking</p>
                </div>
                <button className="back-btn" onClick={onBack}>← Logout</button>
            </header>

            {/* GPS Tracking Panel */}
            <div className="tracking-panel">
                <div className="tracking-header">
                    <h2>🚛 Live GPS Tracking</h2>
                    <div className="location-selector">
                        <label>Assigned Ward:</label>
                        <span className="assigned-ward-label">{assignedLocationName}</span>
                    </div>
                </div>

                {gpsError && (
                    <div className="gps-error">
                        ⚠️ GPS Error: {gpsError}
                    </div>
                )}

                <div className="tracking-content">
                    <div className="map-section">
                        <LiveTrackingMap
                            locationId={assignedLocation}
                            height="300px"
                        />
                    </div>

                    <div className="control-section">
                        <div className="status-display">
                            <h3>Today's Status - {daysOfWeek[today]}</h3>
                            <div className={`status-indicator ${trackingStatus}`}>
                                {trackingStatus === 'not_started' && '⏳ Not Started'}
                                {trackingStatus === 'streaming' && '📡 GPS Streaming'}
                                {trackingStatus === 'active' && '🚛 In Progress'}
                                {trackingStatus === 'completed' && '✅ Completed'}
                            </div>
                            <div className="connection-status">
                                Connection: <span className={connectionStatus}>{connectionStatus}</span>
                            </div>
                        </div>

                        {!isTracking ? (
                            <button
                                className="start-tracking-btn"
                                onClick={handleStartTracking}
                                disabled={session?.status === 'completed'}
                            >
                                ▶️ Start GPS Tracking
                            </button>
                        ) : (
                            <button
                                className="stop-tracking-btn"
                                onClick={handleStopTracking}
                            >
                                ⏹️ Stop & Complete Collection
                            </button>
                        )}

                        {position && (
                            <div className="gps-info">
                                <p>📍 {position.lat.toFixed(6)}, {position.lng.toFixed(6)}</p>
                                <p>🏎️ Speed: {Math.round(position.speed || 0)} km/h</p>
                                <p>🧭 Accuracy: {Math.round(position.accuracy || 0)}m</p>
                            </div>
                        )}

                        <p className="tracking-hint">
                            {isTracking
                                ? 'GPS coordinates are being sent to users...'
                                : 'Click to start streaming your GPS position'}
                        </p>
                    </div>
                </div>
            </div>

            <div className="admin-content">
                <div className="admin-form-section">
                    <h2>{editingId ? '✏️ Edit Schedule' : '➕ Add New Schedule'}</h2>
                    <form onSubmit={handleSubmit} className="schedule-form">
                        <div className="form-group">
                            <label>Location</label>
                            <div className="assigned-location-display">
                                📍 {assignedLocationName}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Waste Type</label>
                            <select
                                value={formData.wasteType}
                                onChange={(e) => setFormData({ ...formData, wasteType: e.target.value })}
                            >
                                {wasteTypes.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Day of Week</label>
                            <select
                                value={formData.dayOfWeek}
                                onChange={(e) => setFormData({ ...formData, dayOfWeek: parseInt(e.target.value) })}
                            >
                                {daysOfWeek.map((day, i) => (
                                    <option key={i} value={i}>{day}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Time (IST)</label>
                            <input
                                type="time"
                                value={formData.time}
                                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                            />
                        </div>

                        <div className="form-actions">
                            <button type="submit" className="btn-primary">
                                {editingId ? 'Update' : 'Create'} Schedule
                            </button>
                            {editingId && (
                                <button type="button" className="btn-secondary" onClick={resetForm}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>
                </div>

                <div className="admin-list-section">
                    <h2>📋 Schedules for {assignedLocationName} ({schedules.length})</h2>
                    <div className="schedules-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Location</th>
                                    <th>Type</th>
                                    <th>Day</th>
                                    <th>Time</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {schedules.map(schedule => (
                                    <tr key={schedule.id}>
                                        <td>#{schedule.id}</td>
                                        <td>{assignedLocationName}</td>
                                        <td>
                                            <span className={`type-badge ${schedule.wasteType.toLowerCase()}`}>
                                                {schedule.wasteType === 'General' ? '🗑️' :
                                                    schedule.wasteType === 'Recycling' ? '♻️' : '🌱'} {schedule.wasteType}
                                            </span>
                                        </td>
                                        <td>{daysOfWeek[schedule.dayOfWeek]}</td>
                                        <td>{schedule.time} IST</td>
                                        <td className="actions">
                                            <button className="btn-edit" onClick={() => handleEdit(schedule)}>Edit</button>
                                            <button className="btn-delete" onClick={() => handleDelete(schedule.id)}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Missed Pickup Reports */}
                <div className="schedule-section" style={{ marginTop: '2rem' }}>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        📋 Missed Pickup Reports
                        {missedReports.length > 0 && (
                            <span style={{ background: '#ef4444', color: '#fff', borderRadius: '1rem', padding: '2px 9px', fontSize: '0.78rem', fontWeight: '700' }}>
                                {missedReports.length}
                            </span>
                        )}
                    </h2>
                    {missedReports.length === 0 ? (
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', padding: '1rem 0' }}>✅ No missed pickup reports for your ward.</p>
                    ) : (
                        <div className="schedule-table-wrapper">
                            <table className="schedule-table">
                                <thead>
                                    <tr>
                                        <th>Ward</th>
                                        <th>Reported At (IST)</th>
                                        <th>Route Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {missedReports.map(r => (
                                        <tr key={r.id}>
                                            <td>{r.ward}</td>
                                            <td>{new Date(r.reportedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</td>
                                            <td>
                                                <span style={{ padding: '2px 8px', borderRadius: '0.4rem', fontSize: '0.8rem', fontWeight: '600', background: r.routeStatus === 'NO_ACTIVE_SESSION' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)', color: r.routeStatus === 'NO_ACTIVE_SESSION' ? '#ef4444' : '#10b981' }}>
                                                    {r.routeStatus}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
