import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScreenTranslations } from '../translations/screens';

// Language Context
const LanguageContext = createContext();

// Language Provider
export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    const loadLanguage = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem('selectedLanguage');
        if (savedLanguage) {
          setLanguage(savedLanguage);
        }
      } catch (error) {
        console.error('Error loading language:', error);
      }
    };

    loadLanguage();
  }, []);

  const changeLanguage = useCallback(async (newLanguage) => {
    try {
      await AsyncStorage.setItem('selectedLanguage', newLanguage);
      setLanguage(newLanguage);
    } catch (error) {
      console.error('Error saving language:', error);
    }
  }, []);

  // Translation function resolved from the static translations map.
  // Memoized so consumers don't receive a new function on every render.
  const t = useCallback((screenName, key, params = {}) => {
    const screenTranslations = ScreenTranslations[screenName];
    let text = screenTranslations?.[language]?.[key] || screenTranslations?.en?.[key] || key;

    if (params && Object.keys(params).length > 0) {
      text = formatMixedContent(text, params, language);
    }

    return text;
  }, [language]);

  const value = useMemo(
    () => ({ language, changeLanguage, t }),
    [language, changeLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

// Hook to use language context
export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

// Hook-safe translation function that uses context t
export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return { t: context.t, language: context.language };
};

// Pure function for backward compatibility (use sparingly)
export const translate = (screenName, key, languageOverride = null) => {
  // This should only be used outside React components
  console.warn('Using translate() outside React component. Consider using useTranslation() instead.');

  const currentLanguage = languageOverride || 'en';
  const screenTranslations = ScreenTranslations[screenName];
  return screenTranslations?.[currentLanguage]?.[key] || screenTranslations?.en?.[key] || key;
};

// Helper function that accepts a language parameter for RTL-aware interpolation
export const formatMixedContent = (template, data, currentLanguage) => {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return data[key] ?? match;
  });
};

// Helper function for dropdown options
export const getDropdownOptions = (optionsKey, currentLanguage = 'en') => {
  const dropdownOptions = ScreenTranslations.DropdownOptions;

  return dropdownOptions?.[currentLanguage]?.[optionsKey] || dropdownOptions?.en?.[optionsKey] || optionsKey;
};
