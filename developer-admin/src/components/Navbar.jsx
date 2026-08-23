import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { logOut } from '../services/firebaseAuth';
import ThemeToggle from './ThemeToggle';
import { Sliders, ShieldCheck, LogOut, User, Globe } from 'lucide-react';

const Navbar = ({ user }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logOut();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  };

  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon" style={{ background: 'linear-gradient(135deg, var(--secondary) 0%, var(--primary) 100%)' }}>
          <ShieldCheck size={24} className="glow-icon" style={{ color: '#fff' }} />
        </div>
        <div className="logo-text">
          <h2>NTD Admin</h2>
          <span>Central Console</span>
        </div>
        <ThemeToggle style={{ marginLeft: 'auto' }} />
      </div>

      <div className="sidebar-menu">
        <NavLink
          to="/"
          className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
        >
          <Sliders size={20} />
          <span>Developer Admin</span>
        </NavLink>

        <NavLink
          to="/domain"
          className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
        >
          <Globe size={20} />
          <span>Domain Admin</span>
        </NavLink>
      </div>

      {user && (
        <div className="sidebar-user">
          <div className="user-info">
            <div className="user-avatar" style={{ background: 'var(--secondary-glow)' }}>
              <User size={18} style={{ color: 'var(--secondary)' }} />
            </div>
            <div className="user-details">
              <p className="user-name">{user.displayName || 'Administrator'}</p>
              <p className="user-email">{user.email}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="btn-logout" title="Sign Out">
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
