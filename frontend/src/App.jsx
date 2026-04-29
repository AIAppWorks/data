import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import UploadPage from './components/UploadPage/UploadPage';
import LoginPage from './pages/LoginPage';
import ConfigPage from './pages/ConfigPage';
import TokenUsagePage from './pages/TokenUsagePage';
import { AuthProvider, AuthService } from 'react-oauth2-pkce';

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

export default function App() {
  return (
    <AuthProvider authService={authService}>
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
