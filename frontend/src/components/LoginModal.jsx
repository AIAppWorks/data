/**
 * 登录模态框：半透明遮罩 + AuthCard
 */
import React from 'react';
import { useLoginModal } from '../hooks/useAuth';
import AuthCard from '../components/AuthCard';

export default function LoginModal() {
  const { open, setOpen } = useLoginModal();

  const handleClose = () => setOpen(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute -top-2 -right-2 w-8 h-8 flex items-center justify-center rounded-full bg-white shadow-md text-slate-500 hover:text-slate-700 z-10"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <AuthCard
          mode="modal"
          showGitHub={true}
          onSuccess={() => setOpen(false)}
        />
      </div>
    </div>
  );
}
