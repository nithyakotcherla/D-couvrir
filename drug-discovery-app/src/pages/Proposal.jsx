import React, { useState, useEffect } from 'react';
import FirebaseStatus from '../components/FirebaseStatus';
import { getProposalData } from '../services/firebaseDb';
import { Loader, FileText, Users, Award, ClipboardList, CheckCircle2, BookOpen, Calendar, ArrowRight, ExternalLink } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';

const Proposal = () => {
  const [proposal, setProposal] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getProposalData()
      .then((data) => {
        setProposal(data);
      })
      .catch((err) => {
        console.error('Failed to load proposal data', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading || !proposal) {
    return (
      <div className="proposal-container" style={{ padding: '24px' }}>
        <FirebaseStatus />
        <div className="page-header">
          <div className="page-title">
            <h1>Action Learning Project Proposal</h1>
            <p>Confidence-aware Drug Target Discovery using AlphaFold and GNNs.</p>
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '60px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <Loader className="animate-spin-slow text-teal" size={32} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Loading proposal dossier from Firebase...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="proposal-container" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <FirebaseStatus />

      {/* Hero Header */}
      <div className="page-header" style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span className="badge badge-teal" style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
              {proposal.badgeType || 'Action Learning Project Proposal'}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{proposal.group || 'Group DSA 2'}</span>
          </div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: '800', lineHeight: '1.2', background: 'linear-gradient(90deg, #fff 0%, var(--primary) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '12px' }}>
            {proposal.title}
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)' }}>
            {proposal.subtitle}
          </p>
        </div>
        <ThemeSelector />
      </div>

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', gap: '32px', alignItems: 'start' }}>
        {/* Left Main Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Project Overview Card */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <FileText size={20} className="text-teal" />
              <span>Project Overview</span>
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <h3 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '8px', fontWeight: '500' }}>The Problem</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6' }}>
                  {proposal.overview?.problem}
                </p>
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '8px', fontWeight: '500' }}>Project Scope & Objectives</h3>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {proposal.overview?.objectives?.map((obj, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.4' }}>
                      <CheckCircle2 size={16} className="text-teal" style={{ marginTop: '3px', flexShrink: 0 }} />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', color: 'var(--primary)', marginBottom: '8px', fontWeight: '500' }}>Expected Outcomes</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6' }}>
                  {proposal.overview?.outcomes}
                </p>
              </div>
            </div>
          </div>

          {/* Originality & Highlights Card */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <Award size={20} className="text-teal" />
              <span>Originality & Methodology Highlights</span>
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '12px', fontWeight: '600' }}>Structural registries integrated:</h3>
                <div className="grid-2" style={{ gap: '16px' }}>
                  {proposal.originality?.registries?.map((reg, i) => (
                    <div key={i} style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px' }}>
                      <h4 style={{ fontSize: '0.85rem', color: 'var(--primary)', marginBottom: '6px', fontWeight: '600' }}>{reg.name}</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', lineHeight: '1.4' }}>{reg.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '12px', fontWeight: '600' }}>Technical Novelties:</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {proposal.originality?.highlights?.map((high, i) => (
                    <div key={i} style={{ display: 'flex', gap: '12px', background: 'rgba(127, 0, 255, 0.03)', border: '1px solid rgba(127, 0, 255, 0.1)', borderRadius: '8px', padding: '16px' }}>
                      <span className="badge badge-purple" style={{ height: 'fit-content', padding: '4px 8px', fontSize: '0.7rem', textTransform: 'uppercase', flexShrink: 0 }}>
                        {high.label}
                      </span>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.4' }}>{high.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Reference Papers */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <BookOpen size={20} className="text-teal" />
              <span>Scientific References & Gaps</span>
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {proposal.references?.map((ref, i) => (
                <div key={i} style={{ background: 'rgba(0,0,0,0.15)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '20px', position: 'relative' }}>
                  <span className="badge badge-teal" style={{ position: 'absolute', right: '20px', top: '20px', fontSize: '0.65rem' }}>
                    {ref.badge}
                  </span>
                  <h3 style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--text-primary)', paddingRight: '120px', marginBottom: '6px' }}>
                    {ref.title}
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>By {ref.author}</p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5', paddingLeft: '12px', borderLeft: '2px solid var(--primary)' }}>
                    <strong>Study Relevance:</strong> {ref.relevance}
                  </p>
                  {ref.link && (
                    <a href={ref.link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', marginTop: '12px', fontWeight: '500' }}>
                      <span>Access Publication</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Members Card */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '1.15rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={18} className="text-teal" />
              <span>Project Team</span>
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {proposal.members?.map((member, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '8px', background: member.color || 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: member.iconColor || 'var(--primary)', opacity: 0.8, display: 'flex', alignItems: 'center', justify: 'center', fontWeight: 'bold', color: 'var(--bg-darker)', fontSize: '0.9rem' }}>
                    {member.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)' }}>{member.name}</h4>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{member.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Timeline Card */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '1.15rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={18} className="text-teal" />
              <span>Milestones & Timeline</span>
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
              {proposal.timeline?.map((item, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px', position: 'relative', paddingLeft: '20px', borderLeft: '1px dashed var(--border-color)' }}>
                  {/* Timeline point */}
                  <div style={{ position: 'absolute', left: '-5px', top: '4px', width: '9px', height: '9px', borderRadius: '50%', background: item.status === 'Completed' ? 'var(--plddt-very-high)' : item.status === 'In Progress' ? 'var(--primary)' : 'var(--text-muted)' }} />
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600', textTransform: 'uppercase' }}>{item.month}</span>
                    <span className={`badge ${item.status === 'Completed' ? 'badge-teal' : item.status === 'In Progress' ? 'badge-purple' : ''}`} style={{ fontSize: '0.6rem', padding: '2px 6px' }}>
                      {item.status}
                    </span>
                  </div>
                  
                  <h4 style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)' }}>{item.title}</h4>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{item.desc}</p>
                  
                  {/* Progress bar */}
                  <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${item.percent}%`, height: '100%', background: 'linear-gradient(90deg, var(--primary), var(--secondary))', borderRadius: '2px' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Proposal;
