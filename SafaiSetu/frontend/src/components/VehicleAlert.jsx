import { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import './VehicleAlert.css';

function VehicleAlert({ type, onDismiss, autoDismissSeconds = 30 }) {
    const { t } = useLanguage();
    const [countdown, setCountdown] = useState(autoDismissSeconds);

    useEffect(() => {
        const timer = setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    onDismiss?.();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [onDismiss, autoDismissSeconds]);

    const alertConfig = {
        approaching: {
            icon: '🚛',
            title: t('vehicleApproaching') || 'Garbage Truck Approaching!',
            message: t('vehicleApproachingMsg') || 'Garbage truck arriving in 30 seconds. Please bring your waste.',
            bgClass: 'approaching'
        },
        arrived: {
            icon: '🛞',
            title: t('vehicleArrived') || 'Garbage Truck Has Arrived!',
            message: t('vehicleArrivedMsg') || 'Garbage truck is at your location. Please dump the trash now.',
            bgClass: 'arrived'
        },
        started: {
            icon: '📢',
            title: t('collectionStarted') || 'Collection Started!',
            message: t('collectionStartedMsg') || 'Garbage collection truck has started from the office.',
            bgClass: 'started'
        }
    };

    const config = alertConfig[type] || alertConfig.approaching;

    return (
        <div className={`vehicle-alert-overlay ${config.bgClass}`}>
            <div className="vehicle-alert-container">
                <div className="alert-icon-pulse">
                    <span className="alert-icon">{config.icon}</span>
                </div>

                <h2 className="alert-title">{config.title}</h2>
                <p className="alert-message">{config.message}</p>

                <div className="alert-countdown">
                    <span>{t('autoDismiss') || 'Auto-dismiss in'}</span>
                    <span className="countdown-number">{countdown}s</span>
                </div>

                <button className="alert-dismiss-btn" onClick={onDismiss}>
                    {t('dismiss') || 'Dismiss'} ✕
                </button>
            </div>
        </div>
    );
}

export default VehicleAlert;
