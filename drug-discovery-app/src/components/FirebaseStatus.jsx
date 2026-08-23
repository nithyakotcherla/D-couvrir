import React from 'react';
import { isLiveFirebase } from '../services/firebaseAuth';
import { Database, ShieldAlert, Cpu } from 'lucide-react';

const FirebaseStatus = () => {
  return (
    <div className="firebase-status-banner" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 16px',
      margin: '0 0 24px 0',
      borderRadius: '8px',
      fontSize: '0.85rem',
      background: isLiveFirebase 
        ? 'rgba(16, 185, 129, 0.08)' 
        : 'rgba(6, 182, 212, 0.08)',
      border: isLiveFirebase 
        ? '0px solid rgba(16, 185, 129, 0.2)' 
        : '0px solid rgba(6, 182, 212, 0.2)',
      color: isLiveFirebase ? '#34d399' : '#22d3ee',
      opacity: 0
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {isLiveFirebase ? (
          <>
            <Database size={16} />
            <span><strong>Firebase Live:</strong> Connected to real Firebase Auth.</span>
          </>
        ) : (
          <>
            <Cpu size={16} />
            <span><strong>Auth Sandbox:</strong> Running in simulated authentication mode.</span>
          </>
        )}
      </div>
      {!isLiveFirebase && (
        <span style={{ fontSize: '0.75rem', opacity: 0.8, fontStyle: 'italic' }}>
          * Configure VITE_FIREBASE_API_KEY in .env.local to go live
        </span>
      )}
    </div>
  );
};

export default FirebaseStatus;
