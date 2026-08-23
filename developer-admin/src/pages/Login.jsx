import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signIn, signUp } from '../services/firebaseAuth';
import { Mail, Lock, User, ShieldAlert, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';

const Login = ({ onAuthSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password || (isSignUp && !name)) {
      setError('Please fill in all required fields.');
      return;
    }
    
    setError('');
    setLoading(true);

    try {
      let user;
      if (isSignUp) {
        user = await signUp(email, password, name);
      } else {
        user = await signIn(email, password);
      }
      onAuthSuccess(user);
      navigate('/');
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered.');
      } else if (err.code === 'auth/invalid-credential') {
        setError('Incorrect email or password.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else {
        setError(err.message || 'An error occurred during authentication.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoMode = async () => {
    setError('');
    setLoading(true);
    try {
      const demoEmail = 'admin@dsa2.edu';
      const demoPassword = 'adminpassword123';
      const demoName = 'Admin Developer (DSA 2)';
      
      let user;
      try {
        user = await signIn(demoEmail, demoPassword);
      } catch (e) {
        user = await signUp(demoEmail, demoPassword, demoName);
      }
      onAuthSuccess(user);
      navigate('/');
    } catch (err) {
      setError('Failed to initiate demo admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-container">
      {/* Visual Floating Graphic */}
      <div className="login-visual-panel">
        <div className="visual-wrapper">
          <div className="visual-helix-bg animate-spin-slow">
            <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="helix-svg">
              <circle cx="50" cy="50" r="40" stroke="rgba(127, 0, 255, 0.08)" strokeWidth="1" strokeDasharray="5 5" />
              <circle cx="50" cy="50" r="30" stroke="rgba(0, 242, 254, 0.08)" strokeWidth="1" strokeDasharray="3 3" />
              
              <circle cx="50" cy="10" r="4" fill="#7f00ff" filter="drop-shadow(0 0 6px #7f00ff)" />
              <circle cx="90" cy="50" r="4" fill="#00f2fe" filter="drop-shadow(0 0 6px #00f2fe)" />
              <circle cx="50" cy="90" r="4" fill="#7f00ff" filter="drop-shadow(0 0 6px #7f00ff)" />
              <circle cx="10" cy="50" r="4" fill="#00f2fe" filter="drop-shadow(0 0 6px #00f2fe)" />
              
              <path d="M50 10 L50 90" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
              <path d="M10 50 L90 50" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
            </svg>
          </div>
          
          <div className="login-logo-brand animate-float">
            <div className="brand-logo">
              <ShieldAlert size={36} className="text-purple glow-icon" />
            </div>
            <h2>NTD Admin Gateway</h2>
            <p>Developer & Domain Management Center</p>
          </div>
        </div>
      </div>

      {/* Login Credentials Panel */}
      <div className="login-form-panel">
        <div className="form-panel-wrapper">
          <div className="form-header">
            <h1>{isSignUp ? 'Create Admin Account' : 'Admin Sign In'}</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {isSignUp 
                ? 'Register credentials for the shared Firebase administrative console.' 
                : 'Access developer settings, databases, and portal schemas.'}
            </p>
          </div>

          {error && (
            <div className="error-banner">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {isSignUp && (
              <div className="form-group">
                <label className="form-label" htmlFor="admin-name">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} className="input-icon" />
                  <input
                    id="admin-name"
                    type="text"
                    className="form-input"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="admin-email">Administrative Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} className="input-icon" />
                <input
                  id="admin-email"
                  type="email"
                  className="form-input"
                  placeholder="admin@dsa2.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="admin-pass">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} className="input-icon" />
                <input
                  id="admin-pass"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '12px', marginTop: '10px' }}>
              {loading ? (
                <div className="spinner-small" style={{ borderLeftColor: 'var(--bg-darker)' }}></div>
              ) : (
                <>
                  <span>{isSignUp ? 'Create Admin Account' : 'Authenticate Credentials'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div style={{ margin: '24px 0', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }}></div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Testing Shortcut</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }}></div>
          </div>

          <button 
            type="button" 
            onClick={handleDemoMode}
            className="btn btn-secondary" 
            disabled={loading}
            style={{ width: '100%', padding: '12px', borderColor: 'var(--secondary)' }}
          >
            <Sparkles size={16} className="text-purple" />
            <span>Access with Admin Demo Account</span>
          </button>

          <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {isSignUp ? 'Already registered?' : 'Need to register?'} {' '}
            <button 
              type="button" 
              onClick={() => { setIsSignUp(!isSignUp); setError(''); }}
              style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontWeight: '600' }}
            >
              {isSignUp ? 'Sign in here' : 'Create an account'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
