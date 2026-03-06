import { useLanguage } from '../i18n/LanguageContext';

const LanguageSwitcher = () => {
    const { language, changeLanguage, t } = useLanguage();

    return (
        <div className="language-switcher">
            <span className="lang-label">🌐</span>
            <button
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => changeLanguage('en')}
            >
                {t('english')}
            </button>
            <button
                className={`lang-btn ${language === 'hi' ? 'active' : ''}`}
                onClick={() => changeLanguage('hi')}
            >
                {t('hindi')}
            </button>
            <button
                className={`lang-btn ${language === 'te' ? 'active' : ''}`}
                onClick={() => changeLanguage('te')}
            >
                {t('telugu')}
            </button>
        </div>
    );
};

export default LanguageSwitcher;
