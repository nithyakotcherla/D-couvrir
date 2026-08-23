import React, { useState, useEffect } from 'react';
import { 
  getAppSettings, saveAppSettings, 
  getSandboxConfig, saveSandboxConfig, 
  getProposalData, saveProposal 
} from '../services/firebaseDb';
import { 
  Settings, FlaskConical, FileText, Plus, Trash2, ArrowUp, ArrowDown, 
  Save, Loader, CheckCircle2, AlertCircle
} from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const DevAdmin = () => {
  const [activeTab, setActiveTab] = useState('app-settings');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // 1. App Settings States
  const [appSettings, setAppSettingsState] = useState(null);
  
  // 2. Sandbox Config States
  const [sandboxConfig, setSandboxConfigState] = useState(null);

  // 3. Proposal States
  const [proposalData, setProposalDataState] = useState(null);

  // Load all configurations
  useEffect(() => {
    const loadAllData = async () => {
      setLoading(true);
      try {
        const [settings, sandbox, prop] = await Promise.all([
          getAppSettings(),
          getSandboxConfig(),
          getProposalData()
        ]);
        setAppSettingsState(settings);
        setSandboxConfigState(sandbox);
        setProposalDataState(prop);
      } catch (err) {
        console.error('Failed to load configs', err);
        setErrorMsg('Failed to load configurations from database.');
      } finally {
        setLoading(false);
      }
    };
    loadAllData();
  }, []);

  const triggerSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // Helper function for swapping array elements (swap up/down)
  const swapElements = (list, index, direction) => {
    const newList = [...list];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newList.length) {
      const temp = newList[index];
      newList[index] = newList[targetIndex];
      newList[targetIndex] = temp;
    }
    return newList;
  };

  // ==========================================
  // SAVE HANDLERS
  // ==========================================
  const handleSaveAppSettings = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await saveAppSettings(appSettings);
      triggerSuccess('App Settings published to Firebase successfully!');
    } catch (err) {
      setErrorMsg('Failed to save App Settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSandbox = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await saveSandboxConfig(sandboxConfig);
      triggerSuccess('Sandbox Configuration published to Firebase successfully!');
    } catch (err) {
      setErrorMsg('Failed to save Sandbox Config: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProposal = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await saveProposal(proposalData);
      triggerSuccess('Project Proposal published to Firebase successfully!');
    } catch (err) {
      setErrorMsg('Failed to save Proposal dossier: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dev-admin-container" style={{ padding: '24px' }}>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-purple" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Retrieving developer settings from database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dev-admin-container" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div className="page-header" style={{ marginBottom: '32px' }}>
        <div className="page-title">
          <h1>Developer Administration</h1>
          <p>Modify UI layouts, sandbox configurations, chemical preset matrices, and project proposals.</p>
        </div>
        <ThemeSelector />
      </div>

      {/* Info/Alert Banners */}
      {successMsg && (
        <div className="success-banner" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '8px', background: 'rgba(0, 230, 118, 0.1)', border: '1px solid rgba(0, 230, 118, 0.3)', color: 'var(--plddt-very-high)', marginBottom: '24px', fontSize: '0.85rem' }}>
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="error-banner" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '8px', background: 'rgba(255, 23, 68, 0.1)', border: '1px solid rgba(255, 23, 68, 0.3)', color: 'var(--plddt-very-low)', marginBottom: '24px', fontSize: '0.85rem' }}>
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabs Menu */}
      <div className="tabs-nav" style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px', paddingBottom: '12px' }}>
        <button 
          onClick={() => setActiveTab('app-settings')} 
          className={`tab-btn ${activeTab === 'app-settings' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'app-settings' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'app-settings' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'app-settings' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <Settings size={16} />
          <span>App Settings</span>
        </button>
        <button 
          onClick={() => setActiveTab('sandbox-config')} 
          className={`tab-btn ${activeTab === 'sandbox-config' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'sandbox-config' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'sandbox-config' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'sandbox-config' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <FlaskConical size={16} />
          <span>Computational Sandbox</span>
        </button>
        <button 
          onClick={() => setActiveTab('proposal-dossier')} 
          className={`tab-btn ${activeTab === 'proposal-dossier' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'proposal-dossier' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'proposal-dossier' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'proposal-dossier' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <FileText size={16} />
          <span>Project Proposal</span>
        </button>
      </div>

      {/* ==========================================
          TAB CONTENT: APP SETTINGS
          ========================================== */}
      {activeTab === 'app-settings' && appSettings && (
        <div className="glass-panel" style={{ padding: '32px' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Settings className="text-teal" size={20} />
            <span>App Branding & Layout Strings</span>
          </h2>

          <div className="grid-2" style={{ gap: '20px', marginBottom: '32px' }}>
            <div className="form-group">
              <label className="form-label">Application Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.appName || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, appName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Branding Tagline</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.appTagline || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, appTagline: e.target.value })}
              />
            </div>
          </div>

          <h3 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '16px', fontWeight: '500' }}>Page Titles & Subtitles</h3>
          <div className="grid-2" style={{ gap: '20px', marginBottom: '32px' }}>
            <div className="form-group">
              <label className="form-label">Home Page Title</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.homeTitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, homeTitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Home Page Subtitle</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.homeSubtitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, homeSubtitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Platform Page Title</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.platformTitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, platformTitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Platform Page Subtitle</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.platformSubtitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, platformSubtitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Sandbox Page Title</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.sandboxTitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, sandboxTitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Sandbox Page Subtitle</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.sandboxSubtitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, sandboxSubtitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Biologics Page Title</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.biologicsTitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, biologicsTitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Biologics Page Subtitle</label>
              <input 
                type="text" 
                className="form-input" 
                value={appSettings.biologicsSubtitle || ''} 
                onChange={(e) => setAppSettingsState({ ...appSettings, biologicsSubtitle: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1rem', color: 'var(--primary)', fontWeight: '500', margin: 0 }}>Customizable Navigation Links</h3>
            <button 
              type="button" 
              onClick={() => {
                const navItems = [...(appSettings.navItems || [])];
                navItems.push({ path: '/new-link', label: 'New Link', icon: 'LayoutDashboard' });
                setAppSettingsState({ ...appSettings, navItems });
              }}
              className="btn btn-secondary" 
              style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
            >
              <Plus size={14} />
              <span>Add Item</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
            {appSettings.navItems?.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '12px', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <button type="button" disabled={idx === 0} onClick={() => setAppSettingsState({ ...appSettings, navItems: swapElements(appSettings.navItems, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                  <button type="button" disabled={idx === appSettings.navItems.length - 1} onClick={() => setAppSettingsState({ ...appSettings, navItems: swapElements(appSettings.navItems, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === appSettings.navItems.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                </div>
                <div style={{ flex: 2 }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Display Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={item.label || ''} 
                    onChange={(e) => {
                      const navItems = [...appSettings.navItems];
                      navItems[idx].label = e.target.value;
                      setAppSettingsState({ ...appSettings, navItems });
                    }}
                  />
                </div>
                <div style={{ flex: 2 }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Route Path</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={item.path || ''} 
                    onChange={(e) => {
                      const navItems = [...appSettings.navItems];
                      navItems[idx].path = e.target.value;
                      setAppSettingsState({ ...appSettings, navItems });
                    }}
                  />
                </div>
                <div style={{ flex: 1.5 }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Lucide Icon</label>
                  <select 
                    className="form-input"
                    value={item.icon || 'LayoutDashboard'} 
                    onChange={(e) => {
                      const navItems = [...appSettings.navItems];
                      navItems[idx].icon = e.target.value;
                      setAppSettingsState({ ...appSettings, navItems });
                    }}
                    style={{ background: 'var(--bg-darker)', color: 'var(--text-primary)' }}
                  >
                    <option value="LayoutDashboard">Dashboard</option>
                    <option value="Microscope">Microscope</option>
                    <option value="FlaskConical">FlaskConical</option>
                    <option value="BookOpen">BookOpen</option>
                    <option value="User">User</option>
                    <option value="FileText">FileText</option>
                  </select>
                </div>
                <button 
                  type="button" 
                  onClick={() => {
                    const navItems = appSettings.navItems.filter((_, i) => i !== idx);
                    setAppSettingsState({ ...appSettings, navItems });
                  }}
                  className="btn-logout" 
                  style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none', alignSelf: 'flex-end' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justify: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '24px' }}>
            <button 
              onClick={handleSaveAppSettings} 
              className="btn btn-primary" 
              disabled={saving}
            >
              {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
              <span>Publish Settings to Firebase</span>
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          TAB CONTENT: COMPUTATIONAL SANDBOX
          ========================================== */}
      {activeTab === 'sandbox-config' && sandboxConfig && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Preset Compounds Editor */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FlaskConical className="text-teal" size={20} />
                <span>Preset Compounds Database</span>
              </h2>
              <button 
                type="button" 
                onClick={() => {
                  const list = [...(sandboxConfig.presetCompounds || [])];
                  list.push({ name: 'New Compound', smiles: 'C', description: 'Describe active compound...' });
                  setSandboxConfigState({ ...sandboxConfig, presetCompounds: list });
                }}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Compound</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {sandboxConfig.presetCompounds?.map((c, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', alignItems: 'start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px' }}>
                    <button type="button" disabled={idx === 0} onClick={() => setSandboxConfigState({ ...sandboxConfig, presetCompounds: swapElements(sandboxConfig.presetCompounds, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                    <button type="button" disabled={idx === sandboxConfig.presetCompounds.length - 1} onClick={() => setSandboxConfigState({ ...sandboxConfig, presetCompounds: swapElements(sandboxConfig.presetCompounds, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === sandboxConfig.presetCompounds.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                  </div>
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Compound Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={c.name || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.presetCompounds];
                        list[idx].name = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, presetCompounds: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2.5 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SMILES Structure</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={c.smiles || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.presetCompounds];
                        list[idx].smiles = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, presetCompounds: list });
                      }}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Description</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={c.description || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.presetCompounds];
                        list[idx].description = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, presetCompounds: list });
                      }}
                    />
                  </div>
                  <button 
                    type="button" 
                    onClick={() => {
                      const list = sandboxConfig.presetCompounds.filter((_, i) => i !== idx);
                      setSandboxConfigState({ ...sandboxConfig, presetCompounds: list });
                    }}
                    className="btn-logout" 
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginTop: '16px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Target Proteins Editor */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FlaskConical className="text-teal" size={20} />
                <span>Target Proteins Directory</span>
              </h2>
              <button 
                type="button" 
                onClick={() => {
                  const list = [...(sandboxConfig.targetProteins || [])];
                  list.push({ id: 'target-' + Date.now(), name: 'New Target', disease: 'Chagas disease', uniprot: 'P00000' });
                  setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                }}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Target</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {sandboxConfig.targetProteins?.map((t, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', alignItems: 'start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px' }}>
                    <button type="button" disabled={idx === 0} onClick={() => setSandboxConfigState({ ...sandboxConfig, targetProteins: swapElements(sandboxConfig.targetProteins, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                    <button type="button" disabled={idx === sandboxConfig.targetProteins.length - 1} onClick={() => setSandboxConfigState({ ...sandboxConfig, targetProteins: swapElements(sandboxConfig.targetProteins, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === sandboxConfig.targetProteins.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target ID</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={t.id || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.targetProteins];
                        list[idx].id = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Protein Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={t.name || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.targetProteins];
                        list[idx].name = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Disease Association</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={t.disease || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.targetProteins];
                        list[idx].disease = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>UniProt ID</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={t.uniprot || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.targetProteins];
                        list[idx].uniprot = e.target.value.toUpperCase();
                        setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                      }}
                    />
                  </div>
                  <button 
                    type="button" 
                    onClick={() => {
                      const list = sandboxConfig.targetProteins.filter((_, i) => i !== idx);
                      setSandboxConfigState({ ...sandboxConfig, targetProteins: list });
                    }}
                    className="btn-logout" 
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginTop: '16px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Docking Matrix Editor */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FlaskConical className="text-teal" size={20} />
                <span>Simulated Selection Heatmap Matrix</span>
              </h2>
              <button 
                type="button" 
                onClick={() => {
                  const list = [...(sandboxConfig.initialMatrix || [])];
                  list.push({ name: 'New Matrix Drug', smiles: 'C', cruzipain: 5.0, reductase: 5.0, decarboxylase: 5.0, cathepsin: 4.0 });
                  setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                }}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Row</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {sandboxConfig.initialMatrix?.map((row, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', alignItems: 'center' }}>
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Drug Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={row.name || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].name = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SMILES (Matrix Display)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={row.smiles || ''} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].smiles = e.target.value;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                    />
                  </div>
                  <div style={{ width: '90px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cruzipain</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-input" 
                      value={row.cruzipain ?? 5.0} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].cruzipain = parseFloat(e.target.value) || 0;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                    />
                  </div>
                  <div style={{ width: '90px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reductase</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-input" 
                      value={row.reductase ?? 5.0} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].reductase = parseFloat(e.target.value) || 0;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                    />
                  </div>
                  <div style={{ width: '90px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Decarboxylase</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-input" 
                      value={row.decarboxylase ?? 5.0} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].decarboxylase = parseFloat(e.target.value) || 0;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                    />
                  </div>
                  <div style={{ width: '90px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cathepsin L</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-input" 
                      value={row.cathepsin ?? 4.0} 
                      onChange={(e) => {
                        const list = [...sandboxConfig.initialMatrix];
                        list[idx].cathepsin = parseFloat(e.target.value) || 0;
                        setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                      }}
                    />
                  </div>
                  <button 
                    type="button" 
                    onClick={() => {
                      const list = sandboxConfig.initialMatrix.filter((_, i) => i !== idx);
                      setSandboxConfigState({ ...sandboxConfig, initialMatrix: list });
                    }}
                    className="btn-logout" 
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginTop: '16px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justify: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '24px' }}>
              <button 
                onClick={handleSaveSandbox} 
                className="btn btn-primary" 
                disabled={saving}
              >
                {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
                <span>Publish Sandbox Config to Firebase</span>
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ==========================================
          TAB CONTENT: PROJECT PROPOSAL
          ========================================== */}
      {activeTab === 'proposal-dossier' && proposalData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Basic Fields */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileText className="text-teal" size={20} />
              <span>Dossier Basic Information</span>
            </h2>

            <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group">
                <label className="form-label">Dossier Title</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={proposalData.title || ''} 
                  onChange={(e) => setProposalDataState({ ...proposalData, title: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Research Group Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={proposalData.group || ''} 
                  onChange={(e) => setProposalDataState({ ...proposalData, group: e.target.value })}
                />
              </div>
            </div>
            
            <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group">
                <label className="form-label">Dossier Subtitle</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={proposalData.subtitle || ''} 
                  onChange={(e) => setProposalDataState({ ...proposalData, subtitle: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Proposal Badge Text</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={proposalData.badgeType || ''} 
                  onChange={(e) => setProposalDataState({ ...proposalData, badgeType: e.target.value })}
                />
              </div>
            </div>

            <h3 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '16px', fontWeight: '500' }}>Project Overview Details</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">The Problem Statement</label>
                <textarea 
                  className="form-input" 
                  style={{ height: '100px' }}
                  value={proposalData.overview?.problem || ''} 
                  onChange={(e) => {
                    const overview = { ...proposalData.overview, problem: e.target.value };
                    setProposalDataState({ ...proposalData, overview });
                  }}
                />
              </div>
              
              <div className="form-group">
                <label className="form-label">Expected Outcomes</label>
                <textarea 
                  className="form-input" 
                  style={{ height: '80px' }}
                  value={proposalData.overview?.outcomes || ''} 
                  onChange={(e) => {
                    const overview = { ...proposalData.overview, outcomes: e.target.value };
                    setProposalDataState({ ...proposalData, overview });
                  }}
                />
              </div>

              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', background: 'rgba(255,255,255,0.01)' }}>
                <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <label className="form-label" style={{ margin: 0 }}>Specific Research Objectives</label>
                  <button 
                    type="button"
                    onClick={() => {
                      const overview = { ...proposalData.overview };
                      overview.objectives = [...(overview.objectives || [])];
                      overview.objectives.push('New objective description...');
                      setProposalDataState({ ...proposalData, overview });
                    }}
                    className="btn btn-secondary" 
                    style={{ padding: '4px 10px', borderRadius: '4px', fontSize: '0.75rem' }}
                  >
                    <Plus size={12} />
                    <span>Add Objective</span>
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {proposalData.overview?.objectives?.map((obj, oIdx) => (
                    <div key={oIdx} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: '600' }}>#{oIdx + 1}</span>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={obj} 
                        onChange={(e) => {
                          const overview = { ...proposalData.overview };
                          const objectives = [...overview.objectives];
                          objectives[oIdx] = e.target.value;
                          overview.objectives = objectives;
                          setProposalDataState({ ...proposalData, overview });
                        }}
                      />
                      <button 
                        type="button" 
                        onClick={() => {
                          const overview = { ...proposalData.overview };
                          overview.objectives = overview.objectives.filter((_, i) => i !== oIdx);
                          setProposalDataState({ ...proposalData, overview });
                        }}
                        className="btn-logout"
                        style={{ padding: '8px', border: 'none', background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Project Members Editor */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FileText className="text-teal" size={20} />
                <span>Project Research Team</span>
              </h2>
              <button 
                type="button"
                onClick={() => {
                  const members = [...(proposalData.members || [])];
                  members.push({ name: 'New Member', role: 'Researcher', color: 'rgba(0, 242, 254, 0.1)', iconColor: 'var(--primary)' });
                  setProposalDataState({ ...proposalData, members });
                }}
                className="btn btn-secondary" 
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Member</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
              {proposalData.members?.map((m, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <button type="button" disabled={idx === 0} onClick={() => setProposalDataState({ ...proposalData, members: swapElements(proposalData.members, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                    <button type="button" disabled={idx === proposalData.members.length - 1} onClick={() => setProposalDataState({ ...proposalData, members: swapElements(proposalData.members, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === proposalData.members.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={m.name || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.members];
                        list[idx].name = e.target.value;
                        setProposalDataState({ ...proposalData, members: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Role</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={m.role || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.members];
                        list[idx].role = e.target.value;
                        setProposalDataState({ ...proposalData, members: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Badge RGB</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={m.color || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.members];
                        list[idx].color = e.target.value;
                        setProposalDataState({ ...proposalData, members: list });
                      }}
                      style={{ fontSize: '0.8rem' }}
                    />
                  </div>
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Icon Color Hex</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={m.iconColor || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.members];
                        list[idx].iconColor = e.target.value;
                        setProposalDataState({ ...proposalData, members: list });
                      }}
                      style={{ fontSize: '0.8rem' }}
                    />
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      const list = proposalData.members.filter((_, i) => i !== idx);
                      setProposalDataState({ ...proposalData, members: list });
                    }}
                    className="btn-logout" 
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Timeline milestones editor */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FileText className="text-teal" size={20} />
                <span>Development Timeline Milestones</span>
              </h2>
              <button 
                type="button"
                onClick={() => {
                  const timeline = [...(proposalData.timeline || [])];
                  timeline.push({ month: 'Month X', title: 'New Stage', status: 'Upcoming', percent: 0, desc: 'Description of progress milestone...' });
                  setProposalDataState({ ...proposalData, timeline });
                }}
                className="btn btn-secondary" 
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Milestone</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {proposalData.timeline?.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', alignItems: 'start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px' }}>
                    <button type="button" disabled={idx === 0} onClick={() => setProposalDataState({ ...proposalData, timeline: swapElements(proposalData.timeline, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                    <button type="button" disabled={idx === proposalData.timeline.length - 1} onClick={() => setProposalDataState({ ...proposalData, timeline: swapElements(proposalData.timeline, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === proposalData.timeline.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Month</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={item.month || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.timeline];
                        list[idx].month = e.target.value;
                        setProposalDataState({ ...proposalData, timeline: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Title</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={item.title || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.timeline];
                        list[idx].title = e.target.value;
                        setProposalDataState({ ...proposalData, timeline: list });
                      }}
                    />
                  </div>
                  <div style={{ width: '130px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status</label>
                    <select 
                      className="form-input"
                      value={item.status || 'Upcoming'} 
                      onChange={(e) => {
                        const list = [...proposalData.timeline];
                        list[idx].status = e.target.value;
                        setProposalDataState({ ...proposalData, timeline: list });
                      }}
                      style={{ background: 'var(--bg-darker)', color: 'var(--text-primary)' }}
                    >
                      <option value="Completed">Completed</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Upcoming">Upcoming</option>
                    </select>
                  </div>
                  <div style={{ width: '80px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Percent %</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={item.percent ?? 0} 
                      onChange={(e) => {
                        const list = [...proposalData.timeline];
                        list[idx].percent = parseInt(e.target.value) || 0;
                        setProposalDataState({ ...proposalData, timeline: list });
                      }}
                    />
                  </div>
                  <div style={{ flex: 3 }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Description</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={item.desc || ''} 
                      onChange={(e) => {
                        const list = [...proposalData.timeline];
                        list[idx].desc = e.target.value;
                        setProposalDataState({ ...proposalData, timeline: list });
                      }}
                    />
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      const list = proposalData.timeline.filter((_, i) => i !== idx);
                      setProposalDataState({ ...proposalData, timeline: list });
                    }}
                    className="btn-logout" 
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '10px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginTop: '16px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Proposal Scientific References */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                <FileText className="text-teal" size={20} />
                <span>Publications & References</span>
              </h2>
              <button 
                type="button"
                onClick={() => {
                  const refs = [...(proposalData.references || [])];
                  refs.push({ title: 'New Publication Reference', author: 'Author Name', badge: 'Journal (Year)', relevance: 'Significance of paper...', link: '' });
                  setProposalDataState({ ...proposalData, references: refs });
                }}
                className="btn btn-secondary" 
                style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem' }}
              >
                <Plus size={14} />
                <span>Add Reference</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {proposalData.references?.map((ref, idx) => (
                <div key={idx} style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px', position: 'relative' }}>
                  <div style={{ position: 'absolute', right: '16px', top: '16px', display: 'flex', gap: '8px' }}>
                    <button type="button" disabled={idx === 0} onClick={() => setProposalDataState({ ...proposalData, references: swapElements(proposalData.references, idx, 'up') })} style={{ background: 'none', border: 'none', color: idx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={16} /></button>
                    <button type="button" disabled={idx === proposalData.references.length - 1} onClick={() => setProposalDataState({ ...proposalData, references: swapElements(proposalData.references, idx, 'down') })} style={{ background: 'none', border: 'none', color: idx === proposalData.references.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={16} /></button>
                    <button 
                      type="button"
                      onClick={() => {
                        const list = proposalData.references.filter((_, i) => i !== idx);
                        setProposalDataState({ ...proposalData, references: list });
                      }}
                      className="btn-logout" 
                      style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '6px', borderRadius: '4px', cursor: 'pointer', border: 'none' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="grid-2" style={{ gap: '16px', width: '90%' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem' }}>Publication Title</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={ref.title || ''} 
                        onChange={(e) => {
                          const list = [...proposalData.references];
                          list[idx].title = e.target.value;
                          setProposalDataState({ ...proposalData, references: list });
                        }}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem' }}>Authors</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={ref.author || ''} 
                        onChange={(e) => {
                          const list = [...proposalData.references];
                          list[idx].author = e.target.value;
                          setProposalDataState({ ...proposalData, references: list });
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid-3" style={{ gap: '16px', gridTemplateColumns: '1fr 2fr 1fr' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem' }}>Journal & Year Badge</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={ref.badge || ''} 
                        onChange={(e) => {
                          const list = [...proposalData.references];
                          list[idx].badge = e.target.value;
                          setProposalDataState({ ...proposalData, references: list });
                        }}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem' }}>Link URL</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={ref.link || ''} 
                        onChange={(e) => {
                          const list = [...proposalData.references];
                          list[idx].link = e.target.value;
                          setProposalDataState({ ...proposalData, references: list });
                        }}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.7rem' }}>Study Relevance</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={ref.relevance || ''} 
                        onChange={(e) => {
                          const list = [...proposalData.references];
                          list[idx].relevance = e.target.value;
                          setProposalDataState({ ...proposalData, references: list });
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justify: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '24px' }}>
              <button 
                onClick={handleSaveProposal} 
                className="btn btn-primary" 
                disabled={saving}
              >
                {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
                <span>Publish Project Proposal to Firebase</span>
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

export default DevAdmin;
