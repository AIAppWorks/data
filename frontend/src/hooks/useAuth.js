/**
 * 游客/登录状态管理
 * - isLoggedIn: 是否有正式登录 token
 * - isGuest: 是否为游客模式
 * - requireAuth(): 游客时弹出登录模态框，返回 Promise<boolean>
 */
import { useState, useEffect, useCallback } from 'react';
import { env } from '../config/env';

const TOKEN_KEY = 'token';
const GUEST_FLAG_KEY = 'is_guest';

const BASE = (env.apiBaseUrl || 'http://localhost:8090').replace(/\/$/, '');

let loginModalResolver = null;

/** 打开登录模态框，返回 Promise，登录成功后 resolve true，关闭 resolve false */
export function openLoginModal() {
  if (loginModalResolver) return loginModalResolver.promise;
  loginModalResolver = { promise: null, resolve: null };
  loginModalResolver.promise = new Promise((resolve) => {
    loginModalResolver.resolve = resolve;
  });
  // 触发 React 事件通知 LoginModal 组件打开
  window.dispatchEvent(new CustomEvent('open-login-modal'));
  return loginModalResolver.promise;
}

/** 关闭登录模态框并返回结果 */
export function closeLoginModal(loggedIn = false) {
  if (loginModalResolver?.resolve) {
    loginModalResolver.resolve(loggedIn);
    loginModalResolver = null;
  }
  window.dispatchEvent(new CustomEvent('close-login-modal'));
}

export function useLoginModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    const handleClose = () => setOpen(false);
    window.addEventListener('open-login-modal', handleOpen);
    window.addEventListener('close-login-modal', handleClose);
    return () => {
      window.removeEventListener('open-login-modal', handleOpen);
      window.removeEventListener('close-login-modal', handleClose);
    };
  }, []);

  return { open, setOpen };
}

function getToken() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
  } catch (_) {
    return null;
  }
}

export function isGuestToken() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(GUEST_FLAG_KEY) === '1' : false;
  } catch (_) {
    return false;
  }
}

/** 获取游客 token（无 token 时自动请求） */
export async function getGuestToken() {
  try {
    const url = `${BASE}/api/auth/guest`;
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    const data = await res.json();
    if (data?.token) {
      window.localStorage.setItem(TOKEN_KEY, data.token);
      window.localStorage.setItem(GUEST_FLAG_KEY, '1');
      return data.token;
    }
  } catch (e) {
    console.warn('Failed to get guest token:', e);
  }
  return null;
}

/** 标记为正式登录（清除游客标记） */
export function markAsLoggedIn() {
  try {
    window.localStorage.removeItem(GUEST_FLAG_KEY);
  } catch (_) {}
}

export function useAuth() {
  const [token, setToken] = useState(getToken);
  const [guest, setGuest] = useState(isGuestToken);

  // 监听 storage 变化（同标签页内不会触发，但 OAuth 回调后页面会 reload）
  useEffect(() => {
    const handler = () => {
      const t = getToken();
      setToken(t);
      setGuest(isGuestToken());
    };
    window.addEventListener('storage', handler);
    // 也监听自定义事件（如登录成功后手动触发）
    window.addEventListener('auth-change', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('auth-change', handler);
    };
  }, []);

  const isLoggedIn = !!token && !guest;
  const isGuest = !!token && guest;

  const requireAuth = useCallback(async () => {
    if (token && !guest) return true;
    const loggedIn = await openLoginModal();
    if (loggedIn) {
      setToken(getToken());
      setGuest(isGuestToken());
    }
    return loggedIn;
  }, [token, guest]);

  return { isLoggedIn, isGuest, requireAuth, token };
}
