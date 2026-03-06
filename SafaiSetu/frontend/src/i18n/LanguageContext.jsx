import { createContext, useContext, useState, useEffect } from 'react';
import { en } from './en';
import { hi } from './hi';
import { te } from './te';

const translations = { en, hi, te };

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
    const [language, setLanguage] = useState(() => {
        // Load saved preference from localStorage
        return localStorage.getItem('appLanguage') || 'en';
    });

    const t = (key, replacements = {}) => {
        let text = translations[language][key] || translations.en[key] || key;

        // Handle placeholder replacements like {wasteType}
        Object.entries(replacements).forEach(([k, v]) => {
            text = text.replace(`{${k}}`, v);
        });

        return text;
    };

    const changeLanguage = (newLang) => {
        setLanguage(newLang);
        localStorage.setItem('appLanguage', newLang);
    };

    useEffect(() => {
        // Update document lang attribute
        document.documentElement.lang = language;
    }, [language]);

    return (
        <LanguageContext.Provider value={{ language, t, changeLanguage }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};

export default LanguageContext;
