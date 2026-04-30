/**
 * AuthCard: shared login / registration / forgot password UI
 * Used by LoginPage (page mode) and LoginModal (modal mode)
 */
import React, { useState } from 'react';
import {
  emailRegister,
  emailLogin,
  passwordResetRequest,
  passwordResetVerify,
  passwordResetConfirm,
} from '../utils/api';

function GitHubIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

export default function AuthCard({ onSuccess, mode = 'page', showGitHub = true }) {
  const [activeTab, setActiveTab] = useState('signin'); // 'signin' | 'register'
  const [forgotPassword, setForgotPassword] = useState(false);

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  // Register state
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot Password state
  const [fpEmail, setFpEmail] = useState('');
  const [fpCode, setFpCode] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [fpStep, setFpStep] = useState(1); // 1: email, 2: code, 3: new password
  const [fpResetToken, setFpResetToken] = useState('');

  // Shared
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isModal = mode === 'modal';

  function handleSuccess(token) {
    localStorage.setItem('token', token);
    localStorage.removeItem('is_guest');
    window.dispatchEvent(new CustomEvent('auth-change'));
    window.dispatchEvent(new CustomEvent('close-login-modal'));
    if (onSuccess) onSuccess();
  }

  function showError(msg) {
    setError(msg);
    setSuccessMsg('');
  }

  function showSuccess(msg) {
    setSuccessMsg(msg);
    setError('');
  }

  // ---- Sign In ----
  async function handleSignIn(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await emailLogin(signInEmail, signInPassword);
      handleSuccess(data.token);
    } catch (err) {
      showError(err.message || '登录失败');
    } finally {
      setLoading(false);
    }
  }

  // ---- Register ----
  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await emailRegister(regEmail, regPassword);
      handleSuccess(data.token);
    } catch (err) {
      showError(err.message || '注册失败');
    } finally {
      setLoading(false);
    }
  }

  // ---- Forgot Password ----
  async function handleFpSendCode(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await passwordResetRequest(fpEmail);
      setFpStep(2);
      showSuccess('验证码已发送到邮箱');
    } catch (err) {
      showError(err.message || '发送失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleFpVerify(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await passwordResetVerify(fpEmail, fpCode);
      setFpResetToken(data.reset_token);
      setFpStep(3);
    } catch (err) {
      showError(err.message || '验证码错误');
    } finally {
      setLoading(false);
    }
  }

  async function handleFpReset(e) {
    e.preventDefault();
    if (fpNewPassword !== fpConfirmPassword) {
      showError('两次输入的密码不一致');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await passwordResetConfirm(fpEmail, fpResetToken, fpNewPassword);
      setFpStep(1);
      setForgotPassword(false);
      setFpEmail('');
      setFpCode('');
      setFpNewPassword('');
      setFpConfirmPassword('');
      showSuccess('密码重置成功，请登录');
    } catch (err) {
      showError(err.message || '重置失败');
    } finally {
      setLoading(false);
    }
  }

  const outerClass = isModal ? '' : 'min-h-screen flex items-center justify-center p-4 bg-slate-50';

  if (forgotPassword) {
    return (
      <div className={outerClass}>
        <div className="w-full max-w-[600px] mx-auto">
          <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.08),0_8px_8px_-4px_rgba(0,0,0,0.03)] p-8 sm:p-10">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">找回密码</h1>
              <p className="mt-1.5 text-sm text-neutral-500">通过邮箱验证码重置密码</p>
            </div>

            {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}
            {successMsg && <div className="mb-4 p-3 rounded-lg bg-green-50 text-green-600 text-sm">{successMsg}</div>}

            {fpStep === 1 && (
              <form onSubmit={handleFpSendCode} className="space-y-4">
                <div>
                  <input
                    type="email"
                    value={fpEmail}
                    onChange={(e) => setFpEmail(e.target.value)}
                    placeholder="请输入注册邮箱"
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150 disabled:opacity-50"
                >
                  {loading ? '发送中...' : '发送验证码'}
                </button>
                <button
                  type="button"
                  onClick={() => { setForgotPassword(false); setFpStep(1); setError(''); setSuccessMsg(''); }}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700"
                >
                  返回登录
                </button>
              </form>
            )}

            {fpStep === 2 && (
              <form onSubmit={handleFpVerify} className="space-y-4">
                <div>
                  <input
                    type="text"
                    value={fpCode}
                    onChange={(e) => setFpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="请输入 6 位验证码"
                    maxLength={6}
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors text-center tracking-widest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150 disabled:opacity-50"
                >
                  {loading ? '验证中...' : '验证验证码'}
                </button>
                <button
                  type="button"
                  onClick={() => { setFpStep(1); setError(''); }}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700"
                >
                  返回
                </button>
              </form>
            )}

            {fpStep === 3 && (
              <form onSubmit={handleFpReset} className="space-y-4">
                <div>
                  <input
                    type="password"
                    value={fpNewPassword}
                    onChange={(e) => setFpNewPassword(e.target.value)}
                    placeholder="新密码（至少 8 位）"
                    minLength={8}
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                  />
                </div>
                <div>
                  <input
                    type="password"
                    value={fpConfirmPassword}
                    onChange={(e) => setFpConfirmPassword(e.target.value)}
                    placeholder="确认新密码"
                    minLength={8}
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150 disabled:opacity-50"
                >
                  {loading ? '重置中...' : '重置密码'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={outerClass}>
      <div className="w-full max-w-[600px] mx-auto">
        <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.08),0_8px_8px_-4px_rgba(0,0,0,0.03)] p-8 sm:p-10">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
              DataDeepInsight
            </h1>
            <p className="mt-1.5 text-sm text-neutral-500">
              AI Native Data Analysis
            </p>
          </div>

          {/* Tabs */}
          <div className="flex mb-6 border-b border-neutral-200">
            <button
              className={`flex-1 pb-3 text-sm font-medium transition-colors ${
                activeTab === 'signin'
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
              onClick={() => { setActiveTab('signin'); setError(''); setSuccessMsg(''); setForgotPassword(false); }}
            >
              登录
            </button>
            <button
              className={`flex-1 pb-3 text-sm font-medium transition-colors ${
                activeTab === 'register'
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
              onClick={() => { setActiveTab('register'); setError(''); setSuccessMsg(''); }}
            >
              注册
            </button>
          </div>

          {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}
          {successMsg && <div className="mb-4 p-3 rounded-lg bg-green-50 text-green-600 text-sm">{successMsg}</div>}

          {activeTab === 'signin' && (
            <div className="space-y-3">
              {showGitHub && (
                <button
                  type="button"
                  onClick={() => { window.location.href = '/api/auth/github'; }}
                  className="w-full flex items-center justify-center gap-3 h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150"
                >
                  <GitHubIcon className="w-5 h-5" />
                  Continue with GitHub
                </button>
              )}

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-neutral-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-neutral-400">or</span>
                </div>
              </div>

              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <input
                    type="email"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="Email"
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                  />
                </div>
                <div>
                  <input
                    type="password"
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Password"
                    required
                    className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150 disabled:opacity-50"
                >
                  {loading ? '登录中...' : 'Sign in'}
                </button>
                <button
                  type="button"
                  onClick={() => { setForgotPassword(true); setFpStep(1); setError(''); setSuccessMsg(''); }}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700 text-center"
                >
                  Forgot Password?
                </button>
              </form>
            </div>
          )}

          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Email"
                  required
                  className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                />
              </div>
              <div>
                <input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Password（至少 8 位）"
                  minLength={8}
                  required
                  className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-white text-neutral-900 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-all duration-150 disabled:opacity-50"
              >
                {loading ? '注册中...' : '注册'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
