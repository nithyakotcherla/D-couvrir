import React, { useState, useEffect } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { getDiseases } from '../services/firebaseDb';
import { Microscope, Dna, Info, ExternalLink, Beaker, History, Loader, Star, GitFork, Circle, ArrowLeft } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const Platform = () => {
  const [diseasesData, setDiseasesData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Sidebar Filtering states
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeTarget, setActiveTarget] = useState('All');
  
  // Detail page navigation state
  const [selectedDiseaseId, setSelectedDiseaseId] = useState(null);

  // Load disease platform data from Firestore (with local simulated fallback)
  useEffect(() => {
    setLoading(true);
    getDiseases()
      .then((data) => {
        setDiseasesData(data);
      })
      .catch((e) => {
        console.error('Failed to load diseases reference', e);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading || !diseasesData) {
    return (
      <div className="platform-container">
        <FirebaseStatus />
        <div className="page-header">
          <div className="page-title">
            <h1>Neglected Tropical Diseases Platform</h1>
            <p>Structural profile sheets, AlphaFold target directories, and gold-standard therapeutic drugs.</p>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-teal" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Retrieving biological profiles from Database...</p>
        </div>
      </div>
    );
  }

  // Filter diseases based on left sidebar options
  const filteredDiseasesList = Object.values(diseasesData).filter(d => {
    // 1. Filter by category
    const matchesCategory = 
      activeCategory === 'All' ||
      (activeCategory === 'Trypanosoma' && d.ScientificName?.includes('Trypanosoma') || d.pathogen.includes('Trypanosoma')) ||
      (activeCategory === 'Leishmania' && d.ScientificName?.includes('Leishmania') || d.pathogen.includes('Leishmania'));
    
    // 2. Filter by target protein
    const matchesTarget = 
      activeTarget === 'All' ||
      d.targets.some(t => t.name.toLowerCase().includes(activeTarget.toLowerCase()));

    return matchesCategory && matchesTarget;
  });

  // If a disease is selected, render its dedicated details page!
  if (selectedDiseaseId && diseasesData[selectedDiseaseId]) {
    const selectedDisease = diseasesData[selectedDiseaseId];

    return (
      <div className="platform-container">
        <FirebaseStatus />

        {/* Back Button & Header */}
        <div style={{ marginBottom: '24px' }}>
          <button 
            onClick={() => setSelectedDiseaseId(null)}
            className="btn btn-secondary"
            style={{ padding: '8px 16px', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '16px' }}
          >
            <ArrowLeft size={16} />
            <span>Back to Repositories</span>
          </button>
          
          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <span className="badge badge-teal">{selectedDisease.scientificName || selectedDisease.name}</span>
            <span className="badge badge-success">Target Verified</span>
          </div>

          <h1 style={{ 
            fontSize: '2rem', 
            fontWeight: '700', 
            background: 'linear-gradient(to right, #ffffff, #a5f3fc)', 
            WebkitBackgroundClip: 'text', 
            WebkitTextFillColor: 'transparent',
            fontFamily: 'var(--font-mono)'
          }}>
            {selectedDisease.id === 'chagas' ? 'trypanosoma/cruzi-chagas-disease' : 
             selectedDisease.id === 'leishmaniasis' ? 'leishmania/donovani-leishmaniasis' : 
             'trypanosoma/brucei-sleeping-sickness'}
          </h1>
        </div>

        {/* Details Sub-Page Split Grid */}
        <div className="grid-3" style={{ gridTemplateColumns: '2fr 1.1fr', gap: '32px', alignItems: 'start' }}>
          
          {/* Left Area: Disease Details, Targets & History */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            
            {/* Pathological Info */}
            <div className="glass-panel" style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Info size={18} className="text-teal" />
                <span>Pathological Profile</span>
              </h2>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div>
                  <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Pathogen Agent</span>
                  <p style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{selectedDisease.pathogen}</p>
                </div>
                <div>
                  <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Insect Vector</span>
                  <p style={{ color: 'var(--text-secondary)' }}>{selectedDisease.vector}</p>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Transmission Route</span>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{selectedDisease.transmission}</p>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Global Health Impact</span>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{selectedDisease.globalImpact}</p>
                </div>
              </div>
            </div>

            {/* Target Proteins Directory */}
            <div className="glass-panel" style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Dna size={18} className="text-teal" />
                <span>Target Pathogen Proteins (AlphaFold DB)</span>
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {selectedDisease.targets.map((tgt) => (
                  <div key={tgt.uniprot} className="target-item glass-panel" style={{ padding: '16px', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.01)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '4px' }}>{tgt.name}</h3>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '8px' }}>{tgt.function}</p>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Average pLDDT structure confidence: <strong>{tgt.avgPlddt}%</strong></span>
                    </div>
                    <a 
                      href={`https://alphafold.ebi.ac.uk/entry/${tgt.uniprot}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="badge badge-teal"
                      style={{ gap: '6px', fontSize: '0.7rem', padding: '6px 12px' }}
                    >
                      <span>AlphaFold: {tgt.uniprot}</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Drug Discovery & Investigator History (Full Width) */}
            <div className="glass-panel" style={{ padding: '32px' }}>
              <h2 style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <History size={18} className="text-teal" />
                <span>Drug Discovery & Investigator History</span>
              </h2>
              
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
                Chronological registry of efforts to find active therapeutics, showing comparative clinical effectiveness.
              </p>

              <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '12px', width: '200px' }}>Investigator / Study</th>
                      <th style={{ padding: '12px' }}>Compound Evaluated</th>
                      <th style={{ padding: '12px', width: '140px' }}>Effectiveness</th>
                      <th style={{ padding: '12px' }}>Clinical Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDisease.history.map((hist, idx) => (
                      <tr key={idx} style={{ 
                        borderBottom: '1px solid rgba(255,255,255,0.03)',
                        background: hist.status.includes('Gold-Standard') || hist.status.includes('Validated') 
                          ? 'rgba(0, 242, 254, 0.02)' 
                          : 'transparent'
                      }}>
                        <td style={{ padding: '12px', fontWeight: '600' }}>{hist.investigator}</td>
                        <td style={{ padding: '12px' }}>
                          <div style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{hist.compound}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>{hist.notes}</div>
                        </td>
                        <td style={{ padding: '12px', fontWeight: '700' }}>
                          <span style={{ 
                            color: hist.effectiveness.includes('High') || hist.effectiveness.includes('Superior') 
                              ? 'var(--plddt-very-high)' 
                              : hist.effectiveness.includes('Mod') 
                                ? 'var(--plddt-confident)' 
                                : 'var(--plddt-very-low)'
                          }}>
                            {hist.effectiveness}
                          </span>
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span className={`badge ${
                            hist.status.includes('Gold-Standard') ? 'badge-teal' :
                            hist.status.includes('Validated') ? 'badge-purple' :
                            hist.status.includes('Approved') ? 'badge-success' : 'badge-danger'
                          }`} style={{ fontSize: '0.65rem' }}>
                            {hist.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          {/* Right Area: Featured Drug Card */}
          <div className="glass-panel" style={{ padding: '32px', position: 'sticky', top: '24px' }}>
            <div style={{ display: 'inline-flex', background: 'rgba(0, 242, 254, 0.1)', color: 'var(--primary)', padding: '8px', borderRadius: '8px', marginBottom: '16px' }}>
              <Beaker size={24} />
            </div>
            
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '4px' }}>{selectedDisease.topDrug.name}</h2>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              Formula: {selectedDisease.topDrug.formula} | MW: {selectedDisease.topDrug.molecularWeight}
            </p>

            {/* Molecule SVG */}
            <div className="glass-panel" style={{ background: 'rgba(0,0,0,0.25)', padding: '16px', borderRadius: '12px', marginBottom: '24px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <svg 
                viewBox="0 0 200 120" 
                className="molecule-svg" 
                style={{ width: '100%', height: '100%', maxHeight: '160px' }}
                dangerouslySetInnerHTML={{ __html: selectedDisease.svgMarkup }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.85rem' }}>
              <div>
                <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Mechanism of Action</span>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>{selectedDisease.topDrug.mechanism}</p>
              </div>

              <div>
                <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem' }}>Predicted Binding Affinity</span>
                <p style={{ color: 'var(--primary)', fontWeight: '600' }}>{selectedDisease.topDrug.dockingAffinity}</p>
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <span className="form-label" style={{ marginBottom: '2px', fontSize: '0.75rem', color: 'var(--plddt-very-low)' }}>Clinical Side Effects</span>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{selectedDisease.topDrug.sideEffects}</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    );
  }

  // Otherwise, render the Main Searchable Repositories List View (Hiding Right Details Panel)
  return (
    <div className="platform-container">
      <FirebaseStatus />

      {/* Page Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Neglected Tropical Diseases Repository</h1>
          <p>Searchable registry of pathogen targets, clinical therapeutics, and historical discovery logs.</p>
        </div>
        <ThemeSelector />
      </div>

      {/* Two-Column GitHub Directory (Right Panel Removed) */}
      <div className="github-layout" style={{ gridTemplateColumns: '240px 1fr' }}>
        
        {/* LEFT COLUMN: Sidebar Filters */}
        <aside className="github-sidebar">
          
          {/* Categories */}
          <div className="github-filter-section">
            <h4 className="github-filter-title">Filter by</h4>
            <ul className="github-filter-list">
              <li 
                className={`github-filter-item ${activeCategory === 'All' ? 'active' : ''}`}
                onClick={() => { setActiveCategory('All'); setActiveTarget('All'); }}
              >
                <span>Repositories</span>
                <span className="github-filter-count">3</span>
              </li>
              <li 
                className={`github-filter-item ${activeCategory === 'Trypanosoma' ? 'active' : ''}`}
                onClick={() => { setActiveCategory('Trypanosoma'); setActiveTarget('All'); }}
              >
                <span>Trypanosoma genus</span>
                <span className="github-filter-count">2</span>
              </li>
              <li 
                className={`github-filter-item ${activeCategory === 'Leishmania' ? 'active' : ''}`}
                onClick={() => { setActiveCategory('Leishmania'); setActiveTarget('All'); }}
              >
                <span>Leishmania genus</span>
                <span className="github-filter-count">1</span>
              </li>
            </ul>
          </div>

          {/* Target Proteins (Languages) */}
          <div className="github-filter-section">
            <h4 className="github-filter-title">Target Proteins</h4>
            <ul className="github-filter-list">
              <li 
                className={`github-filter-item ${activeTarget === 'All' ? 'active' : ''}`}
                onClick={() => setActiveTarget('All')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Circle size={10} fill="var(--text-muted)" stroke="none" />
                  <span>All Targets</span>
                </div>
              </li>
              <li 
                className={`github-filter-item ${activeTarget === 'Cruzipain' ? 'active' : ''}`}
                onClick={() => setActiveTarget('Cruzipain')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Circle size={10} fill="#58a6ff" stroke="none" />
                  <span>Cruzipain</span>
                </div>
              </li>
              <li 
                className={`github-filter-item ${activeTarget === 'Reductase' ? 'active' : ''}`}
                onClick={() => setActiveTarget('Reductase')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Circle size={10} fill="#2ea043" stroke="none" />
                  <span>Reductase</span>
                </div>
              </li>
              <li 
                className={`github-filter-item ${activeTarget === 'Decarboxylase' ? 'active' : ''}`}
                onClick={() => setActiveTarget('Decarboxylase')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Circle size={10} fill="#bc8cff" stroke="none" />
                  <span>Decarboxylase</span>
                </div>
              </li>
            </ul>
          </div>

        </aside>

        {/* RIGHT COLUMN (Stretched): Repository Cards List */}
        <section className="github-results">
          <div className="github-results-header">
            {filteredDiseasesList.length} results
          </div>

          {filteredDiseasesList.map((d) => (
            <div 
              key={d.id}
              className="github-repo-card"
              onClick={() => setSelectedDiseaseId(d.id)}
            >
              {/* Repository Title */}
              <h3 className="github-repo-title">
                <Microscope size={16} />
                <span>
                  {d.id === 'chagas' ? 'trypanosoma/cruzi-chagas-disease' : 
                   d.id === 'leishmaniasis' ? 'leishmania/donovani-leishmaniasis' : 
                   'trypanosoma/brucei-sleeping-sickness'}
                </span>
              </h3>

              {/* Description */}
              <p className="github-repo-desc">
                <strong>Agent:</strong> {d.pathogen} | <strong>Vector:</strong> {d.vector}
                <br />
                {d.transmission}
              </p>

              {/* Badges */}
              <div className="github-repo-tags">
                <span className="github-repo-tag">
                  {d.id === 'chagas' ? 'cysteine-protease' : 
                   d.id === 'leishmaniasis' ? 'redox-active' : 'homodimer-interface'}
                </span>
                <span className="github-repo-tag">vector-borne</span>
                <span className="github-repo-tag">
                  {d.id === 'chagas' ? 'cardiac-impact' : 
                   d.id === 'leishmaniasis' ? 'visceral-kala-azar' : 'central-nervous-system'}
                </span>
              </div>

              {/* Footer row */}
              <div className="github-repo-footer">
                <div className="github-repo-footer-item">
                  <span className="github-lang-dot" style={{ 
                    background: d.id === 'chagas' ? '#58a6ff' : 
                                d.id === 'leishmaniasis' ? '#2ea043' : '#bc8cff' 
                  }}></span>
                  <span>{d.topDrug.name}</span>
                </div>

                <div className="github-repo-footer-item">
                  <Star size={12} className="github-star-icon" fill="#e3b341" />
                  <span>{d.topDrug.dockingAffinity.split(' ')[0]} pKd</span>
                </div>

                <div className="github-repo-footer-item">
                  <GitFork size={12} />
                  <span>{d.targets.length} targets</span>
                </div>

                <span style={{ marginLeft: 'auto', opacity: 0.8 }} className={`badge ${
                  d.id === 'chagas' ? 'badge-teal' : d.id === 'leishmaniasis' ? 'badge-purple' : 'badge-warning'
                }`}>
                  {d.id === 'chagas' ? 'Gold-Standard' : d.id === 'leishmaniasis' ? 'First Oral' : 'All-In-One Oral'}
                </span>
              </div>
            </div>
          ))}
        </section>

      </div>
    </div>
  );
};

export default Platform;
