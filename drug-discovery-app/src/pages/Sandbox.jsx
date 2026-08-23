import React, { useState, useEffect, useRef } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { getSandboxConfig, getAppSettings, DEFAULT_SANDBOX_CONFIG } from '../services/firebaseDb';
import { FlaskConical, Terminal, Info, Play, Plus, Trash2, Grid } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

function getCellColor(val, isCathepsin) {
  if (isCathepsin) {
    if (val >= 6.0) return 'rgba(255,23,68,0.45)';
    if (val >= 4.5) return 'rgba(255,214,0,0.25)';
    return 'rgba(255,255,255,0.04)';
  }
  if (val >= 8.5) return 'rgba(0,242,254,0.55)';
  if (val >= 7.0) return 'rgba(0,242,254,0.28)';
  if (val >= 5.5) return 'rgba(127,0,255,0.22)';
  return 'rgba(255,255,255,0.04)';
}

function computeAffinity(smiles, targetId) {
  if (targetId === 'cruzipain') {
    if (smiles.includes('[N+](=O)[O-]')) return { affinity: 7.1, safety: 'Medium', muta: 'Warning (Nitro)', card: 'Pass' };
    if (smiles.includes('CNC(=O)')) return { affinity: 8.4, safety: 'High', muta: 'Pass', card: 'Pass' };
    return { affinity: parseFloat((Math.random() * 2.5 + 4.5).toFixed(1)), safety: 'High', muta: 'Pass', card: 'Pass' };
  }
  if (targetId === 'reductase') {
    if (smiles.includes('OCC[N+]') || smiles.includes('CCCCCCC')) return { affinity: 7.4, safety: 'Medium', muta: 'Pass', card: 'Warning' };
    return { affinity: parseFloat((Math.random() * 2.0 + 4.5).toFixed(1)), safety: 'High', muta: 'Pass', card: 'Pass' };
  }
  if (targetId === 'decarboxylase') {
    if (smiles.includes('S(=O)C')) return { affinity: 6.8, safety: 'High', muta: 'Pass', card: 'Pass' };
    return { affinity: parseFloat((Math.random() * 2.2 + 4.0).toFixed(1)), safety: 'High', muta: 'Pass', card: 'Pass' };
  }
  return { affinity: parseFloat((Math.random() * 1.5 + 3.8).toFixed(1)), safety: 'High', muta: 'Pass', card: 'Pass' };
}

function DialGauge({ value, label, maxVal = 10 }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const num = parseFloat(value) || 0;
  const offset = circ - (circ * Math.min(num / maxVal, 1));
  const color = num >= 8 ? '#00f2fe' : num >= 6 ? '#00e676' : num >= 4 ? '#ffd600' : '#ff1744';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px', background: 'rgba(0,0,0,0.3)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div style={{ position: 'relative', width: 136, height: 136 }}>
        <svg width={136} height={136} style={{ display: 'block', transform: 'rotate(-90deg)' }}>
          <circle cx={68} cy={68} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={11} />
          <circle cx={68} cy={68} r={r} fill="none" stroke={color} strokeWidth={11} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset} style={{ transition: 'stroke-dashoffset 1s ease, stroke 0.5s ease', filter: `drop-shadow(0 0 8px ${color}80)` }} />
        </svg>
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'monospace', color: '#f8fafc', lineHeight: 1 }}>{num.toFixed(1)}</div>
          <div style={{ fontSize: '0.6rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>{label}</div>
        </div>
      </div>
    </div>
  );
}

