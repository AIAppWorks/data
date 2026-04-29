import React from 'react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const setLang = (lng) => {
    i18n.changeLanguage(lng);
    try {
      localStorage.setItem('locale', lng);
    } catch (_) {}
  };

  return (
    <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
      <button
        type="button"
        onClick={() => setLang('zh-CN')}
        className={`px-2 py-1 text-xs rounded ${i18n.language === 'zh-CN' ? 'bg-white text-slate-800 shadow-sm font-medium' : 'text-slate-500 hover:text-slate-700'}`}
      >
        中文
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 text-xs rounded ${i18n.language === 'en' ? 'bg-white text-slate-800 shadow-sm font-medium' : 'text-slate-500 hover:text-slate-700'}`}
      >
        EN
      </button>
    </div>
  );
}
