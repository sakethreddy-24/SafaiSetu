import { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import './WasteSegregationBanner.css';

function WasteSegregationBanner() {
    const { t } = useLanguage();
    const [hasViewed, setHasViewed] = useState(false);
    const [isExpanded, setIsExpanded] = useState(true);

    useEffect(() => {
        const viewed = localStorage.getItem('safaisetu_waste_banner_viewed');
        if (viewed) {
            setHasViewed(true);
            setIsExpanded(false);
        }
    }, []);

    const handleAcknowledge = () => {
        localStorage.setItem('safaisetu_waste_banner_viewed', 'true');
        setHasViewed(true);
        setIsExpanded(false);
    };

    return (
        <div className={`waste-banner ${isExpanded ? 'expanded' : 'collapsed'}`}>
            <div className="waste-banner-header" onClick={() => setIsExpanded(!isExpanded)}>
                <span className="banner-icon">♻️</span>
                <span className="banner-title">{t('wasteSegregation') || 'Waste Segregation Guide'}</span>
                <span className={`expand-icon ${isExpanded ? 'open' : ''}`}>▼</span>
            </div>

            {isExpanded && (
                <div className="waste-banner-content">
                    <div className="waste-types-grid">
                        <div className="waste-type-item dry">
                            <div className="waste-bin green-bin">
                                <span className="bin-icon">🟢</span>
                            </div>
                            <h4>{t('dryWaste') || 'Dry Waste'}</h4>
                            <p>{t('dryWasteDesc') || 'Paper, plastic, metal, glass'}</p>
                            <span className="bin-color">Green Bin</span>
                        </div>

                        <div className="waste-type-item wet">
                            <div className="waste-bin blue-bin">
                                <span className="bin-icon">🔵</span>
                            </div>
                            <h4>{t('wetWaste') || 'Wet Waste'}</h4>
                            <p>{t('wetWasteDesc') || 'Food scraps, vegetable peels'}</p>
                            <span className="bin-color">Blue Bin</span>
                        </div>
                    </div>

                    <div className="waste-caution">
                        <span className="caution-icon">⚠️</span>
                        <p>{t('wasteCaution') || 'Please segregate waste before collection. Do not mix dry and wet waste.'}</p>
                    </div>

                    {!hasViewed && (
                        <button className="acknowledge-btn" onClick={handleAcknowledge}>
                            {t('understood') || 'I Understand'} ✓
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default WasteSegregationBanner;
