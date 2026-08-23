import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { logOut } from '../services/firebaseAuth';
import { getAppSettings } from '../services/firebaseDb';
import ThemeToggle from './ThemeToggle';
import {
  LayoutDashboard, Microscope, FileText, LogOut, User, Activity,
  FlaskConical, BookOpen
} from 'lucide-react';

const ICON_MAP = {
  LayoutDashboard, Microscope, FlaskConical, BookOpen, User, FileText
};

const DEFAULT_NAV = [
  { path: '/', label: 'Dashboard', icon: 'LayoutDashboard' },
  { path: '/platform', label: 'Disease Platform', icon: 'Microscope' },
  { path: '/biologics', label: 'Biologics Registry', icon: 'BookOpen' },
  { path: '/profile', label: 'Profile', icon: 'User' }
];

const Navbar = ({ user }) => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState({ appName: 'NTD-Target', appTagline: 'AI Discovery Portal', navItems: DEFAULT_NAV });

  useEffect(() => {
    getAppSettings().then(setSettings).catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await logOut();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  };

  const navItems = settings.navItems?.length ? settings.navItems : DEFAULT_NAV;

  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">
          <Activity size={24} className="glow-icon" />
        </div>
        <div className="logo-text">
          <h2>{settings.appName || 'NTD-Target'}</h2>
          <span>{settings.appTagline || 'AI Discovery Portal'}</span>
        </div>
        <ThemeToggle style={{ marginLeft: 'auto' }} />
      </div>

      <div className="sidebar-menu">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon] || LayoutDashboard;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {user && (
        <div className="sidebar-user">
          <div className="user-info">
            <div className="user-avatar">
              <User size={18} />
            </div>
            <div className="user-details">
              <p className="user-name">{user.displayName || 'Researcher'}</p>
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
