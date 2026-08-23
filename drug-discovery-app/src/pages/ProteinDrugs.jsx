import React, { useState, useEffect } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { getProteinDrugs, reseedProteinDrugs } from '../services/firebaseDb';
import { 
  Search, Filter, ShieldCheck, 
  ExternalLink, FileText, ChevronDown, ChevronUp, Loader, BookOpen 
} from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const ProteinDrugs = () => {
  const [drugs, setDrugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('All');
  const [expandedDrugId, setExpandedDrugId] = useState(null);

  const fetchDrugs = () => {
    setLoading(true);
    getProteinDrugs()
      .then((data) => {
        setDrugs(data);
      })
      .catch((e) => {
        console.error('Failed to load protein drugs reference database from Firebase', e);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchDrugs();
  }, []);

  const handleSync = async () => {
    if (window.confirm("Are you sure you want to clear and re-sync the entire protein drugs database from the master registry? This will update all 78 protein drugs in your Firestore database.")) {
      setSyncing(true);
      try {
        await reseedProteinDrugs();
        alert("Success! The protein drugs database has been re-seeded in Firestore with all 78 entries.");
        fetchDrugs();
      } catch (e) {
        alert("Failed to sync database: " + e.message);
      } finally {
        setSyncing(false);
      }
    }
  };

  const toggleExpand = (id) => {
    if (expandedDrugId === id) {
      setExpandedDrugId(null);
    } else {
      setExpandedDrugId(id);
    }
  };

  // Get unique classes for dropdown
  const classesList = ['All', ...new Set(drugs.map(d => {
    if (d.class.includes('Monoclonal Antibody')) return 'Monoclonal Antibody';
    if (d.class.includes('Recombinant')) return 'Recombinant Hormone/Enzyme';
    return d.class;
  }))];

  // Filter drugs
  const filteredDrugs = drugs.filter(drug => {
    const matchesSearch = 
      drug.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      drug.brandName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      drug.disease.toLowerCase().includes(searchTerm.toLowerCase()) ||
      drug.targetProtein.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesClass = 
      selectedClass === 'All' ||
      (selectedClass === 'Monoclonal Antibody' && drug.class.includes('Monoclonal Antibody')) ||
      (selectedClass === 'Recombinant Hormone/Enzyme' && drug.class.includes('Recombinant')) ||
      drug.class === selectedClass;

    return matchesSearch && matchesClass;
  });

  if (loading) {
    return (
      <div className="platform-container" style={{ padding: '24px' }}>
        <FirebaseStatus />
        <div className="page-header">
          <div className="page-title">
            <h1>Therapeutic Protein Drugs Directory</h1>
            <p>Comprehensive reference database of FDA-approved protein therapeutics and biologics.</p>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-teal" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Connecting to Firebase Biologics Registry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="platform-container" style={{ padding: '0 0 48px 0' }}>
      <FirebaseStatus />

      {/* Page Header */}
      <div className="page-header" style={{ marginBottom: '32px' }}>
        <div className="page-title">
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f8fafc', marginBottom: '6px' }}>
            🧬 Therapeutic Protein Drugs Directory
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem' }}>
            Explore FDA-approved protein drugs, therapeutic antibodies, and recombinant enzymes mapped by their target receptors and disease indications.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <ThemeSelector />
          <button 
            className="btn btn-primary" 
            onClick={handleSync}
            disabled={syncing}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            {syncing ? <Loader className="animate-spin" size={16} /> : <BookOpen size={16} />}
            <span>{syncing ? 'Syncing...' : 'Re-sync database (78 drugs)'}</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(13,17,39,0.7)' }}>
          <div style={{ background: 'rgba(0, 242, 254, 0.1)', color: '#00f2fe', padding: '12px', borderRadius: '12px' }}>
            <BookOpen size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: '700', color: '#f8fafc', lineHeight: 1.1 }}>{drugs.length}</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>Approved Biologics Cataloged</p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(13,17,39,0.7)' }}>
          <div style={{ background: 'rgba(127, 0, 255, 0.1)', color: '#a5f3fc', padding: '12px', borderRadius: '12px' }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: '700', color: '#f8fafc', lineHeight: 1.1 }}>
              {new Set(drugs.map(d => d.disease)).size}
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '4px' }}>Target Diseases Covered</p>
          </div>
        </div>
      </div>

      {/* Search and Filter Toolbar */}
      <div className="glass-panel" style={{ padding: '16px', display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '28px', flexWrap: 'wrap', background: 'rgba(13,17,39,0.75)' }}>
        <div style={{ position: 'relative', flexGrow: 1, minWidth: '260px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input 
            type="text" 
            placeholder="Search by drug name, disease, receptor, or class..." 
            className="form-input" 
            style={{ paddingLeft: '44px', width: '100%', boxSizing: 'border-box' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '0.85rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} />
            Class:
          </span>
          <select 
            className="form-select" 
            style={{ width: '220px', padding: '8px 32px 8px 16px', cursor: 'pointer' }}
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            {classesList.map((c, i) => (
              <option key={i} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Protein Drugs Directory List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filteredDrugs.length === 0 ? (
          <div className="glass-panel" style={{ padding: '48px', textAlign: 'center' }}>
            <FileText size={40} style={{ color: '#64748b', marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px', color: '#f8fafc' }}>No Matching Biologics Found</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Try adjusting your search filters or matching keys.</p>
          </div>
        ) : (
          filteredDrugs.map((drug) => {
            const isExpanded = expandedDrugId === drug.id;
            return (
              <div 
                key={drug.id} 
                className="glass-panel" 
                style={{ 
                  padding: '24px', 
                  background: isExpanded ? 'rgba(13,17,39,0.9)' : 'rgba(13,17,39,0.7)',
                  border: isExpanded ? '1px solid rgba(0, 242, 254, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
                  transition: 'all 0.2s ease',
                  cursor: 'pointer'
                }}
                onClick={() => toggleExpand(drug.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                  <div style={{ flexGrow: 1 }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      <span className="badge badge-teal" style={{ fontSize: '0.72rem' }}>{drug.class}</span>
                      <span className="badge badge-purple" style={{ fontSize: '0.72rem' }}>{drug.disease}</span>
                    </div>

                    <h3 style={{ fontSize: '1.2rem', fontWeight: '700', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {drug.name}
                      <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: 'normal' }}>
                        ({drug.brandName})
                      </span>
                    </h3>
                  </div>

                  <button 
                    style={{ background: 'none', border: 'none', color: '#00f2fe', cursor: 'pointer', padding: '4px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(drug.id);
                    }}
                  >
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '24px', marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '14px', fontSize: '0.85rem' }}>
                  <div>
                    <span style={{ color: '#64748b', fontWeight: '600' }}>Clinical Target: </span>
                    <span style={{ color: '#00f2fe', fontFamily: 'monospace' }}>{drug.targetProtein}</span>
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ marginTop: '16px', background: 'rgba(0,0,0,0.2)', padding: '16px', borderRadius: '8px', borderLeft: '3px solid #7f00ff' }}>
                    <h4 style={{ fontSize: '0.88rem', fontWeight: '700', color: '#f8fafc', marginBottom: '8px' }}>Mechanism of Action</h4>
                    <p style={{ color: '#94a3b8', fontSize: '0.84rem', lineHeight: '1.6', marginBottom: '16px' }}>
                      {drug.description}
                    </p>

                    {/* Information Source Citation block */}
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: '#64748b' }}>
                      <ExternalLink size={12} />
                      <span><strong>Information Source:</strong> {drug.source}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ProteinDrugs;
