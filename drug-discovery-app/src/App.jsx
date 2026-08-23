import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { subscribeToAuthChanges } from './services/firebaseAuth';
import Navbar from './components/Navbar';
import ThemeToggle from './components/ThemeToggle';
import Login from './pages/Login';
import Home from './pages/Home';
import Platform from './pages/Platform';
import Sandbox from './pages/Sandbox';
import Profile from './pages/Profile';
import Proposal from './pages/Proposal';
import ProteinDrugs from './pages/ProteinDrugs';
import './App.css'; // Emptied out, but imported for integrity

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    // Listen to Firebase/Simulated auth changes
    const unsubscribe = subscribeToAuthChanges((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: '#060814',
        color: '#00f2fe',
        fontFamily: 'sans-serif'
      }}>
        {/* Simple spinning molecular loading ring */}
        <div style={{
          width: '50px',
          height: '50px',
          border: '3px solid rgba(0, 242, 254, 0.1)',
          borderLeftColor: '#00f2fe',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          marginBottom: '16px'
        }}></div>
        <p style={{ letterSpacing: '0.05em', fontSize: '0.9rem', color: '#94a3b8' }}>INITIALIZING DATA GATEWAY...</p>
        
        {/* Simple CSS animation keyframe injector */}
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
  };

  return (
    <BrowserRouter>
      {/* Bioluminescent floating glow elements */}
      <div className="app-bg-grid"></div>
      <div className="app-bg-glows">
        <div className="app-bg-glow-1"></div>
        <div className="app-bg-glow-2"></div>
      </div>

      <div className="app-container">
        {/* Render Navbar only if user is logged in, else floating theme switcher */}
        {currentUser ? (
          <Navbar user={currentUser} />
        ) : (
          <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 1000 }}>
            <ThemeToggle />
          </div>
        )}

        <main className={currentUser ? 'main-content' : 'auth-main-content'}>
          <Routes>
            {/* Public Auth Route */}
            <Route 
              path="/login" 
              element={
                !currentUser ? (
                  <Login onAuthSuccess={handleAuthSuccess} />
                ) : (
                  <Navigate to="/" replace />
                )
              } 
            />

            {/* Protected Dashboard/Home */}
            <Route 
              path="/" 
              element={
                currentUser ? (
                  <Home user={currentUser} />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Protected Disease Platform */}
            <Route 
              path="/platform" 
              element={
                currentUser ? (
                  <Platform />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Protected Computational Sandbox */}
            <Route 
              path="/sandbox" 
              element={
                currentUser ? (
                  <Sandbox />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Protected Biologics Registry */}
            <Route 
              path="/biologics" 
              element={
                currentUser ? (
                  <ProteinDrugs />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Protected Researcher Profile */}
            <Route 
              path="/profile" 
              element={
                currentUser ? (
                  <Profile user={currentUser} />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Protected DSA 2 Project Proposal */}
            <Route 
              path="/proposal" 
              element={
                currentUser ? (
                  <Proposal />
                ) : (
                  <Navigate to="/login" replace />
                )
              } 
            />

            {/* Fallback Redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
