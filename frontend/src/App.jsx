import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import UploadPage from './components/UploadPage/UploadPage';
import LoginPage from './pages/LoginPage';
import ConfigPage from './pages/ConfigPage';
import TokenUsagePage from './pages/TokenUsagePage';
import LoginModal from './components/LoginModal';
import { AuthProvider, AuthService } from 'react-oauth2-pkce';
import { getGuestToken } from './hooks/useAuth';

const authService = new AuthService({
  clientId: 'Ov23liOpcL3X2kX4EjTY',
  authorizationEndpoint: 'https://github.com/login/oauth/authorize',
  tokenEndpoint: 'https://github.com/login/oauth/access_token',
  redirectUri: window.location.origin,
  scopes: ['read:user', 'user:email'],
  extraAuthorizationParams: {
    allow_signup: 'true',
  },
});

function GuestInit() {
  // 首次加载：无 token 时自动获取游客 token
  import('./hooks/useAuth').then(({ markAsLoggedIn }) => {
    const existing = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
    if (!existing) {
      getGuestToken().finally(() => {
        // 标记页面已初始化，避免重复请求
        try { window.sessionStorage.setItem('guest_init', '1'); } catch (_) {}
      });
    }
  });
  return null;
}

export default function App() {
  return (
    <AuthProvider authService={authService}>
      <GuestInit />
      <LoginModal />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Layout />}>
          <Route index element={<UploadPage />} />
          <Route path="profile/config" element={<ConfigPage />} />
          <Route path="profile/usage" element={<TokenUsagePage />} />
          <Route path="profile" element={<Navigate to="/profile/config" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
