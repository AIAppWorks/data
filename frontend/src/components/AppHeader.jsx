import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher';
import StepIndicator from './StepIndicator/StepIndicator';
import { getCurrentUserInfo, isGuest } from '../utils/api';
import { openLoginModal } from '../hooks/useAuth';

/**
 * 全局顶部导航：Logo + 应用名 + 数据准备/洞察/可视化/营销 + 用户/登录
 * 已登录时悬停头像显示下拉：配置、Token 消耗、语言切换、退出
 */
export default function AppHeader() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    getCurrentUserInfo().then(setCurrentUser);
  }, []);

  useEffect(() => {
    const close = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const handleLogout = () => {
    setDropdownOpen(false);
    window.localStorage.removeItem('token');
    window.localStorage.removeItem('is_guest');
    // 重新获取游客 token
    import('../hooks/useAuth').then(({ getGuestToken }) => {
      getGuestToken().finally(() => {
        window.dispatchEvent(new CustomEvent('auth-change'));
      });
    });
  };

  return (
    <header className="bg-white border-b border-gray-100 shadow-sm shrink-0 h-12 z-50">
      <div className="w-full h-full px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link to="/" className="flex items-center shrink-0">
            <img src="/DataDeepInsight_icon.png" alt="Logo" className="h-7 w-auto mr-3" />
            <span className="text-base font-bold tracking-tight text-slate-800">
              {t('header.appName')}<span className="text-[#0891b2]">{t('header.appNameHighlight')}</span>
            </span>
          </Link>
          <StepIndicator />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {!currentUser && <LanguageSwitcher />}
          {currentUser ? (
            <div
              ref={dropdownRef}
              className="relative"
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg hover:bg-slate-50 p-1.5 -m-1.5 transition-colors border border-transparent hover:border-slate-200"
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
              >
                {currentUser.avatar && (
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name || currentUser.login || 'user avatar'}
                    className="w-7 h-7 rounded-full border border-slate-200"
                  />
                )}
                <div className="flex flex-col items-end leading-tight">
                  <span className="text-sm text-slate-700 max-w-[140px] truncate">
                    {currentUser.name || currentUser.login || '已登录'}
                  </span>
                </div>
                <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {dropdownOpen && (
                <div
                  className="absolute right-0 top-full mt-1 py-1 w-48 bg-white rounded-lg border border-slate-200 shadow-lg z-[100]"
                  onMouseEnter={() => setDropdownOpen(true)}
                  onMouseLeave={() => setDropdownOpen(false)}
                >
                  <Link
                    to="/profile/config"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    配置
                  </Link>
                  <Link
                    to="/profile/usage"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    Token 消耗
                  </Link>
                  <div className="px-4 py-2.5 border-t border-slate-100">
                    <span className="text-xs text-slate-500 block mb-1.5">语言切换</span>
                    <LanguageSwitcher />
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 border-t border-slate-100"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    退出
                  </button>
                </div>
              )}
            </div>
          ) : isGuest() ? (
            <button
              type="button"
              onClick={() => openLoginModal()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span className="text-xs text-slate-400">游客</span>
              <span className="text-slate-700">登录</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              登录
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
