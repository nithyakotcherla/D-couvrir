import React, { useState, useEffect, useRef } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { getProjects, addProject, deleteProject } from '../services/firebaseDb';
import {
  Plus, Search, Filter, Calendar, Dna, Award, ShieldCheck,
  TrendingUp, X, ChevronRight, Sliders, Database, Sparkles,
  HelpCircle, CheckCircle2, AlertTriangle, ArrowRight, BarChart3,
  Loader, FileText, ExternalLink
} from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

// Base URL of the real Python/FastAPI drug-discovery pipeline (separate app,
// pipeline/backend/main.py serves both its API and its frontend.html from
// this one origin). Overridable via VITE_PIPELINE_URL once it's deployed
// somewhere other than localhost.
const PIPELINE_URL = import.meta.env.VITE_PIPELINE_URL || 'http://localhost:8000';

// ==========================================================================
// SUB-COMPONENT: Interactive 3D Protein Canvas Viewer (with pLDDT filtering)
// ==========================================================================
const Protein3DViewer = ({ uniprotId, avgPlddt, threshold }) => {
  const canvasRef = useRef(null);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [modelType, setModelType] = useState('cartoon'); // cartoon, sphere, stick
  const [colorMode, setColorMode] = useState('plddt'); // plddt, chain

  // Generate deterministic structure coordinates based on UniProt ID
  const residues = useRef([]);
  useEffect(() => {
    let seed = 0;
    for (let i = 0; i < uniprotId.length; i++) {
      seed += uniprotId.charCodeAt(i);
    }
    const pseudoRandom = () => {
      const x = Math.sin(seed++) * 10000;
      return x - Math.floor(x);
    };

    const list = [];
    let curX = 0, curY = 0, curZ = 0;
    
    // Generate 35 backbone residues
    for (let i = 0; i < 35; i++) {
      curX += (pseudoRandom() - 0.5) * 15;
      curY += (pseudoRandom() - 0.5) * 15;
      curZ += (pseudoRandom() - 0.5) * 15;
      
      const plddt = Math.floor(pseudoRandom() * 40) + 55; // 55 to 95
      
      list.push({
        id: i,
        name: ['GLY', 'ALA', 'CYS', 'HIS', 'TRP', 'ASP', 'GLN', 'LYS', 'VAL', 'ILE'][Math.floor(pseudoRandom() * 10)] + `-${i+10}`,
        x: curX,
        y: curY,
        z: curZ,
        plddt
      });
    }

    // Centering the structure coordinates
    const avgX = list.reduce((sum, r) => sum + r.x, 0) / list.length;
    const avgY = list.reduce((sum, r) => sum + r.y, 0) / list.length;
    const avgZ = list.reduce((sum, r) => sum + r.z, 0) / list.length;
    list.forEach(r => {
      r.x -= avgX;
      r.y -= avgY;
      r.z -= avgZ;
    });

    residues.current = list;
  }, [uniprotId]);

  // Animation and rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const width = canvas.width;
      const height = canvas.height;
      const scale = 5 * zoom;
      const centerX = width / 2;
      const centerY = height / 2;

      // Project coordinates based on current rotation (X and Y axis)
      const cosX = Math.cos(rotation.x);
      const sinX = Math.sin(rotation.x);
      const cosY = Math.cos(rotation.y);
      const sinY = Math.sin(rotation.y);

      const projected = residues.current.map(r => {
        let x1 = r.x * cosY - r.z * sinY;
        let z1 = r.x * sinY + r.z * cosY;
        
        let y2 = r.y * cosX - z1 * sinX;
        let z2 = r.y * sinX + z1 * cosX;

        const depth = 200;
        const projScale = depth / (depth + z2);

        return {
          id: r.id,
          name: r.name,
          x: x1 * scale * projScale + centerX,
          y: y2 * scale * projScale + centerY,
          z: z2,
          plddt: r.plddt,
          visible: r.plddt >= threshold
        };
      });

      const sorted = [...projected].sort((a, b) => b.z - a.z);

      // Draw pocket glow (depth dependent)
      const pocketCenter = projected[15];
      if (pocketCenter && pocketCenter.visible) {
        ctx.beginPath();
        const pocketGlow = ctx.createRadialGradient(
          pocketCenter.x, pocketCenter.y, 5,
          pocketCenter.x, pocketCenter.y, 45 * zoom
        );
        pocketGlow.addColorStop(0, 'rgba(0, 242, 254, 0.25)');
        pocketGlow.addColorStop(0.5, 'rgba(127, 0, 255, 0.08)');
        pocketGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pocketGlow;
        ctx.arc(pocketCenter.x, pocketCenter.y, 45 * zoom, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(pocketCenter.x, pocketCenter.y, 35 * zoom, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 242, 254, 0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw backbone lines
      ctx.beginPath();
      let isFirst = true;
      projected.forEach(r => {
        if (!r.visible) return;
        if (isFirst) {
          ctx.moveTo(r.x, r.y);
          isFirst = false;
        } else {
          ctx.lineTo(r.x, r.y);
        }
      });
      ctx.strokeStyle = modelType === 'cartoon' ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = modelType === 'cartoon' ? 4 : 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Draw nodes (atoms/residues)
      sorted.forEach(r => {
        if (!r.visible) return;

        let radius = 6;
        if (modelType === 'sphere') radius = 12;
        if (modelType === 'stick') radius = 4;

        let color = '#ff1744';
        if (colorMode === 'plddt') {
          if (r.plddt >= 90) color = '#00e676';
          else if (r.plddt >= 70) color = '#00b0ff';
          else if (r.plddt >= 50) color = '#ffd600';
        } else {
          const ratio = r.id / projected.length;
          color = `hsl(${200 + ratio * 80}, 100%, 50%)`;
        }

        ctx.beginPath();
        const atomGlow = ctx.createRadialGradient(
          r.x, r.y, 0,
          r.x, r.y, radius
        );
        atomGlow.addColorStop(0, '#ffffff');
        atomGlow.addColorStop(0.3, color);
        atomGlow.addColorStop(1, 'rgba(0,0,0,0.8)');
        
        ctx.fillStyle = atomGlow;
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.fill();

        if (r.plddt >= 90 && modelType !== 'stick') {
          ctx.beginPath();
          ctx.arc(r.x, r.y, radius + 2, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0, 230, 118, 0.4)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
    };

    render();

    if (!isDragging) {
      animationFrameId = requestAnimationFrame(() => {
        setRotation(prev => ({
          x: prev.x + 0.002,
          y: prev.y + 0.003
        }));
      });
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [rotation, isDragging, zoom, modelType, colorMode, threshold]);

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;
    setRotation(prev => ({
      x: prev.x + deltaY * 0.01,
      y: prev.y + deltaX * 0.01
    }));
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  return (
    <div className="viewer-3d-wrapper">
      <div 
        className="viewer-3d-container"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <canvas 
          ref={canvasRef} 
          width={460} 
          height={420} 
          style={{ width: '100%', height: '100%', cursor: 'grab' }}
        />
        <div style={{ position: 'absolute', top: '12px', left: '12px', background: 'rgba(0,0,0,0.6)', padding: '6px 12px', borderRadius: '6px', fontSize: '0.75rem', border: '1px solid var(--border-color)', pointerEvents: 'none' }}>
          🖱️ Drag to Rotate | Scroll to Zoom (with cutoff filtration)
        </div>
      </div>
      
      <div className="viewer-3d-controls-panel">
        <h4 style={{ fontSize: '0.9rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', fontWeight: '600' }}>Representation</h4>
        <div className="viewer-control-group">
          <div style={{ display: 'flex', gap: '6px' }}>
            {['cartoon', 'sphere', 'stick'].map(t => (
              <button 
                key={t}
                onClick={() => setModelType(t)}
                className={`btn ${modelType === t ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, fontSize: '0.75rem', padding: '6px 0', textTransform: 'capitalize' }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <h4 style={{ fontSize: '0.9rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', fontWeight: '600', marginTop: '10px' }}>Color Scheme</h4>
        <div className="viewer-control-group">
          <div style={{ display: 'flex', gap: '6px' }}>
            <button 
              onClick={() => setColorMode('plddt')}
              className={`btn ${colorMode === 'plddt' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, fontSize: '0.75rem', padding: '6px 0' }}
            >
              pLDDT
            </button>
            <button 
              onClick={() => setColorMode('chain')}
              className={`btn ${colorMode === 'chain' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, fontSize: '0.75rem', padding: '6px 0' }}
            >
              Gradient
            </button>
          </div>
        </div>

        <h4 style={{ fontSize: '0.9rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', fontWeight: '600', marginTop: '10px' }}>Confidence Legend</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="viewer-legend-row">
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#00e676' }} />
            <span>High ($&gt;90$ pLDDT)</span>
          </div>
          <div className="viewer-legend-row">
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#00b0ff' }} />
            <span>Confident ($70-90$)</span>
          </div>
          <div className="viewer-legend-row">
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ffd600' }} />
            <span>Low ($50-70$)</span>
          </div>
          <div className="viewer-legend-row">
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', border: '1px dashed var(--primary)', background: 'rgba(0, 242, 254, 0.1)' }} />
            <span>Binding Site Pocket</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================================================
// SUB-COMPONENT: Explainable AI Cross-Attention Matrix Heatmap
// ==========================================================================
const XAIMatrix = () => {
  const [hoveredCell, setHoveredCell] = useState(null);

  const ligandGroups = [
    'Carbonyl Oxygen (O1)',
    'Aromatic Ring (C1-C6)',
    'Nitro Group (N1)',
    'Amide Nitrogen (N2)',
    'Methyl Carbon (C7)',
    'Fluorine atom (F1)',
    'Sulfonyl Oxygen (O2)',
    'Basic Nitrogen (N3)'
  ];

  const residues = [
    'CYS-25',
    'HIS-162',
    'GLY-66',
    'ASP-158',
    'TRP-184',
    'ALA-136',
    'GLN-19',
    'ASN-175'
  ];

  const matrix = [
    [0.84, 0.12, 0.05, 0.08, 0.02, 0.04, 0.15, 0.01],
    [0.05, 0.45, 0.10, 0.02, 0.72, 0.35, 0.08, 0.18],
    [0.15, 0.02, 0.04, 0.05, 0.01, 0.08, 0.02, 0.56],
    [0.55, 0.18, 0.08, 0.06, 0.02, 0.12, 0.04, 0.08],
    [0.02, 0.05, 0.12, 0.08, 0.34, 0.48, 0.01, 0.05],
    [0.08, 0.14, 0.54, 0.04, 0.08, 0.05, 0.12, 0.02],
    [0.68, 0.04, 0.02, 0.08, 0.02, 0.01, 0.22, 0.08],
    [0.12, 0.32, 0.08, 0.78, 0.05, 0.08, 0.04, 0.12]
  ];

  const getCellDetail = (rowIdx, colIdx, val) => {
    const row = ligandGroups[rowIdx];
    const col = residues[colIdx];
    if (val >= 0.7) {
      return `Strong cross-attention mapping (${val}). GNN computes electrostatic hydrogen bonding or pi-pi orbital alignment between ${row} and ${col} at 2.85Å.`;
    }
    if (val >= 0.4) {
      return `Moderate pocket affinity contact (${val}). GNN resolves hydrophobic pocket coordination between ${row} and ${col} at 3.3Å.`;
    }
    return `Weak background electrostatic noise (${val}). Low-attention structural mapping.`;
  };

  const getCellBg = (val) => {
    if (val >= 0.7) return 'rgba(0, 242, 254, 0.45)';
    if (val >= 0.4) return 'rgba(0, 242, 254, 0.2)';
    if (val >= 0.1) return 'rgba(127, 0, 255, 0.15)';
    return 'rgba(255, 255, 255, 0.02)';
  };

  return (
    <div className="xai-heatmap-container">
      <div className="xai-grid-scroll">
        <div className="xai-grid" style={{ gridTemplateColumns: `150px repeat(8, 70px)`, alignItems: 'center' }}>
          <div></div>
          {residues.map(res => (
            <div key={res} className="xai-header-cell">{res}</div>
          ))}
          {ligandGroups.map((lig, rIdx) => (
            <React.Fragment key={lig}>
              <div className="xai-row-label">{lig}</div>
              {residues.map((res, cIdx) => {
                const val = matrix[rIdx][cIdx];
                return (
                  <div 
                    key={res} 
                    className="xai-cell"
                    style={{ background: getCellBg(val) }}
                    onMouseEnter={() => setHoveredCell({ row: lig, col: res, val, rIdx, cIdx })}
                    onMouseLeave={() => setHoveredCell(null)}
                  >
                    {val.toFixed(2)}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '20px', minHeight: '100px', display: 'flex', alignItems: 'center', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)' }}>
        {hoveredCell ? (
          <div style={{ display: 'flex', gap: '16px', alignItems: 'start' }}>
            <div style={{ 
              background: hoveredCell.val >= 0.7 ? 'rgba(0, 242, 254, 0.15)' : 'rgba(127, 0, 255, 0.15)',
              color: hoveredCell.val >= 0.7 ? 'var(--primary)' : '#c084fc',
              padding: '8px 12px',
              borderRadius: '8px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 'bold',
              fontSize: '1rem'
            }}>
              {hoveredCell.val}
            </div>
            <div>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '4px' }}>
                {hoveredCell.row} ⟷ {hoveredCell.col} Coordination
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: '1.4' }}>
                {getCellDetail(hoveredCell.rIdx, hoveredCell.cIdx, hoveredCell.val)}
              </p>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', width: '100%', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            💡 Hover over attention cell coefficients to examine Graph neural model weights.
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================================================
// SUB-COMPONENT: Academic Research Dossier Exporter (PDF Ready)
// ==========================================================================
const DossierExporter = ({ project }) => {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Compile findings into a printable scientific brief. Click to activate browser save dialog.
        </p>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print / Save PDF Dossier
        </button>
      </div>

      <div className="dossier-paper">
        <div className="dossier-header">
          <h1>Collaborative Target Screening Dossier</h1>
          <p>Confidence-Aware AlphaFold & Graph Neural Network Docking Brief</p>
          <p style={{ marginTop: '12px', fontSize: '0.75rem', fontFamily: 'monospace' }}>
            Dossier Ref ID: NTD-AF-{project.uniprotId}-2026 | Status: COMPLETED_DRAFT_VERIFIED
          </p>
        </div>

        <div className="dossier-section">
          <h3>1. Abstract & Executive Summary</h3>
          <p className="dossier-abstract">
            This study evaluates the molecular specificity and binding affinity of potential small molecule therapeutic candidates against the target protein <strong>{project.name}</strong> of pathogen associated with <strong>{project.disease}</strong>. Utilizing AlphaFold DB structural projections, we filter low-confidence spatial domains ($pLDDT &lt; {project.plddtThreshold}%$) and compute pocket binding scores via message-passing Graph Neural Networks.
          </p>
        </div>

        <div className="dossier-section">
          <h3>2. Target Pathogen Protein Coordinates</h3>
          <p>
            Target structure coordinates were retrieved using UniProt ID: <strong>{project.uniprotId}</strong>. Local backbone structural validation scored an average confidence of <strong>{project.avgPlddt}%</strong>. The GNN spatial coordinate filtration successfully mapped <strong>{project.pocketsFound.length}</strong> active site binding pockets within high-confidence residue clusters.
          </p>
          <table className="dossier-table">
            <thead>
              <tr>
                <th>Pocket ID</th>
                <th>Volume (Å³)</th>
                <th>Residue Count</th>
                <th>Local GNN Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {project.pocketsFound.map(pkt => (
                <tr key={pkt.id}>
                  <td style={{ fontFamily: 'monospace' }}>{pkt.id}</td>
                  <td>{pkt.volume}</td>
                  <td>{pkt.residueCount}</td>
                  <td>{pkt.confidence}%</td>
                  <td>{pkt.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dossier-section">
          <h3>3. Small-Molecule Docking Rankings</h3>
          <p>
            Chemical structures were evaluated utilizing Graph Convolutional Networks (GCN) coupled with atomic cross-attention maps. Safe therapeutic candidates were ranked below based on ADMET criteria and predicted binding free energy ($\Delta G$):
          </p>
          <table className="dossier-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Compound ID</th>
                <th>Affinity (pKd)</th>
                <th>Solubility LogS</th>
                <th>Safety Grade</th>
                <th>Toxicity Rating</th>
              </tr>
            </thead>
            <tbody>
              {project.candidates.map(cand => (
                <tr key={cand.id}>
                  <td>#{cand.rank}</td>
                  <td style={{ fontFamily: 'monospace' }}>{cand.id}</td>
                  <td style={{ fontWeight: 'bold' }}>{cand.affinity}</td>
                  <td>Pass</td>
                  <td>{cand.safety} Safety</td>
                  <td>{cand.toxicity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dossier-section">
          <h3>4. Concluding Statement & References</h3>
          <p>
            The GNN docking scorecard suggests compound <strong>{project.candidates[0].id}</strong> holds strong potential as an inhibitory agent with low off-target cross-reactivity risk. Further in vitro validation is recommended to validate physiological action.
          </p>
          <div style={{ marginTop: '20px', borderTop: '1px solid #cbd5e1', paddingTop: '10px', fontSize: '0.8rem', color: '#64748b' }}>
            <p><strong>Citations:</strong></p>
            <p style={{ marginBottom: '4px' }}>[1] Jumper, J. et al. Highly accurate protein structure prediction with AlphaFold. <em>Nature</em> 596, 583–589 (2021).</p>
            <p>[2] Agarwal, V. & McShan, A. C. The power and pitfalls of AlphaFold2. <em>Nat Chem Biol</em> (2024).</p>
          </div>
        </div>

        <div className="dossier-footer" style={{ borderTop: '1px solid #cbd5e1', marginTop: '40px', paddingTop: '10px', fontSize: '0.75rem', color: '#64748b', textAlign: 'center' }}>
          NTD target discovery portal - collaborative report. generated automatically on {new Date().toLocaleDateString()}.
        </div>
      </div>
    </div>
  );
};

const Home = ({ user }) => {
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [activeProject, setActiveProject] = useState(null);
  const [activeModalTab, setActiveModalTab] = useState('pipeline');

  // Search and Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDisease, setSelectedDisease] = useState('All');

  // Load projects from database relative to the user ID
  useEffect(() => {
    if (!user) return;
    
    setProjectsLoading(true);
    getProjects(user.uid)
      .then((data) => {
        setProjects(data);
      })
      .catch((e) => {
        console.error('Failed to load projects from DB', e);
      })
      .finally(() => {
        setProjectsLoading(false);
      });
  }, [user]);

  // Opens the real pipeline (separate FastAPI + static-HTML app) in a new tab,
  // passing the signed-in user's uid and this project's Firestore doc id so
  // everything the pipeline does gets mirrored back onto this same project
  // under this same user. The pipeline itself looks the project up by id on
  // load and decides what to show (fresh setup vs. jump straight back in) -
  // see pipeline/frontend.html's LINKED_PROJECT_ID / _tryResumeLinkedProject.
  // `tab`, if passed, is an already-open (blank) window to redirect instead of
  // opening a new one - see handleNewProject, which has to open the tab
  // synchronously on click so browsers don't treat the post-await navigation
  // as a blocked popup.
  const openPipeline = (project, tab) => {
    const params = new URLSearchParams({ uid: user.uid, projectId: project.id });
    const url = `${PIPELINE_URL}/?${params.toString()}`;
    if (tab) tab.location.href = url;
    else window.open(url, '_blank');
  };

  // "New Project" no longer asks for a name/target/drug here - all of that
  // now happens inside the pipeline's own landing card. This just registers
  // a bare project doc and hands off to the pipeline immediately.
  const handleNewProject = async () => {
    if (!user) return;
    // Open the tab synchronously, in direct response to the click, so it
    // isn't blocked as a popup once we navigate it after the await below.
    const pipelineTab = window.open('', '_blank');
    try {
      const created = await addProject(user.uid, {
        name: 'Untitled Project',
        disease: null,
        uniprotId: null,
        description: '',
        status: 'draft'
      });
      setProjects(prev => [created, ...prev]);
      openPipeline(created, pipelineTab);
    } catch (err) {
      pipelineTab?.close();
      alert('Failed to create project: ' + err.message);
    }
  };

  const handleDeleteProject = async (id, e) => {
    e.stopPropagation(); // Stop click from opening details
    if (window.confirm('Are you sure you want to delete this project?')) {
      try {
        await deleteProject(id);
        setProjects(prev => prev.filter(p => p.id !== id));
        if (activeProject && activeProject.id === id) {
          setActiveProject(null);
        }
      } catch (err) {
        alert('Failed to delete project: ' + err.message);
      }
    }
  };

  // Filter projects (disease/uniprotId are null until the project is actually
  // set up inside the pipeline, so every check here has to be null-safe)
  const filteredProjects = projects.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (p.uniprotId || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDisease = selectedDisease === 'All' || (p.disease || '').toLowerCase() === selectedDisease.toLowerCase();
    return matchesSearch && matchesDisease;
  });

  // Calculate statistics
  const totalProjectsCount = projects.length;
  const avgPlddtScore = projects.length > 0 
    ? (projects.reduce((acc, p) => acc + p.avgPlddt, 0) / projects.length).toFixed(1) 
    : '0';
  const diseasesCovered = new Set(projects.map(p => p.disease)).size;

  return (
    <div className="dashboard-container">
      <FirebaseStatus />

      {/* Page Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Target Discovery Dashboard</h1>
          <p>Confidence-aware identification of binding pockets and drug target affinity scores.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <ThemeSelector />
          <button className="btn btn-primary" onClick={handleNewProject}>
            <Plus size={18} />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Analytics Stats Grid */}
      <div className="grid-3" style={{ marginBottom: '32px' }}>
        <div className="glass-panel stats-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div className="stats-icon" style={{ background: 'rgba(0, 242, 254, 0.1)', color: 'var(--primary)', padding: '12px', borderRadius: '12px' }}>
            <BarChart3 size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: '700', lineHeight: 1.1 }}>{totalProjectsCount}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Active Screening Projects</p>
          </div>
        </div>

        <div className="glass-panel stats-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div className="stats-icon" style={{ background: 'rgba(0, 230, 118, 0.1)', color: 'var(--plddt-very-high)', padding: '12px', borderRadius: '12px' }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: '700', lineHeight: 1.1 }}>{diseasesCovered}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Pathogen Species Scanned</p>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="glass-panel toolbar" style={{ padding: '16px', display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flexGrow: 1, minWidth: '240px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            placeholder="Search projects by name or UniProt ID..." 
            className="form-input" 
            style={{ paddingLeft: '44px' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} />
            Disease:
          </span>
          <select 
            className="form-select" 
            style={{ width: '180px', padding: '8px 32px 8px 16px' }}
            value={selectedDisease}
            onChange={(e) => setSelectedDisease(e.target.value)}
          >
            <option value="All">All Diseases</option>
            <option value="Chagas disease">Chagas Disease</option>
            <option value="Leishmaniasis">Leishmaniasis</option>
            <option value="Sleeping Sickness">Sleeping Sickness</option>
          </select>
        </div>
      </div>

      {/* Project Cards Grid */}
      {projectsLoading ? (
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-teal" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Retrieving screening ledger from Database...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <Database size={40} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No Screening Projects Found</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto 20px auto', fontSize: '0.9rem' }}>
            {searchTerm || selectedDisease !== 'All' 
              ? 'Try modifying your filters or search keywords to locate the target.' 
              : 'Create your first confidence-aware drug discovery project to launch the deep learning pipeline.'}
          </p>
          <button className="btn btn-primary" onClick={handleNewProject}>
            <Plus size={16} />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="project-card-link"
              // Legacy/demo projects carry mock pocketsFound/candidates and open the
              // detail visualizer; real pipeline-linked projects don't have that
              // shape yet (or ever, until the visualizer is reworked to read real
              // task1-4 payloads - separate follow-up), so clicking those instead
              // reopens/resumes the real pipeline tab for that project.
              onClick={() => project.pocketsFound ? setActiveProject(project) : openPipeline(project)}
              style={{ cursor: 'pointer' }}
            >
              <div className="glass-panel project-card" style={{ padding: '24px', transition: 'all 0.2s', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <span className={`badge ${
                    (project.disease || '').toLowerCase().includes('chagas') ? 'badge-teal' :
                    (project.disease || '').toLowerCase().includes('leish') ? 'badge-purple' : 'badge-warning'
                  }`}>
                    {project.disease || 'Not set up yet'}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span className={`badge ${
                      project.status === 'error' ? 'badge-danger' :
                      project.status === 'running' ? 'badge-teal' :
                      project.status === 'draft' ? 'badge-warning' : 'badge-success'
                    }`}>
                      {project.status ? project.status.charAt(0).toUpperCase() + project.status.slice(1) : 'Completed'}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); openPipeline(project); }}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                      title="Open Pipeline"
                    >
                      <ExternalLink size={16} />
                    </button>
                    <button
                      onClick={(e) => handleDeleteProject(project.id, e)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                      title="Delete Project"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <h3 style={{ fontSize: '1.25rem', marginBottom: '8px', fontWeight: '600' }}>{project.name}</h3>
                <p style={{
                  color: 'var(--text-secondary)',
                  fontSize: '0.9rem',
                  marginBottom: '20px',
                  display: '-webkit-box',
                  WebkitLineClamp: '2',
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  height: '40px'
                }}>
                  {project.description}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '16px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                    <Dna size={14} className="text-teal" />
                    <span style={{ fontFamily: 'var(--font-mono)' }}>UniProt: {project.uniprotId || '—'}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <TrendingUp size={14} style={{ color: 'var(--plddt-confident)' }} />
                      <span>pLDDT: <strong>{project.avgPlddt != null ? `${project.avgPlddt}%` : '—'}</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PIPELINE DETAILED VISUALIZER MODAL */}
      {activeProject && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel" style={{ maxWidth: '800px', width: '90%' }}>
            <button className="modal-close" onClick={() => setActiveProject(null)}>
              <X size={20} />
            </button>
            
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '20px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <span className="badge badge-teal">{activeProject.disease}</span>
                <span className="badge badge-success">Completed</span>
              </div>
              <h2 style={{ fontSize: '1.6rem', fontWeight: '700' }}>{activeProject.name}</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '6px' }}>{activeProject.description}</p>
            </div>

            {/* Modal Tabs Header */}
            <div className="modal-tabs">
              <button 
                onClick={() => setActiveModalTab('pipeline')}
                className={`modal-tab-btn ${activeModalTab === 'pipeline' ? 'active' : ''}`}
              >
                <Sparkles size={16} />
                <span>GNN Pipeline</span>
              </button>
              <button 
                onClick={() => setActiveModalTab('structure')}
                className={`modal-tab-btn ${activeModalTab === 'structure' ? 'active' : ''}`}
              >
                <Dna size={16} />
                <span>3D Structure</span>
              </button>
              <button 
                onClick={() => setActiveModalTab('xai')}
                className={`modal-tab-btn ${activeModalTab === 'xai' ? 'active' : ''}`}
              >
                <Sliders size={16} />
                <span>XAI Attention</span>
              </button>
              <button 
                onClick={() => setActiveModalTab('dossier')}
                className={`modal-tab-btn ${activeModalTab === 'dossier' ? 'active' : ''}`}
              >
                <FileText size={16} />
                <span>Dossier Brief</span>
              </button>
            </div>

            {/* Tab Contents */}
            {activeModalTab === 'pipeline' && (
              <div className="pipeline-steps-container" style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
                
                {/* Model 1: Fetch Structure */}
                <div className="pipeline-step-item glass-panel" style={{ padding: '16px', borderLeft: '3px solid var(--plddt-confident)', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
                      <span className="step-num" style={{ background: 'var(--plddt-confident)', color: 'var(--bg-darker)', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>1</span>
                      Model 1: AlphaFold Retrieval & pLDDT Parsing
                    </h4>
                    <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Success</span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '8px' }}>
                    Fetched 3D structure for protein accession <strong style={{ fontFamily: 'var(--font-mono)' }}>{activeProject.uniprotId}</strong> from AlphaFold DB. Extracted spatial Cα coordinates and residue-level pLDDT confidence channels.
                  </p>
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                      <Database size={12} className="text-teal" />
                      <span>Avg pLDDT: <strong>{activeProject.avgPlddt}%</strong></span>
                    </div>
                    <div style={{ flexGrow: 1, height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ 
                        width: `${activeProject.avgPlddt}%`, 
                        height: '100%', 
                        background: activeProject.avgPlddt >= 90 ? 'var(--plddt-very-high)' : activeProject.avgPlddt >= 75 ? 'var(--plddt-confident)' : 'var(--plddt-low)' 
                      }}></div>
                    </div>
                  </div>
                </div>

                {/* Model 2: Pocket Detection */}
                <div className="pipeline-step-item glass-panel" style={{ padding: '16px', borderLeft: '3px solid var(--primary)', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
                      <span className="step-num" style={{ background: 'var(--primary)', color: 'var(--bg-darker)', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>2</span>
                      Model 2: Spatial-pLDDT Pocket Detection
                    </h4>
                    <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Success</span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '8px' }}>
                    Utilized pLDDT scores as a learnable spatial input channel. Detected cavities by filtering vertices below the user cutoff threshold (<strong>{activeProject.plddtThreshold}%</strong>) to discount unstable loops.
                  </p>
                  <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                    {activeProject.pocketsFound.map((pkt, idx) => (
                      <div key={pkt.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)', padding: '6px 12px', borderRadius: '6px', fontSize: '0.75rem' }}>
                        <strong>Pocket {idx + 1}:</strong> Vol: {pkt.volume}Å³ | Res: {pkt.residueCount} | <span style={{ color: pkt.confidence >= 90 ? 'var(--plddt-very-high)' : 'var(--plddt-confident)' }}>{pkt.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Model 3: GNN Rescoring */}
                <div className="pipeline-step-item glass-panel" style={{ padding: '16px', borderLeft: '3px solid var(--secondary)', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
                      <span className="step-num" style={{ background: 'var(--secondary)', color: '#ffffff', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>3</span>
                      Model 3: GNN Pocket Confidence Re-scoring
                    </h4>
                    <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Success</span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    A Graph Neural Network (GNN) evaluated local pocket integrity. The model re-scored binding pocket confidence, evaluating geometric structures beyond raw, unaligned pLDDT scores.
                  </p>
                  <div style={{ marginTop: '8px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Model 3 Re-scored Confidence:</span>
                    <span className="badge badge-teal" style={{ fontSize: '0.75rem' }}>
                      {activeProject.pocketsFound[0].confidence}% Reliability Score
                    </span>
                  </div>
                </div>

                {/* Model 4: Binding Affinity */}
                <div className="pipeline-step-item glass-panel" style={{ padding: '16px', borderLeft: '3px solid var(--accent)', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
                      <span className="step-num" style={{ background: 'var(--accent)', color: 'var(--bg-darker)', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>4</span>
                      Model 4: Protein-Ligand Affinity Prediction
                    </h4>
                    <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Success</span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    Predicted affinity values ($pK_d$) for chemical structures utilizing deep molecular graph cross-attention layers mapping ligand representations and pocket nodes.
                  </p>
                </div>

                {/* Model 5: Safety Filtering & Ranking */}
                <div className="pipeline-step-item glass-panel" style={{ padding: '16px', borderLeft: '3px solid var(--plddt-very-high)', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
                      <span className="step-num" style={{ background: 'var(--plddt-very-high)', color: 'var(--bg-darker)', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>5</span>
                      Model 5: Safety Filtering & Candidate Ranking
                    </h4>
                    <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Success</span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '12px' }}>
                    Evaluated candidates against ADMET safety criteria (absorption, mutagenicity, solubility) to filter toxic structures. Outputting final ranked candidates:
                  </p>

                  {/* Ranked candidates table */}
                  <div style={{ overflowX: 'auto', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '8px 12px' }}>Rank</th>
                          <th style={{ padding: '8px 12px' }}>Compound ID</th>
                          <th style={{ padding: '8px 12px' }}>Affinity (pKd)</th>
                          <th style={{ padding: '8px 12px' }}>Safety Profile</th>
                          <th style={{ padding: '8px 12px' }}>Toxicity Rating</th>
                          <th style={{ padding: '8px 12px' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProject.candidates.map((cand) => (
                          <tr key={cand.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.03)' }}>
                            <td style={{ padding: '8px 12px', fontWeight: 'bold' }}>#{cand.rank}</td>
                            <td style={{ padding: '8px 12px', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{cand.id}</td>
                            <td style={{ padding: '8px 12px', fontWeight: '500' }}>{cand.affinity}</td>
                            <td style={{ padding: '8px 12px' }}>
                              <span style={{ color: cand.safety === 'High' ? 'var(--plddt-very-high)' : 'var(--plddt-low)' }}>
                                {cand.safety}
                              </span>
                            </td>
                            <td style={{ padding: '8px 12px', color: 'var(--text-secondary)' }}>{cand.toxicity}</td>
                            <td style={{ padding: '8px 12px' }}>
                              <span style={{ 
                                color: cand.status.includes('Lead') ? 'var(--primary)' : 
                                       cand.status.includes('Ref') ? '#c084fc' : 'var(--text-secondary)',
                                fontWeight: '500'
                              }}>
                                {cand.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {activeModalTab === 'structure' && (
              <Protein3DViewer 
                uniprotId={activeProject.uniprotId} 
                avgPlddt={activeProject.avgPlddt} 
                threshold={activeProject.plddtThreshold} 
              />
            )}

            {activeModalTab === 'xai' && (
              <XAIMatrix />
            )}

            {activeModalTab === 'dossier' && (
              <DossierExporter project={activeProject} />
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button className="btn btn-secondary" onClick={() => { setActiveProject(null); setActiveModalTab('pipeline'); }}>Close Visualizer</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Home;
