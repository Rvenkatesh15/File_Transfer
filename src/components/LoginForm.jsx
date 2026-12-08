import React, { useState } from 'react';

/**
 * Login screen for registered Supabase users only.
 */
export default function LoginForm({ onSignIn, authError = '', isSubmitting = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    onSignIn(email, password);
  };

  return (
    <div className="app-shell">
      <main className="dashboard-container dashboard-container--auth">
        <section className="upload-card auth-card" aria-labelledby="login-heading">
          <header className="card-header">
            <div className="card-header__badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <h1 id="login-heading" className="card-header__title">
                File Manager
              </h1>
              <p className="card-header__subtitle">
                Sign in with your registered credentials to continue.
              </p>
            </div>
          </header>

          {authError && (
            <div className="cloud-error" role="alert">
              {authError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="login-email" className="form-label">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password" className="form-label">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                disabled={isSubmitting}
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary auth-submit"
              disabled={isSubmitting || !email.trim() || !password}
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="auth-footnote">
            Access is restricted to registered accounts created by the administrator.
          </p>
        </section>
      </main>
    </div>
  );
}
