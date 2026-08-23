import React, { useState, useEffect } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { updateDisplayName } from '../services/firebaseAuth';
import { getUserProfile, saveUserProfile } from '../services/firebaseDb';
import { User, ShieldCheck, Mail, Building, Briefcase, FileText, CheckCircle2, Loader, Save, Calendar } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const Profile = ({ user }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Profile Form States
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('');
  const [institution, setInstitution] = useState('');
  const [bio, setBio] = useState('');

  // Load user profile details from Firestore (scoped by user.uid)
  useEffect(() => {
    if (!user) return;
    
    setLoading(true);
    // Initialize displayName from active Auth session
    setDisplayName(user.displayName || '');

    // Get Firestore user meta
    getUserProfile(user.uid)
      .then((profile) => {
        setRole(profile.role || 'Lead Investigator');
        setInstitution(profile.institution || 'DSA 2 Research Group');
        setBio(profile.bio || '');
      })
      .catch((err) => {
        console.error('Failed to load user profile meta', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    setSaveSuccess(false);

    try {
      // 1. Update Display Name in Firebase Authentication session
      await updateDisplayName(displayName);

      // 2. Save additional metadata (role, institution, bio) in Firestore
      await saveUserProfile(user.uid, {
        role,
        institution,
        bio
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      alert('Failed to update profile: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Get initials for profile avatar
  const getInitials = () => {
    if (displayName) {
      const parts = displayName.split(' ');
      if (parts.length > 1) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return parts[0][0].toUpperCase();
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return 'R';
  };

  if (loading || !user) {
    return (
      <div className="profile-container">
        <FirebaseStatus />
        <div className="page-header">
          <div className="page-title">
            <h1>Researcher Profile</h1>
            <p>View and manage your Neglected Tropical Diseases portal credentials.</p>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-teal" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Retrieving credentials from Database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <FirebaseStatus />

      {/* Page Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Researcher Profile</h1>
          <p>View and manage your Neglected Tropical Diseases portal credentials.</p>
        </div>
        <ThemeSelector />
      </div>

      {/* Split Profile Cards */}
      <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr', gap: '32px', alignItems: 'start' }}>
        
        {/* Left Side: Avatar & Read-only Stats Card */}
        <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          
          {/* Avatar circle */}
          <div style={{ 
            width: '96px', 
            height: '96px', 
            borderRadius: '50%', 
            background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)', 
            display: 'flex', 
            alignItems: 'center', 
            justify: 'center', 
            fontSize: '2.2rem', 
            fontWeight: 'bold', 
            color: 'var(--bg-darker)',
            marginBottom: '20px',
            boxShadow: '0 0 20px rgba(0, 242, 254, 0.3)',
            border: '2px solid rgba(255, 255, 255, 0.1)'
          }}>
            {getInitials()}
          </div>

          <h2 style={{ fontSize: '1.4rem', fontWeight: '600', marginBottom: '4px' }}>{displayName || 'Researcher'}</h2>
          <p style={{ color: 'var(--primary)', fontSize: '0.85rem', fontWeight: '500', marginBottom: '24px' }}>{role}</p>

          {/* Quick Stats list */}
          <div style={{ width: '100%', borderTop: '1px solid var(--border-color)', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '14px', textAlign: 'left', fontSize: '0.85rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)' }}>Email Address</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>{user.email}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)' }}>Affiliation</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>{institution}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)' }}>Database Sync</span>
              <span className="badge badge-teal" style={{ fontSize: '0.65rem' }}>Live Firebase</span>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '14px' }}>
              <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Account ID</span>
              <code style={{ fontSize: '0.7rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '4px 8px', borderRadius: '4px', display: 'block', wordBreak: 'break-all', fontFamily: 'var(--font-mono)' }}>
                {user.uid}
              </code>
            </div>

          </div>
        </div>

        {/* Right Side: Editable Details Form */}
        <div className="glass-panel" style={{ padding: '32px' }}>
          <h2 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <User size={18} className="text-teal" />
            <span>Profile Settings</span>
          </h2>

          <form onSubmit={handleSaveProfile}>
            <div className="grid-2">
              
              <div className="form-group">
                <label className="form-label" htmlFor="disp-name">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    id="disp-name"
                    type="text" 
                    className="form-input" 
                    style={{ paddingLeft: '44px' }}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your name"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="email-read">Email (Read-only)</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    id="email-read"
                    type="email" 
                    className="form-input" 
                    style={{ paddingLeft: '44px', opacity: 0.6, cursor: 'not-allowed' }}
                    value={user.email}
                    disabled
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="job-role">Research Position / Role</label>
                <div style={{ position: 'relative' }}>
                  <Briefcase size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    id="job-role"
                    type="text" 
                    className="form-input" 
                    style={{ paddingLeft: '44px' }}
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Lead GNN Architect"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="org-inst">Institution / Affiliation</label>
                <div style={{ position: 'relative' }}>
                  <Building size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    id="org-inst"
                    type="text" 
                    className="form-input" 
                    style={{ paddingLeft: '44px' }}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g. DSA 2 Research Group"
                  />
                </div>
              </div>

            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-bio">Research Biography / Scope</label>
              <textarea 
                id="user-bio"
                className="form-input form-textarea" 
                style={{ height: '100px' }}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your active study focus..."
              />
            </div>

            {/* Success notification banner */}
            {saveSuccess && (
              <div style={{ 
                background: 'rgba(0, 230, 118, 0.1)', 
                border: '1px solid rgba(0, 230, 118, 0.3)', 
                color: 'var(--plddt-very-high)', 
                padding: '12px 16px', 
                borderRadius: '8px', 
                marginBottom: '20px',
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                fontSize: '0.85rem'
              }}>
                <CheckCircle2 size={16} />
                <span>Profile credentials and metadata successfully saved to Firebase.</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? (
                  <>
                    <div className="spinner-small" style={{ borderLeftColor: 'var(--bg-darker)' }}></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
};

export default Profile;
