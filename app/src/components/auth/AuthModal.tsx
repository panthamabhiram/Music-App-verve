import React, { useState } from 'react';
import { Lock, Phone, Sparkles, User, X } from 'lucide-react';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { useAuthStore } from '../../store/useAuthStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { useUIStore } from '../../store/useUIStore';

interface AuthModalProps {
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'password' | 'otp'>('password');
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const devOtpHint = useAuthStore((s) => s.devOtpHint);
  const loginWithUsername = useAuthStore((s) => s.loginWithUsername);
  const registerWithUsername = useAuthStore((s) => s.registerWithUsername);
  const sendMobileOtp = useAuthStore((s) => s.sendMobileOtp);
  const verifyMobileOtp = useAuthStore((s) => s.verifyMobileOtp);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const clearError = useAuthStore((s) => s.clearError);

  const hydrateFromBackend = useLibraryStore((s) => s.hydrateFromBackend);
  const showToast = useUIStore((s) => s.showToast);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = isRegister
      ? await registerWithUsername(username, password, displayName)
      : await loginWithUsername(username, password);
    if (ok) {
      await hydrateFromBackend();
      showToast(isRegister ? 'Welcome to Verve!' : 'Signed in to Verve');
      onClose();
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await sendMobileOtp(phone);
    if (ok) {
      setOtpSent(true);
      showToast('OTP generated for your mobile number');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyMobileOtp(phone, otpCode);
    if (ok) {
      await hydrateFromBackend();
      showToast('Mobile verified — signed in to Verve');
      onClose();
    }
  };

  return (
    <div
      className="modal-card"
      style={{
        maxWidth: 440,
        background: 'linear-gradient(180deg, #1b1f23 0%, #141416 100%)',
        border: '1px solid rgba(255,255,255,0.1)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/verve-icon.svg" alt="Verve" style={{ width: 30, height: 30 }} />
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Sign in to Verve</h2>
            <div style={{ fontSize: 12, color: 'var(--text-subdued)' }}>
              {isSupabaseConfigured ? 'Supabase Auth Active' : 'FastAPI JWT + Mobile OTP Ready'}
            </div>
          </div>
        </div>
        <button className="encore-icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </div>

      {/* Auth Method Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        <button
          type="button"
          className={`chip ${tab === 'password' ? 'selected' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => {
            setTab('password');
            clearError();
          }}
        >
          <User size={14} /> Username / Password
        </button>
        <button
          type="button"
          className={`chip ${tab === 'otp' ? 'selected' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => {
            setTab('otp');
            clearError();
          }}
        >
          <Phone size={14} /> Mobile OTP
        </button>
      </div>

      {error && (
        <div
          style={{
            backgroundColor: 'rgba(237, 44, 63, 0.16)',
            border: '1px solid rgba(243, 114, 127, 0.45)',
            color: '#f3727f',
            padding: '10px 12px',
            borderRadius: 6,
            fontSize: 13,
            marginBottom: 14,
          }}
        >
          {error}
        </div>
      )}

      {tab === 'password' ? (
        <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={isSupabaseConfigured ? 'Username or Email' : 'Username (e.g. john_doe)'}
            required
            style={{
              background: '#25262b',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 6,
              padding: '11px 14px',
              color: '#fff',
              fontSize: 14,
            }}
          />
          {isRegister && (
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display name (optional)"
              style={{
                background: '#25262b',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 6,
                padding: '11px 14px',
                color: '#fff',
                fontSize: 14,
              }}
            />
          )}
          <div style={{ position: 'relative' }}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              style={{
                width: '100%',
                background: '#25262b',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 6,
                padding: '11px 14px',
                color: '#fff',
                fontSize: 14,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="encore-btn encore-btn-green"
            style={{ height: 44, fontSize: 15, marginTop: 4 }}
          >
            <Lock size={15} />
            {loading ? 'Authenticating...' : isRegister ? 'Create Verve Account' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRegister((v) => !v);
              clearError();
            }}
            style={{ fontSize: 13, color: 'var(--text-subdued)', marginTop: 4 }}
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
          </button>
        </form>
      ) : (
        <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            required
            disabled={otpSent}
            style={{
              background: '#25262b',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 6,
              padding: '11px 14px',
              color: '#fff',
              fontSize: 14,
            }}
          />

          {otpSent && (
            <>
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                required
                style={{
                  background: '#25262b',
                  border: '1px solid rgba(16,185,129,0.5)',
                  borderRadius: 6,
                  padding: '11px 14px',
                  color: '#fff',
                  fontSize: 16,
                  letterSpacing: '0.2em',
                  textAlign: 'center',
                }}
              />
              {devOtpHint && (
                <div
                  style={{
                    background: 'rgba(16, 185, 129, 0.14)',
                    border: '1px solid rgba(16, 185, 129, 0.4)',
                    borderRadius: 6,
                    padding: '8px 12px',
                    fontSize: 12,
                    color: '#34d399',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Sparkles size={14} />
                  <span>
                    Test OTP (no SMS gateway needed): <strong style={{ fontSize: 14 }}>{devOtpHint}</strong>
                  </span>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="encore-btn encore-btn-green"
            style={{ height: 44, fontSize: 15, marginTop: 4 }}
          >
            {loading ? 'Please wait...' : otpSent ? 'Verify OTP & Sign In' : 'Send 6-Digit OTP'}
          </button>

          {otpSent && (
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpCode('');
                clearError();
              }}
              style={{ fontSize: 13, color: 'var(--text-subdued)' }}
            >
              Change mobile number
            </button>
          )}
        </form>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 14px' }}>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
        <span style={{ fontSize: 12, color: 'var(--text-subdued)' }}>OR</span>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
      </div>

      <button
        type="button"
        onClick={() => void loginWithGoogle()}
        className="encore-btn encore-btn-bordered"
        style={{ width: '100%', height: 42, fontSize: 14 }}
      >
        Continue with Google (Supabase Free)
      </button>
    </div>
  );
};
