import React, { useEffect } from 'react';
import AuthCard from '../components/AuthCard';

export default function LoginPage() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token) {
      localStorage.setItem("token", token);
      localStorage.removeItem("is_guest");
      window.dispatchEvent(new CustomEvent('auth-change'));
      window.dispatchEvent(new CustomEvent('close-login-modal'));
      window.location.href = "/";
    }
  }, []);

  return <AuthCard onSuccess={() => { window.location.href = '/'; }} mode="page" />;
}
