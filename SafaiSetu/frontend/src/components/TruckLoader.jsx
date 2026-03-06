import { useState, useEffect } from 'react';
import './TruckLoader.css';

function TruckLoader({ isLoading }) {
    const [showLoader, setShowLoader] = useState(false);
    const [delayedHide, setDelayedHide] = useState(false);

    useEffect(() => {
        let showTimer;
        let hideTimer;

        if (isLoading) {
            // Show loader after 1.5 seconds delay (for slow requests only)
            showTimer = setTimeout(() => {
                setShowLoader(true);
                setDelayedHide(false);
            }, 1500);
        } else {
            // If loader was shown, keep it visible briefly for smooth transition
            if (showLoader) {
                setDelayedHide(true);
                hideTimer = setTimeout(() => {
                    setShowLoader(false);
                    setDelayedHide(false);
                }, 500);
            }
        }

        return () => {
            clearTimeout(showTimer);
            clearTimeout(hideTimer);
        };
    }, [isLoading, showLoader]);

    if (!showLoader && !delayedHide) return null;

    return (
        <div className={`truck-loader-overlay ${delayedHide ? 'fade-out' : ''}`}>
            <div className="truck-loader-container">
                {/* Truck on Road Scene */}
                <div className="truck-scene">
                    {/* Garbage Truck */}
                    <div className="truck">
                        {/* Truck Body */}
                        <div className="truck-body">
                            <div className="truck-cabin">
                                <div className="cabin-window"></div>
                            </div>
                            <div className="truck-container">
                                <div className="recycle-symbol">♻</div>
                            </div>
                        </div>

                        {/* Wheels */}
                        <div className="wheel wheel-front">
                            <div className="wheel-hub"></div>
                        </div>
                        <div className="wheel wheel-back">
                            <div className="wheel-hub"></div>
                        </div>
                    </div>

                    {/* Road */}
                    <div className="road">
                        <div className="road-line"></div>
                        <div className="road-line"></div>
                        <div className="road-line"></div>
                    </div>
                </div>

                {/* Loading Text */}
                <p className="loader-text">Fetching collection details…</p>
            </div>
        </div>
    );
}

export default TruckLoader;
