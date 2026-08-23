import React, { useState, useEffect } from 'react';
import { 
  getDiseases, saveDisease, deleteDisease,
  getProteinDrugs, saveProteinDrug, deleteProteinDrug, reseedProteinDrugs,
  getAllProjects, updateProject, deleteProject, addProject
} from '../services/firebaseDb';
import { 
  Globe, BookOpen, Layers, Plus, Trash2, ArrowUp, ArrowDown, 
  Save, Loader, CheckCircle2, AlertCircle, Edit, RefreshCw, X, Info 
} from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const DomainAdmin = () => {
  const [activeTab, setActiveTab] = useState('diseases');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // 1. Diseases State
  const [diseases, setDiseases] = useState({});
  const [selectedDiseaseId, setSelectedDiseaseId] = useState('');
  const [diseaseForm, setDiseaseForm] = useState(null);

  // 2. Biologics State
  const [biologics, setBiologics] = useState([]);
  const [editingBiologicId, setEditingBiologicId] = useState(null); // 'new' or id
  const [biologicForm, setBiologicForm] = useState(null);

  // 3. Screening Projects / Models State
  const [projects, setProjects] = useState([]);
  const [editingProjectId, setEditingProjectId] = useState(null); // 'new' or id
  const [projectForm, setProjectForm] = useState(null);

  // Fetch all domain data
  const loadDomainData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [disData, bioData, projData] = await Promise.all([
        getDiseases(),
        getProteinDrugs(),
        getAllProjects()
      ]);
      setDiseases(disData);
      setBiologics(bioData);
      setProjects(projData);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to pull biological directories from Firebase.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDomainData();
  }, []);

  const triggerSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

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
  // DISEASES ACTIONS
  // ==========================================
  const handleSelectDisease = (id) => {
    setSelectedDiseaseId(id);
    if (id === 'new') {
      setDiseaseForm({
        id: 'new_disease_' + Date.now(),
        name: 'New Disease',
        scientificName: 'Pathogen Species Name',
        pathogen: 'Pathogen details',
        vector: 'Carrier vector',
        transmission: 'Transmission paths',
        globalImpact: 'Impact statistics...',
        topDrug: {
          name: 'Active Compound',
          formula: 'Formula',
          molecularWeight: 'MW',
          mechanism: 'Description of bio-mechanism...',
          dockingAffinity: 'Docking pKd value',
          sideEffects: 'Common symptoms...'
        },
        svgMarkup: `<g stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">\n  <circle cx="50" cy="50" r="20" />\n</g>`,
        targets: [],
        history: []
      });
    } else if (id && diseases[id]) {
      setDiseaseForm(JSON.parse(JSON.stringify(diseases[id])));
    } else {
      setDiseaseForm(null);
    }
  };

  const handleSaveDisease = async () => {
    if (!diseaseForm) return;
    const docId = selectedDiseaseId === 'new' ? diseaseForm.id.toLowerCase().replace(/\s+/g, '_') : selectedDiseaseId;
    if (!docId) {
      alert('Invalid Disease identifier');
      return;
    }
    
    setSaving(true);
    try {
      const updated = await saveDisease(docId, diseaseForm);
      setDiseases(prev => ({ ...prev, [docId]: updated }));
      setSelectedDiseaseId(docId);
      triggerSuccess(`Disease profile "${diseaseForm.name}" updated successfully.`);
      loadDomainData(); // Reload to ensure sync
    } catch (err) {
      setErrorMsg('Failed to update disease pathogen: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDisease = async (id) => {
    if (!window.confirm('Are you sure you want to delete this pathogen disease profile? This action will remove it from the drug discovery app.')) return;
    setSaving(true);
    try {
      await deleteDisease(id);
      setDiseases(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setSelectedDiseaseId('');
      setDiseaseForm(null);
      triggerSuccess('Pathogen disease deleted successfully.');
      loadDomainData();
    } catch (err) {
      setErrorMsg('Failed to delete disease: ' + err.message);
      setSaving(false);
    }
  };

  // ==========================================
  // BIOLOGICS / PROTEIN DRUGS ACTIONS
  // ==========================================
  const handleSelectBiologic = (drug) => {
    if (drug === 'new') {
      setEditingBiologicId('new');
      setBiologicForm({
        name: 'New Biologic',
        class: 'Monoclonal Antibody',
        disease: 'Target Pathological Condition',
        targetProtein: 'Target Receptor / Antigen',
        description: 'Drug description and therapeutic scope...',
        source: 'Approved database index reference (e.g. DrugBank DB0000)'
      });
    } else {
      setEditingBiologicId(drug.id);
      setBiologicForm({ ...drug });
    }
  };

  const handleSaveBiologic = async () => {
    if (!biologicForm) return;
    setSaving(true);
    try {
      const idParam = editingBiologicId === 'new' ? null : editingBiologicId;
      const saved = await saveProteinDrug(idParam, biologicForm);
      
      if (editingBiologicId === 'new') {
        setBiologics(prev => [...prev, saved]);
      } else {
        setBiologics(prev => prev.map(d => d.id === editingBiologicId ? saved : d));
      }
      setEditingBiologicId(null);
      setBiologicForm(null);
      triggerSuccess('Biologic registry updated successfully!');
      loadDomainData();
    } catch (err) {
      setErrorMsg('Failed to save biologic drug: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBiologic = async (id) => {
    if (!window.confirm('Are you sure you want to delete this biologic drug from the directory?')) return;
    setSaving(true);
    try {
      await deleteProteinDrug(id);
      setBiologics(prev => prev.filter(d => d.id !== id));
      triggerSuccess('Biologic drug removed successfully.');
      loadDomainData();
    } catch (err) {
      setErrorMsg('Failed to delete biologic drug: ' + err.message);
      setSaving(false);
    }
  };

  const handleReseedBiologics = async () => {
    if (!window.confirm('Reset entire FDA Biologics database back to default seed? All custom updates will be overwritten.')) return;
    setSaving(true);
    try {
      const seeded = await reseedProteinDrugs();
      setBiologics(seeded);
      triggerSuccess('Biologics directory successfully re-seeded to defaults!');
    } catch (err) {
      setErrorMsg('Failed to reseed biologics: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // MODELS / PROJECTS ACTIONS
  // ==========================================
  const handleSelectProject = (proj) => {
    if (proj === 'new') {
      setEditingProjectId('new');
      setProjectForm({
        name: 'New GNN Prediction Run',
        disease: 'Chagas disease',
        uniprotId: 'P00000',
        description: 'Predicting binding affinity via AlphaFold confidence metrics...',
        plddtThreshold: 75,
        status: 'Pending',
        avgPlddt: 80.0,
        pocketsFound: [
          { id: 'pkt-1', volume: 600, confidence: 85.0, residueCount: 20, status: 'High Confidence' }
        ],
        candidates: [
          { rank: 1, id: 'CHEMBL123456', affinity: 7.5, safety: 'High', toxicity: 'None', status: 'Candidate' }
        ]
      });
    } else {
      setEditingProjectId(proj.id);
      setProjectForm(JSON.parse(JSON.stringify(proj)));
    }
  };

  const handleSaveProject = async () => {
    if (!projectForm) return;
    setSaving(true);
    try {
      if (editingProjectId === 'new') {
        const created = await addProject('admin-uid', projectForm);
        setProjects(prev => [created, ...prev]);
      } else {
        const updated = await updateProject(editingProjectId, projectForm);
        setProjects(prev => prev.map(p => p.id === editingProjectId ? { ...p, ...updated } : p));
      }
      setEditingProjectId(null);
      setProjectForm(null);
      triggerSuccess('Screening model run updated successfully!');
      loadDomainData();
    } catch (err) {
      setErrorMsg('Failed to save model: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async (id) => {
    if (!window.confirm('Delete this screening model run? This removes the model coordinates and candidate matrix from the home workspace.')) return;
    setSaving(true);
    try {
      await deleteProject(id);
      setProjects(prev => prev.filter(p => p.id !== id));
      triggerSuccess('Screening model deleted successfully.');
      loadDomainData();
    } catch (err) {
      setErrorMsg('Failed to delete model: ' + err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dev-admin-container" style={{ padding: '24px' }}>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-purple" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Retrieving biological directories from database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dev-admin-container" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div className="page-header" style={{ marginBottom: '32px' }}>
        <div className="page-title">
          <h1>Domain Administration</h1>
          <p>Add new diseases, edit pathogen detail profiles, upload molecular SVGs, and register AlphaFold deep learning models.</p>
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
          onClick={() => setActiveTab('diseases')} 
          className={`tab-btn ${activeTab === 'diseases' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'diseases' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'diseases' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'diseases' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <Globe size={16} />
          <span>Pathogens & Diseases</span>
        </button>
        <button 
          onClick={() => setActiveTab('biologics')} 
          className={`tab-btn ${activeTab === 'biologics' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'biologics' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'biologics' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'biologics' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <BookOpen size={16} />
          <span>Biologics Directory</span>
        </button>
        <button 
          onClick={() => setActiveTab('projects')} 
          className={`tab-btn ${activeTab === 'projects' ? 'active' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: activeTab === 'projects' ? 'var(--bg-card)' : 'transparent', border: '1px solid', borderColor: activeTab === 'projects' ? 'var(--border-active)' : 'transparent', borderRadius: '8px', cursor: 'pointer', color: activeTab === 'projects' ? 'var(--primary)' : 'var(--text-secondary)', transition: 'all 0.2s' }}
        >
          <Layers size={16} />
          <span>Screening Models</span>
        </button>
      </div>

      {/* ==========================================
          TAB CONTENT: PATHOGENS & DISEASES
          ========================================== */}
      {activeTab === 'diseases' && (
        <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr', gap: '24px', alignItems: 'start' }}>
          
          {/* Left panel: list of diseases */}
          <div className="glass-panel" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '0.95rem', margin: 0 }}>Registered Diseases</h3>
              <button 
                type="button" 
                onClick={() => handleSelectDisease('new')}
                className="btn btn-secondary"
                style={{ padding: '4px 8px', fontSize: '0.75rem', borderRadius: '6px' }}
              >
                <Plus size={12} />
                <span>Create</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {Object.values(diseases).map((dis) => (
                <div 
                  key={dis.id} 
                  onClick={() => handleSelectDisease(dis.id)}
                  style={{ 
                    padding: '12px', 
                    borderRadius: '8px', 
                    background: selectedDiseaseId === dis.id ? 'var(--bg-card-hover)' : 'rgba(255,255,255,0.01)', 
                    border: '1px solid',
                    borderColor: selectedDiseaseId === dis.id ? 'var(--border-active)' : 'var(--border-color)',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.2s'
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '0.85rem', color: selectedDiseaseId === dis.id ? 'var(--primary)' : 'var(--text-primary)', margin: 0 }}>{dis.name}</h4>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{dis.scientificName}</span>
                  </div>
                  <button 
                    type="button" 
                    onClick={(e) => { e.stopPropagation(); handleDeleteDisease(dis.id); }}
                    style={{ background: 'none', border: 'none', color: 'var(--plddt-very-low)', cursor: 'pointer', padding: '4px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right panel: disease form */}
          {diseaseForm ? (
            <div className="glass-panel" style={{ padding: '32px' }}>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', color: 'var(--primary)' }}>
                {selectedDiseaseId === 'new' ? 'Create Pathogen Profile' : `Modify Profile: ${diseaseForm.name}`}
              </h3>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Disease Common Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.name || ''} 
                    onChange={(e) => setDiseaseForm({ ...diseaseForm, name: e.target.value })}
                  />
                </div>
                {selectedDiseaseId === 'new' && (
                  <div className="form-group">
                    <label className="form-label">Unique Database Document ID</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="e.g. malaria (lowercase, single word)"
                      value={diseaseForm.id || ''} 
                      onChange={(e) => setDiseaseForm({ ...diseaseForm, id: e.target.value })}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Scientific Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.scientificName || ''} 
                    onChange={(e) => setDiseaseForm({ ...diseaseForm, scientificName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Pathogen Species details</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.pathogen || ''} 
                    onChange={(e) => setDiseaseForm({ ...diseaseForm, pathogen: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Transmission Vector / Mode</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.vector || ''} 
                    onChange={(e) => setDiseaseForm({ ...diseaseForm, vector: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Transmission Mechanism</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={diseaseForm.transmission || ''} 
                  onChange={(e) => setDiseaseForm({ ...diseaseForm, transmission: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '32px' }}>
                <label className="form-label">Global Health Impact</label>
                <textarea 
                  className="form-input" 
                  style={{ height: '70px' }}
                  value={diseaseForm.globalImpact || ''} 
                  onChange={(e) => setDiseaseForm({ ...diseaseForm, globalImpact: e.target.value })}
                />
              </div>

              {/* Top active drug object */}
              <h4 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '16px', fontWeight: '500' }}>Active Therapeutic Drug (Standard Treatment)</h4>
              <div className="grid-3" style={{ gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Drug Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.topDrug?.name || ''} 
                    onChange={(e) => {
                      const topDrug = { ...diseaseForm.topDrug, name: e.target.value };
                      setDiseaseForm({ ...diseaseForm, topDrug });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Chemical Formula</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.topDrug?.formula || ''} 
                    onChange={(e) => {
                      const topDrug = { ...diseaseForm.topDrug, formula: e.target.value };
                      setDiseaseForm({ ...diseaseForm, topDrug });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Molecular Weight</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.topDrug?.molecularWeight || ''} 
                    onChange={(e) => {
                      const topDrug = { ...diseaseForm.topDrug, molecularWeight: e.target.value };
                      setDiseaseForm({ ...diseaseForm, topDrug });
                    }}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">In-Silico Docking Affinity</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.topDrug?.dockingAffinity || ''} 
                    onChange={(e) => {
                      const topDrug = { ...diseaseForm.topDrug, dockingAffinity: e.target.value };
                      setDiseaseForm({ ...diseaseForm, topDrug });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Key Side Effects</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={diseaseForm.topDrug?.sideEffects || ''} 
                    onChange={(e) => {
                      const topDrug = { ...diseaseForm.topDrug, sideEffects: e.target.value };
                      setDiseaseForm({ ...diseaseForm, topDrug });
                    }}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '32px' }}>
                <label className="form-label">Drug Action Mechanism</label>
                <textarea 
                  className="form-input" 
                  style={{ height: '70px' }}
                  value={diseaseForm.topDrug?.mechanism || ''} 
                  onChange={(e) => {
                    const topDrug = { ...diseaseForm.topDrug, mechanism: e.target.value };
                    setDiseaseForm({ ...diseaseForm, topDrug });
                  }}
                />
              </div>

              {/* Chemical Structure Drawing Markup */}
              <div className="form-group" style={{ marginBottom: '32px' }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>Molecular SVG drawing markup</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>(raw svg content, no header tags)</span>
                </label>
                <textarea 
                  className="form-input" 
                  style={{ height: '120px', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                  value={diseaseForm.svgMarkup || ''} 
                  onChange={(e) => setDiseaseForm({ ...diseaseForm, svgMarkup: e.target.value })}
                />
              </div>

              {/* Target proteins list */}
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '20px', background: 'rgba(255,255,255,0.01)', marginBottom: '32px' }}>
                <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px' }}>
                  <h4 style={{ fontSize: '0.95rem', color: 'var(--primary)', margin: 0, fontWeight: '500' }}>AlphaFold Target Proteins</h4>
                  <button 
                    type="button" 
                    onClick={() => {
                      const targets = [...(diseaseForm.targets || [])];
                      targets.push({ name: 'Cruzipain Protease', uniprot: 'P00000', function: 'Enzyme function details...', avgPlddt: 85.0 });
                      setDiseaseForm({ ...diseaseForm, targets });
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '4px' }}
                  >
                    <Plus size={12} />
                    <span>Add Target</span>
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {diseaseForm.targets?.map((target, tIdx) => (
                    <div key={tIdx} style={{ display: 'flex', gap: '12px', background: 'rgba(0,0,0,0.15)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', alignItems: 'start' }}>
                      <div style={{ flex: 1.5 }}>
                        <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Protein Name</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={target.name || ''} 
                          onChange={(e) => {
                            const targets = [...diseaseForm.targets];
                            targets[tIdx].name = e.target.value;
                            setDiseaseForm({ ...diseaseForm, targets });
                          }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>UniProt ID</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={target.uniprot || ''} 
                          onChange={(e) => {
                            const targets = [...diseaseForm.targets];
                            targets[tIdx].uniprot = e.target.value.toUpperCase();
                            setDiseaseForm({ ...diseaseForm, targets });
                          }}
                        />
                      </div>
                      <div style={{ flex: 2 }}>
                        <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Biological Function</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={target.function || ''} 
                          onChange={(e) => {
                            const targets = [...diseaseForm.targets];
                            targets[tIdx].function = e.target.value;
                            setDiseaseForm({ ...diseaseForm, targets });
                          }}
                        />
                      </div>
                      <div style={{ width: '80px' }}>
                        <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Avg pLDDT</label>
                        <input 
                          type="number" 
                          className="form-input" 
                          value={target.avgPlddt ?? 80.0} 
                          onChange={(e) => {
                            const targets = [...diseaseForm.targets];
                            targets[tIdx].avgPlddt = parseFloat(e.target.value) || 0;
                            setDiseaseForm({ ...diseaseForm, targets });
                          }}
                        />
                      </div>
                      <button 
                        type="button" 
                        onClick={() => {
                          const targets = diseaseForm.targets.filter((_, i) => i !== tIdx);
                          setDiseaseForm({ ...diseaseForm, targets });
                        }}
                        className="btn-logout"
                        style={{ padding: '8px', border: 'none', background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', borderRadius: '4px', cursor: 'pointer', marginTop: '16px' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Investigator History timeline */}
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '20px', background: 'rgba(255,255,255,0.01)', marginBottom: '32px' }}>
                <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px' }}>
                  <h4 style={{ fontSize: '0.95rem', color: 'var(--primary)', margin: 0, fontWeight: '500' }}>Drug Discovery & Investigator History</h4>
                  <button 
                    type="button" 
                    onClick={() => {
                      const history = [...(diseaseForm.history || [])];
                      history.push({ investigator: 'Dr. Researcher (2026)', compound: 'Compound Molecule', effectiveness: 'Predicted Effectiveness', status: 'In-Silico Validated', notes: 'Add clinical study notes...' });
                      setDiseaseForm({ ...diseaseForm, history });
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '4px' }}
                  >
                    <Plus size={12} />
                    <span>Add Event</span>
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {diseaseForm.history?.map((hist, hIdx) => (
                    <div key={hIdx} style={{ background: 'rgba(0,0,0,0.15)', padding: '16px', borderRadius: '6px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px', position: 'relative' }}>
                      <div style={{ position: 'absolute', right: '12px', top: '12px', display: 'flex', gap: '6px' }}>
                        <button type="button" disabled={hIdx === 0} onClick={() => setDiseaseForm({ ...diseaseForm, history: swapElements(diseaseForm.history, hIdx, 'up') })} style={{ background: 'none', border: 'none', color: hIdx === 0 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowUp size={14} /></button>
                        <button type="button" disabled={hIdx === diseaseForm.history.length - 1} onClick={() => setDiseaseForm({ ...diseaseForm, history: swapElements(diseaseForm.history, hIdx, 'down') })} style={{ background: 'none', border: 'none', color: hIdx === diseaseForm.history.length - 1 ? 'var(--text-muted)' : 'var(--primary)', cursor: 'pointer' }}><ArrowDown size={14} /></button>
                        <button 
                          type="button" 
                          onClick={() => {
                            const history = diseaseForm.history.filter((_, i) => i !== hIdx);
                            setDiseaseForm({ ...diseaseForm, history });
                          }}
                          className="btn-logout"
                          style={{ padding: '6px', border: 'none', background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', borderRadius: '4px', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      <div className="grid-3" style={{ gap: '16px', width: '90%' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Investigator & Date</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={hist.investigator || ''} 
                            onChange={(e) => {
                              const history = [...diseaseForm.history];
                              history[hIdx].investigator = e.target.value;
                              setDiseaseForm({ ...diseaseForm, history });
                            }}
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Investigated Molecule</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={hist.compound || ''} 
                            onChange={(e) => {
                              const history = [...diseaseForm.history];
                              history[hIdx].compound = e.target.value;
                              setDiseaseForm({ ...diseaseForm, history });
                            }}
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Effectiveness</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={hist.effectiveness || ''} 
                            onChange={(e) => {
                              const history = [...diseaseForm.history];
                              history[hIdx].effectiveness = e.target.value;
                              setDiseaseForm({ ...diseaseForm, history });
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid-2" style={{ gap: '16px' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Status Badge</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={hist.status || ''} 
                            onChange={(e) => {
                              const history = [...diseaseForm.history];
                              history[hIdx].status = e.target.value;
                              setDiseaseForm({ ...diseaseForm, history });
                            }}
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Study Notes</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={hist.notes || ''} 
                            onChange={(e) => {
                              const history = [...diseaseForm.history];
                              history[hIdx].notes = e.target.value;
                              setDiseaseForm({ ...diseaseForm, history });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justify: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '24px' }}>
                <button 
                  onClick={handleSaveDisease} 
                  className="btn btn-primary" 
                  disabled={saving}
                >
                  {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
                  <span>Save Disease & Pathogen to Firebase</span>
                </button>
              </div>

            </div>
          ) : (
            <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <Info size={32} style={{ color: 'var(--secondary)', marginBottom: '12px' }} />
              <p>Select a disease from the sidebar to inspect its chemical drawings and targets, or create a new profile.</p>
            </div>
          )}
        </div>
      )}

      {/* ==========================================
          TAB CONTENT: BIOLOGICS DIRECTORY
          ========================================== */}
      {activeTab === 'biologics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                type="button" 
                onClick={() => handleSelectBiologic('new')}
                className="btn btn-primary"
              >
                <Plus size={16} />
                <span>Register Biologic Drug</span>
              </button>
              <button 
                type="button" 
                onClick={handleReseedBiologics}
                className="btn btn-secondary"
                style={{ borderColor: 'var(--secondary)' }}
                disabled={saving}
              >
                <RefreshCw size={14} className="text-purple" />
                <span>Reset to Seed Defaults</span>
              </button>
            </div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Biologics: {biologics.length}</span>
          </div>

          {biologicForm && (
            <div className="glass-panel" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', justify: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--primary)', margin: 0 }}>
                  {editingBiologicId === 'new' ? 'New Biologic Molecule Form' : `Edit Biologic: ${biologicForm.name}`}
                </h3>
                <button type="button" onClick={() => { setEditingBiologicId(null); setBiologicForm(null); }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={18} /></button>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Biologic Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={biologicForm.name || ''} 
                    onChange={(e) => setBiologicForm({ ...biologicForm, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Molecular Class / Type</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={biologicForm.class || ''} 
                    onChange={(e) => setBiologicForm({ ...biologicForm, class: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Disease Target</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={biologicForm.disease || ''} 
                    onChange={(e) => setBiologicForm({ ...biologicForm, disease: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Target Receptor / Protein</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={biologicForm.targetProtein || ''} 
                    onChange={(e) => setBiologicForm({ ...biologicForm, targetProtein: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label className="form-label">Clinical Reference Source</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={biologicForm.source || ''} 
                  onChange={(e) => setBiologicForm({ ...biologicForm, source: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Mechanism & Scope Description</label>
                <textarea 
                  className="form-input" 
                  style={{ height: '70px' }}
                  value={biologicForm.description || ''} 
                  onChange={(e) => setBiologicForm({ ...biologicForm, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justify: 'flex-end', gap: '12px' }}>
                <button type="button" onClick={() => { setEditingBiologicId(null); setBiologicForm(null); }} className="btn btn-secondary">Cancel</button>
                <button 
                  onClick={handleSaveBiologic} 
                  className="btn btn-primary" 
                  disabled={saving}
                >
                  {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
                  <span>Publish Biologic to Firebase</span>
                </button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {biologics.map((bio) => (
              <div 
                key={bio.id} 
                style={{ 
                  display: 'flex', 
                  justify: 'space-between', 
                  alignItems: 'center', 
                  background: 'var(--bg-card)', 
                  padding: '20px', 
                  borderRadius: '8px', 
                  border: '1px solid var(--border-color)',
                  transition: 'all 0.2s'
                }}
              >
                <div>
                  <h4 style={{ fontSize: '1rem', color: 'var(--primary)', margin: '0 0 4px 0' }}>{bio.name}</h4>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 6px 0' }}>
                    <strong>Class:</strong> {bio.class} | <strong>Target:</strong> {bio.targetProtein} ({bio.disease})
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>{bio.description}</p>
                </div>
                <div style={{ display: 'flex', gap: '12px', flexShrink: 0 }}>
                  <button 
                    onClick={() => handleSelectBiologic(bio)}
                    className="btn btn-secondary"
                    style={{ padding: '8px' }}
                  >
                    <Edit size={14} />
                  </button>
                  <button 
                    onClick={() => handleDeleteBiologic(bio.id)}
                    className="btn-logout"
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '8px', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* ==========================================
          TAB CONTENT: SCREENING MODELS (PROJECTS)
          ========================================== */}
      {activeTab === 'projects' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center' }}>
            <button 
              type="button" 
              onClick={() => handleSelectProject('new')}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>Register GNN Prediction Model Run</span>
            </button>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Active Screenings: {projects.length}</span>
          </div>

          {projectForm && (
            <div className="glass-panel" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', justify: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '24px' }}>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--primary)', margin: 0 }}>
                  {editingProjectId === 'new' ? 'Create Computational Screening Model Run' : `Modify Run: ${projectForm.name}`}
                </h3>
                <button type="button" onClick={() => { setEditingProjectId(null); setProjectForm(null); }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={18} /></button>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Model Project Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={projectForm.name || ''} 
                    onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Organism / Disease Scope</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={projectForm.disease || ''} 
                    onChange={(e) => setProjectForm({ ...projectForm, disease: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid-3" style={{ gap: '16px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">UniProt ID Reference</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={projectForm.uniprotId || ''} 
                    onChange={(e) => setProjectForm({ ...projectForm, uniprotId: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Model Pipeline Status</label>
                  <select 
                    className="form-input"
                    value={projectForm.status || 'Pending'} 
                    onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
                    style={{ background: 'var(--bg-darker)', color: 'var(--text-primary)' }}
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Avg pLDDT Score</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={projectForm.avgPlddt ?? 80.0} 
                    onChange={(e) => setProjectForm({ ...projectForm, avgPlddt: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: '20px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Spatial pLDDT Cutoff Threshold</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={projectForm.plddtThreshold ?? 75} 
                    onChange={(e) => setProjectForm({ ...projectForm, plddtThreshold: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Scope Description</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={projectForm.description || ''} 
                    onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                  />
                </div>
              </div>

              {/* Pockets Found Array Editor */}
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', background: 'rgba(0,0,0,0.15)', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <label className="form-label" style={{ margin: 0 }}>Identified Stable Pockets</label>
                  <button 
                    type="button"
                    onClick={() => {
                      const pocketsFound = [...(projectForm.pocketsFound || [])];
                      pocketsFound.push({ id: 'pkt-' + Date.now(), volume: 500, confidence: 80.0, residueCount: 15, status: 'High Confidence' });
                      setProjectForm({ ...projectForm, pocketsFound });
                    }}
                    className="btn btn-secondary" 
                    style={{ padding: '4px 10px', borderRadius: '4px', fontSize: '0.75rem' }}
                  >
                    <Plus size={12} />
                    <span>Add Pocket</span>
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {projectForm.pocketsFound?.map((pkt, pIdx) => (
                    <div key={pIdx} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Pocket ID"
                        value={pkt.id || ''} 
                        onChange={(e) => {
                          const pockets = [...projectForm.pocketsFound];
                          pockets[pIdx].id = e.target.value;
                          setProjectForm({ ...projectForm, pocketsFound: pockets });
                        }}
                      />
                      <input 
                        type="number" 
                        className="form-input" 
                        placeholder="Volume A3"
                        value={pkt.volume ?? 0} 
                        onChange={(e) => {
                          const pockets = [...projectForm.pocketsFound];
                          pockets[pIdx].volume = parseInt(e.target.value) || 0;
                          setProjectForm({ ...projectForm, pocketsFound: pockets });
                        }}
                      />
                      <input 
                        type="number" 
                        className="form-input" 
                        placeholder="Confidence"
                        value={pkt.confidence ?? 0} 
                        onChange={(e) => {
                          const pockets = [...projectForm.pocketsFound];
                          pockets[pIdx].confidence = parseFloat(e.target.value) || 0;
                          setProjectForm({ ...projectForm, pocketsFound: pockets });
                        }}
                      />
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Status Label"
                        value={pkt.status || ''} 
                        onChange={(e) => {
                          const pockets = [...projectForm.pocketsFound];
                          pockets[pIdx].status = e.target.value;
                          setProjectForm({ ...projectForm, pocketsFound: pockets });
                        }}
                      />
                      <button 
                        type="button" 
                        onClick={() => {
                          const pockets = projectForm.pocketsFound.filter((_, i) => i !== pIdx);
                          setProjectForm({ ...projectForm, pocketsFound: pockets });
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

              {/* Candidates array editor */}
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', background: 'rgba(0,0,0,0.15)', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <label className="form-label" style={{ margin: 0 }}>Predicted Molecular Candidates</label>
                  <button 
                    type="button"
                    onClick={() => {
                      const candidates = [...(projectForm.candidates || [])];
                      candidates.push({ rank: candidates.length + 1, id: 'CHEMBL' + Math.floor(Math.random() * 800000 + 100000), affinity: 7.0, safety: 'High', toxicity: 'None', status: 'Candidate' });
                      setProjectForm({ ...projectForm, candidates });
                    }}
                    className="btn btn-secondary" 
                    style={{ padding: '4px 10px', borderRadius: '4px', fontSize: '0.75rem' }}
                  >
                    <Plus size={12} />
                    <span>Add Candidate</span>
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {projectForm.candidates?.map((cand, cIdx) => (
                    <div key={cIdx} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '600' }}>Rank #{cIdx+1}</span>
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Compound ID"
                        value={cand.id || ''} 
                        onChange={(e) => {
                          const list = [...projectForm.candidates];
                          list[cIdx].id = e.target.value;
                          setProjectForm({ ...projectForm, candidates: list });
                        }}
                      />
                      <input 
                        type="number" 
                        step="0.1" 
                        className="form-input" 
                        placeholder="Affinity pKd"
                        value={cand.affinity ?? 0.0} 
                        onChange={(e) => {
                          const list = [...projectForm.candidates];
                          list[cIdx].affinity = parseFloat(e.target.value) || 0;
                          setProjectForm({ ...projectForm, candidates: list });
                        }}
                      />
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Toxicity"
                        value={cand.toxicity || ''} 
                        onChange={(e) => {
                          const list = [...projectForm.candidates];
                          list[cIdx].toxicity = e.target.value;
                          setProjectForm({ ...projectForm, candidates: list });
                        }}
                      />
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Status Badge"
                        value={cand.status || ''} 
                        onChange={(e) => {
                          const list = [...projectForm.candidates];
                          list[cIdx].status = e.target.value;
                          setProjectForm({ ...projectForm, candidates: list });
                        }}
                      />
                      <button 
                        type="button" 
                        onClick={() => {
                          const list = projectForm.candidates.filter((_, i) => i !== cIdx).map((cand, i) => ({ ...cand, rank: i + 1 }));
                          setProjectForm({ ...projectForm, candidates: list });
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

              <div style={{ display: 'flex', justify: 'flex-end', gap: '12px' }}>
                <button type="button" onClick={() => { setEditingProjectId(null); setProjectForm(null); }} className="btn btn-secondary">Cancel</button>
                <button 
                  onClick={handleSaveProject} 
                  className="btn btn-primary" 
                  disabled={saving}
                >
                  {saving ? <Loader className="animate-spin" size={16} /> : <Save size={16} />}
                  <span>Publish Run Details to Firebase</span>
                </button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {projects.map((proj) => (
              <div 
                key={proj.id} 
                style={{ 
                  display: 'flex', 
                  justify: 'space-between', 
                  alignItems: 'center', 
                  background: 'var(--bg-card)', 
                  padding: '20px', 
                  borderRadius: '8px', 
                  border: '1px solid var(--border-color)',
                  transition: 'all 0.2s'
                }}
              >
                <div>
                  <h4 style={{ fontSize: '1rem', color: 'var(--primary)', margin: '0 0 4px 0' }}>{proj.name}</h4>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 6px 0' }}>
                    <strong>UniProt ID:</strong> {proj.uniprotId} | <strong>Disease:</strong> {proj.disease} | <strong>Status:</strong> {proj.status}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                    <strong>Avg pLDDT:</strong> {proj.avgPlddt}% | <strong>Pockets Found:</strong> {proj.pocketsFound?.length || 0} | <strong>Candidates registered:</strong> {proj.candidates?.length || 0}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '12px', flexShrink: 0 }}>
                  <button 
                    onClick={() => handleSelectProject(proj)}
                    className="btn btn-secondary"
                    style={{ padding: '8px' }}
                  >
                    <Edit size={14} />
                  </button>
                  <button 
                    onClick={() => handleDeleteProject(proj.id)}
                    className="btn-logout"
                    style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--plddt-very-low)', padding: '8px', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}
    </div>
  );
};

export default DomainAdmin;