const Sandbox = () => {
  const [selectedPreset, setSelectedPreset] = useState(0);
  const [smiles, setSmiles] = useState(PRESET_COMPOUNDS[0].smiles);
  const [compoundLabel, setCompoundLabel] = useState('Benznidazole');
  const [targetId, setTargetId] = useState('cruzipain');
  const [isRunning, setIsRunning] = useState(false);
  const [logLines, setLogLines] = useState([]);
  const [dockingResult, setDockingResult] = useState(null);
  const [matrixData, setMatrixData] = useState(INITIAL_MATRIX);
  const [addMsg, setAddMsg] = useState('');
  const consoleEndRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (consoleEndRef.current) consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [logLines]);

  useEffect(() => { return () => { if (intervalRef.current) clearInterval(intervalRef.current); }; }, []);

  const selectPreset = (idx) => {
    const p = PRESET_COMPOUNDS[idx];
    setSelectedPreset(idx);
    setSmiles(p.smiles);
    setCompoundLabel(p.name.replace(' (Reference)', '').replace(' (AI Lead)', ''));
    setDockingResult(null);
    setLogLines([]);
    setAddMsg('');
  };

  const runDocking = () => {
    if (!smiles.trim() || isRunning) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    const target = TARGET_PROTEINS.find(t => t.id === targetId) || TARGET_PROTEINS[0];
    const nodeCount = Math.floor(Math.random() * 15) + 12;
    const edgeCount = Math.floor(Math.random() * 20) + 14;
    const steps = [
      { text: '[INIT] Starting GNN docking pipeline for: "' + (compoundLabel || 'Custom') + '"', type: 'info' },
      { text: '[SMILES] Parsing: "' + smiles.substring(0, 40) + (smiles.length > 40 ? '...' : '') + '"', type: 'info' },
      { text: '[GRAPH] Building molecular graph representation...', type: 'info' },
      { text: '[GRAPH] Graph built: ' + nodeCount + ' atom nodes, ' + edgeCount + ' bond edges', type: 'success' },
      { text: '[ALPHAFOLD] Loading structure: ' + target.name + ' (UniProt: ' + target.uniprot + ')', type: 'info' },
      { text: '[GCN] Running Graph Convolutional Network feature extraction...', type: 'info' },
      { text: '[ATTENTION] Computing atom-residue cross-attention matrices...', type: 'info' },
      { text: '[ENERGY] Evaluating electrostatic free energy and binding stability...', type: 'info' },
      { text: '[DOCK] Cross-attention docking complete. Binding energy resolved.', type: 'success' },
      { text: '[ADMET] Running multi-task toxicity model (Ames / hERG / CYP3A4)...', type: 'info' },
      { text: '[ADMET] Toxicity screen complete. Generating scorecard...', type: 'success' }
    ];
    setIsRunning(true);
    setLogLines([]);
    setDockingResult(null);
    setAddMsg('');
    let idx = 0;
    intervalRef.current = setInterval(() => {
      if (idx < steps.length) {
        const step = steps[idx];
        setLogLines(prev => [...prev, step]);
        idx++;
      } else {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        const result = computeAffinity(smiles, targetId);
        result.energy = parseFloat((-result.affinity * 1.36).toFixed(2));
        result.targetName = target.name;
        setDockingResult(result);
        setIsRunning(false);
      }
    }, 420);
  };

  const addToMatrix = () => {
    if (!dockingResult) return;
    const label = compoundLabel.trim() || 'Custom Compound';
    if (matrixData.some(m => m.name.toLowerCase() === label.toLowerCase())) {
      setAddMsg('A compound with this name already exists. Rename it first.');
      return;
    }
    const row = { name: label, smiles: smiles.substring(0, 14) + '...' };
    TARGET_PROTEINS.forEach(t => { row[t.id] = t.id === targetId ? dockingResult.affinity : parseFloat((Math.random() * 2.2 + 4.0).toFixed(1)); });
    setMatrixData(prev => [...prev, row]);
    setAddMsg('"' + label + '" added to the Selectivity Heatmap!');
  };

  const activeTarget = TARGET_PROTEINS.find(t => t.id === targetId) || TARGET_PROTEINS[0];
  const panelStyle = { background: 'rgba(13,17,39,0.82)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '16px', padding: '28px' };
  const labelStyle = { display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '7px' };
  const inputStyle = { width: '100%', background: 'rgba(0,0,0,0.38)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '10px 14px', color: '#f8fafc', fontSize: '0.85rem', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };

  return (
    <div style={{ padding: '0 0 48px 0' }}>
      <FirebaseStatus />
      <div className="page-header" style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f8fafc', marginBottom: '6px' }}>Computational Discovery Sandbox</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem' }}>Test custom molecular geometries, run simulated GNN docking pipelines, and profile drug selectivity across multiple pathogen targets.</p>
        </div>
        <ThemeSelector />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: '24px', marginBottom: '32px', alignItems: 'start' }}>

        {/* LEFT: Simulator */}
        <div style={panelStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '14px', marginBottom: '22px' }}>
            <FlaskConical size={20} color="#00f2fe" />
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>SMILES Target Docking Simulator</h2>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={labelStyle}>Preset Chemical Leads</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {PRESET_COMPOUNDS.map((c, i) => (
                <button key={i} type="button" onClick={() => selectPreset(i)} disabled={isRunning} style={{
                  border: selectedPreset === i ? '1px solid rgba(0,242,254,0.45)' : '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '8px', cursor: isRunning ? 'not-allowed' : 'pointer', fontFamily: 'inherit', fontWeight: 600,
                  fontSize: '0.75rem', padding: '6px 14px',
                  background: selectedPreset === i ? 'rgba(0,242,254,0.12)' : 'rgba(255,255,255,0.04)',
                  color: selectedPreset === i ? '#00f2fe' : '#94a3b8', opacity: isRunning ? 0.5 : 1, transition: 'all 0.18s'
                }}>
                  {c.name.split(' (')[0]}
                </button>
              ))}
            </div>
            {selectedPreset >= 0 && PRESET_COMPOUNDS[selectedPreset] && (
              <p style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>{PRESET_COMPOUNDS[selectedPreset].description}</p>
            )}
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>SMILES Notation</label>
            <input type="text" style={{ ...inputStyle, fontFamily: 'monospace', fontSize: '0.82rem' }} placeholder="e.g. CC(=O)NC1=CC=C(C=C1)O" value={smiles} onChange={e => { setSmiles(e.target.value); setSelectedPreset(-1); }} disabled={isRunning} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '22px' }}>
            <div>
              <label style={labelStyle}>Compound Label</label>
              <input type="text" style={inputStyle} placeholder="My Lead Molecule" value={compoundLabel} onChange={e => setCompoundLabel(e.target.value)} disabled={isRunning} />
            </div>
            <div>
              <label style={labelStyle}>Pathogen Target</label>
              <select style={{ ...inputStyle, background: 'rgba(0,0,0,0.48)', cursor: 'pointer' }} value={targetId} onChange={e => setTargetId(e.target.value)} disabled={isRunning}>
                {TARGET_PROTEINS.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>

          <button type="button" onClick={runDocking} disabled={isRunning || !smiles.trim()} style={{
            width: '100%', padding: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
            fontSize: '0.9rem', fontWeight: 700, fontFamily: 'inherit', borderRadius: '10px',
            cursor: isRunning || !smiles.trim() ? 'not-allowed' : 'pointer',
            border: isRunning || !smiles.trim() ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,242,254,0.4)',
            background: isRunning || !smiles.trim() ? 'rgba(255,255,255,0.04)' : 'linear-gradient(135deg, rgba(0,242,254,0.18), rgba(127,0,255,0.18))',
            color: isRunning || !smiles.trim() ? '#64748b' : '#00f2fe',
            boxShadow: isRunning || !smiles.trim() ? 'none' : '0 0 22px rgba(0,242,254,0.12)',
            marginBottom: '20px', transition: 'all 0.2s'
          }}>
            {isRunning ? (
              <>
                <span style={{ display: 'inline-block', width: 16, height: 16, border: '2px solid rgba(0,242,254,0.3)', borderTopColor: '#00f2fe', borderRadius: '50%', animation: 'spin 0.9s linear infinite' }} />
                GNN Simulation Running...
              </>
            ) : (
              <><Play size={17} /> Initiate GNN Docking Pipeline</>
            )}
          </button>

          {(isRunning || logLines.length > 0) && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', ...labelStyle, marginBottom: '9px' }}>
                <Terminal size={13} /> Computational Log
              </div>
              <div style={{ background: '#030609', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', padding: '14px 16px', fontFamily: 'monospace', fontSize: '0.77rem', height: '210px', overflowY: 'auto', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)' }}>
                {logLines.map((line, i) => (
                  <div key={i} style={{ lineHeight: '1.9', color: line.type === 'success' ? '#00e676' : line.type === 'error' ? '#ff1744' : '#7cb9d8' }}>{line.text}</div>
                ))}
                {isRunning && <div style={{ color: '#00f2fe', opacity: 0.7 }}>&gt; Scanning coordinate pocket maps...</div>}
                <div ref={consoleEndRef} />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Target Info + Scorecard */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ ...panelStyle, padding: '20px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
            <div style={{ background: 'rgba(0,242,254,0.1)', color: '#00f2fe', padding: '11px', borderRadius: '10px', flexShrink: 0 }}>
              <Info size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#f8fafc', marginBottom: '5px' }}>Active Target</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginBottom: '10px', lineHeight: 1.5 }}>{activeTarget.name}</p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', background: 'rgba(0,242,254,0.08)', color: '#00f2fe', border: '1px solid rgba(0,242,254,0.2)', borderRadius: '6px', padding: '3px 9px' }}>UniProt: {activeTarget.uniprot}</span>
                <span style={{ fontSize: '0.7rem', background: 'rgba(0,230,118,0.08)', color: '#00e676', border: '1px solid rgba(0,230,118,0.2)', borderRadius: '6px', padding: '3px 9px' }}>{activeTarget.disease}</span>
              </div>
            </div>
          </div>

          <div style={{ ...panelStyle, flexGrow: 1 }}>
            {!dockingResult ? (
              <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                <FlaskConical size={46} style={{ margin: '0 auto 16px', display: 'block', opacity: 0.18 }} />
                <h3 style={{ fontSize: '1rem', color: '#94a3b8', marginBottom: '8px' }}>No Results Yet</h3>
                <p style={{ fontSize: '0.82rem', maxWidth: '240px', margin: '0 auto', lineHeight: 1.6 }}>
                  Select a preset compound and target on the left, then click "Initiate GNN Docking Pipeline".
                </p>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '14px', marginBottom: '22px' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>Docking Scorecard</h3>
                  <span style={{ fontSize: '0.68rem', background: 'rgba(0,230,118,0.1)', color: '#00e676', border: '1px solid rgba(0,230,118,0.2)', borderRadius: '20px', padding: '3px 10px', fontWeight: 600 }}>GNN Complete</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>
                  <DialGauge value={dockingResult.affinity} label="pKd Score" maxVal={10} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', justifyContent: 'center', padding: '16px', background: 'rgba(0,0,0,0.25)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div>
                      <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '5px' }}>Binding Free Energy</div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#00f2fe', fontFamily: 'monospace' }}>{dockingResult.energy} kcal/mol</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '5px' }}>Host Safety</div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '4px 12px', borderRadius: '20px', background: dockingResult.safety === 'High' ? 'rgba(0,230,118,0.1)' : 'rgba(255,214,0,0.1)', color: dockingResult.safety === 'High' ? '#00e676' : '#ffd600', border: '1px solid ' + (dockingResult.safety === 'High' ? 'rgba(0,230,118,0.25)' : 'rgba(255,214,0,0.25)') }}>
                        {dockingResult.safety} Confidence
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', padding: '14px 16px', marginBottom: '18px' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '12px' }}>ADMET Toxicological Screen</div>
                  {[
                    { label: 'Mutagenicity (Ames Test)', val: dockingResult.muta, pass: dockingResult.muta === 'Pass' },
                    { label: 'Cardiotoxicity (hERG)', val: dockingResult.card, pass: dockingResult.card === 'Pass' },
                    { label: 'Aqueous Solubility', val: 'Pass (High)', pass: true },
                    { label: 'CYP3A4 Inhibition', val: 'Pass', pass: true }
                  ].map((row, i, arr) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: i < arr.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none', fontSize: '0.78rem' }}>
                      <span style={{ color: '#94a3b8' }}>{row.label}</span>
                      <span style={{ color: row.pass ? '#00e676' : '#ffd600', fontWeight: 700 }}>{row.val}</span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addToMatrix} style={{ width: '100%', padding: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 700, fontFamily: 'inherit', borderRadius: '9px', cursor: 'pointer', background: 'rgba(127,0,255,0.1)', color: '#b47cff', border: '1px solid rgba(127,0,255,0.28)', transition: 'all 0.2s' }}>
                  <Plus size={15} /> Add Compound to Selectivity Heatmap
                </button>
                {addMsg && <p style={{ marginTop: '8px', fontSize: '0.78rem', color: addMsg.includes('already') ? '#ffd600' : '#00e676', textAlign: 'center' }}>{addMsg}</p>}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Heatmap */}
      <div style={panelStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid rgba(255,255,255,0.07)', paddingBottom: '14px', marginBottom: '22px' }}>
          <Grid size={20} color="#00f2fe" />
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>Multi-Target Selectivity Heatmap (pKd scores)</h2>
        </div>
        <p style={{ color: '#94a3b8', fontSize: '0.84rem', marginBottom: '22px', maxWidth: '760px', lineHeight: 1.6 }}>
          Ideal drug candidates show <strong style={{ color: '#00f2fe' }}>high binding (cyan)</strong> to parasite enzymes and <strong style={{ color: '#64748b' }}>low binding (dark)</strong> to human host Cathepsin L — indicating selectivity and safety.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                {['Compound', 'T. cruzi Cruzipain', 'L. donovani TR', 'T. brucei ODC', 'Human Cathepsin L ⚠', ''].map((h, i) => (
                  <th key={i} style={{ textAlign: i === 0 ? 'left' : 'center', padding: '10px 12px', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: i === 4 ? '#ef4444' : '#64748b', minWidth: i === 0 ? 180 : i === 5 ? 40 : 148, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixData.map((row, rowIdx) => {
                const isInitial = rowIdx < 5;
                return (
                  <tr key={rowIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.85rem' }}>{row.name}</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', fontFamily: 'monospace', marginTop: 2 }}>{row.smiles}</div>
                    </td>
                    {['cruzipain', 'reductase', 'decarboxylase', 'cathepsin'].map((key, ci) => (
                      <td key={ci} style={{ padding: '8px 10px', textAlign: 'center' }}>
                        <div style={{ background: getCellColor(row[key], key === 'cathepsin'), border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '9px 4px', fontWeight: 700, fontFamily: 'monospace', fontSize: '0.88rem', color: '#f8fafc' }}>
                          {typeof row[key] === 'number' ? row[key].toFixed(1) : row[key]}
                        </div>
                      </td>
                    ))}
                    <td style={{ padding: '8px', textAlign: 'center' }}>
                      {!isInitial && (
                        <button type="button" onClick={() => setMatrixData(prev => prev.filter(m => m.name !== row.name))} title="Remove" style={{ background: 'rgba(255,23,68,0.08)', border: '1px solid rgba(255,23,68,0.2)', color: '#ff5252', cursor: 'pointer', padding: '4px 7px', borderRadius: '6px', display: 'flex', alignItems: 'center' }}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', marginTop: '20px', fontSize: '0.78rem', color: '#94a3b8' }}>
          {[
            { bg: 'rgba(0,242,254,0.55)', label: 'Very High >= 8.5' },
            { bg: 'rgba(0,242,254,0.28)', label: 'High 7.0 - 8.5' },
            { bg: 'rgba(127,0,255,0.22)', label: 'Moderate 5.5 - 7.0' },
            { bg: 'rgba(255,255,255,0.05)', label: 'Inactive < 5.5', border: true },
            { bg: 'rgba(255,23,68,0.45)', label: 'Unsafe Host >= 6.0' }
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 13, height: 13, borderRadius: 3, flexShrink: 0, display: 'inline-block', background: item.bg, border: item.border ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.06)' }} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Sandbox;
