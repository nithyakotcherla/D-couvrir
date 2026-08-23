import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signIn, signUp } from '../services/firebaseAuth';
import { Mail, Lock, User, Activity, AlertCircle, ArrowRight, Sparkles } from 'lucide-react';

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
      // Sign in or sign up with a demo account
      const demoEmail = 'researcher@dsa2.edu';
      const demoPassword = 'password123';
      const demoName = 'Dr. Kishore Ganesan (DSA 2)';
      
      let user;
      try {
        user = await signIn(demoEmail, demoPassword);
      } catch (e) {
        // If account doesn't exist locally, sign it up
        user = await signUp(demoEmail, demoPassword, demoName);
      }
      onAuthSuccess(user);
      navigate('/');
    } catch (err) {
      setError('Failed to initiate demo credentials.');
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
              <circle cx="50" cy="50" r="40" stroke="rgba(0, 242, 254, 0.08)" strokeWidth="1" strokeDasharray="5 5" />
              <circle cx="50" cy="50" r="30" stroke="rgba(127, 0, 255, 0.08)" strokeWidth="1" strokeDasharray="3 3" />
              
              {/* Floating Node Nodes */}
              <circle cx="50" cy="10" r="3" fill="#00f2fe" filter="drop-shadow(0 0 4px #00f2fe)" />
              <circle cx="90" cy="50" r="3" fill="#7f00ff" filter="drop-shadow(0 0 4px #7f00ff)" />
              <circle cx="50" cy="90" r="3" fill="#4facfe" filter="drop-shadow(0 0 4px #4facfe)" />
              <circle cx="10" cy="50" r="3" fill="#00e676" filter="drop-shadow(0 0 4px #00e676)" />
              
              {/* Inner bonding paths */}
              <path d="M50 10 L50 90" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <path d="M10 50 L90 50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <path d="M22 22 L78 78" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <path d="M22 78 L78 22" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
            </svg>
          </div>
          
          <div className="login-logo-brand animate-float">
            <div className="brand-badge">
              <Activity size={24} className="glow-icon" />
              <span>DSA 2 PIPELINE</span>
            </div>
            <h1>NTD Target Discovery</h1>
            <p>Confidence-Aware deep learning pipeline scoring binding pockets using AlphaFold structures and GNN pocket confidence scoring.</p>
          </div>
        </div>
      </div>

      {/* Login Form Panel */}
      <div className="login-form-panel">
        <div className="login-form-card glass-panel">
          <div className="form-card-header">
            <h2>{isSignUp ? 'Create Account' : 'Welcome Back'}</h2>
            <p>{isSignUp ? 'Register to start running docking pipelines' : 'Enter credentials to access your research space'}</p>
          </div>

          <div className="auth-tab-buttons">
            <button 
              type="button"
              className={`auth-tab ${!isSignUp ? 'active' : ''}`}
              onClick={() => { setIsSignUp(false); setError(''); }}
            >
              Sign In
            </button>
            <button 
              type="button"
              className={`auth-tab ${isSignUp ? 'active' : ''}`}
              onClick={() => { setIsSignUp(true); setError(''); }}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="auth-error-box">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            {isSignUp && (
              <div className="form-group">
                <label className="form-label" htmlFor="name">Full Name</label>
                <div className="input-with-icon">
                  <User className="input-icon" size={18} />
                  <input
                    id="name"
                    type="text"
                    className="form-input"
                    placeholder="Dr. Yogesh Sankaranarayanan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="email">Work Email</label>
              <div className="input-with-icon">
                <Mail className="input-icon" size={18} />
                <input
                  id="email"
                  type="email"
                  className="form-input"
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <div className="input-with-icon">
                <Lock className="input-icon" size={18} />
                <input
                  id="password"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? (
                <div className="spinner-small"></div>
              ) : (
                <>
                  <span>{isSignUp ? 'Create Workspace' : 'Sign In to Workspace'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="form-divider">
            <span>OR</span>
          </div>

          <button 
            type="button" 
            onClick={handleDemoMode} 
            className="btn btn-secondary btn-block demo-btn" 
            disabled={loading}
          >
            <Sparkles size={16} className="text-teal" />
            <span>Access with Demo Account</span>
          </button>

          <div className="auth-footer-notice">
            <p>NTD Target Discovery respects research confidentiality. Accounts are authenticated securely.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
