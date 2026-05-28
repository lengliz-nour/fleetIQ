import React, { createContext, useContext, useState, useCallback } from 'react';

const LanguageContext = createContext({
  locale: 'fr',
  setLocale: () => {},
  t: (s) => s,
});

export function LanguageProvider({ children, defaultLocale = 'fr' }) {
  const [locale, setLocale] = useState(defaultLocale);

  const t = useCallback((str) => {
    // Minimal passthrough translator placeholder.
    // Real app can load locale files and perform translations here.
    return String(str || '');
  }, []);

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export default LanguageContext;
