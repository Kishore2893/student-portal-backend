import React, { useMemo, useState } from 'react';
import {
  EAPCET_ADMISSION_PATHWAYS,
  EAPCET_CATEGORIES,
  EAPCET_COLLEGES,
  EAPCET_PORTALS,
} from './data/eapcetCollegesData';

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const getPaginationItems = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, '...', total];
  if (current >= total - 2) return [1, '...', total - 3, total - 2, total - 1, total];
  return [1, '...', current - 1, current, current + 1, '...', total];
};

const getBranchMatchBadge = (rankVal, ocCeiling, catFactor, gender) => {
  if (!rankVal || rankVal <= 0) return null;
  const genderFactor = gender === 'GIRLS' ? 1.15 : 1.0;
  const estCutoff = Math.round(ocCeiling * catFactor * genderFactor);
  if (rankVal <= estCutoff * 0.9) {
    return { text: '✓ Safe Tier', bg: '#dcfce7', color: '#15803d', border: '#86efac', estCutoff };
  }
  if (rankVal <= estCutoff * 1.2) {
    return { text: '⚡ Borderline', bg: '#fef3c7', color: '#b45309', border: '#fcd34d', estCutoff };
  }
  return { text: '✗ Reach Tier', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5', estCutoff };
};

export const EapcetMainBanner = ({ onOpenDirectory }) => {
  const quickCards = [
    {
      label: '🏛️ AP • Govt & Univ',
      title: 'AUCE, JNTUK, JNTUA, SVU',
      sub: '100% Convener • 75% EAPCET + 25% IPE',
      accent: '#0284c7',
      labelColor: '#0369a1',
      preset: { state: 'AP', type: 'Govt / Univ' },
    },
    {
      label: '🏫 AP • Private / Auto',
      title: 'GVP, VRSEC, RVRJC, SRKR+',
      sub: '70% Cat-A + 30% Cat-B (JEE / EAPCET / IPE)',
      accent: '#059669',
      labelColor: '#047857',
      preset: { state: 'AP', type: 'Private Autonomous' },
    },
    {
      label: '🏯 TG • Govt & Univ',
      title: 'OUCE, JNTUH, KUCE, Manthani',
      sub: '100% Convener • 100% EAPCET Marks',
      accent: '#7c3aed',
      labelColor: '#6d28d9',
      preset: { state: 'TG', type: 'Govt / Univ' },
    },
    {
      label: '🏢 TG • Private / Auto',
      title: 'CBIT, Vasavi, VNRV, GRIET+',
      sub: '70% Cat-A + 30% Cat-B (Mgmt / NRI / IPE)',
      accent: '#d97706',
      labelColor: '#b45309',
      preset: { state: 'TG', type: 'Private Autonomous' },
    },
  ];

  return (
    <div style={{ width: '100%', padding: '0 4% 26px 4%', boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      <style>{`
        .eapcet-banner-box {
          width: 100%;
          max-width: 1200px;
          background: linear-gradient(135deg, #fffbeb 0%, #f0f9ff 52%, #f0fdf4 100%);
          color: #0f172a;
          border-radius: 24px;
          padding: 24px 28px;
          box-shadow: 0 12px 32px -5px rgba(14, 165, 233, 0.14);
          border: 1.5px solid #bae6fd;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .eapcet-banner-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .eapcet-stat-card {
          background: rgba(255, 255, 255, 0.95);
          color: #0f172a;
          border: 1px solid rgba(203, 213, 225, 0.95);
          border-radius: 14px;
          padding: 12px 15px;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
          cursor: pointer;
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .eapcet-stat-card:hover {
          transform: translateY(-6px);
          border-color: #38bdf8;
          box-shadow: 0 14px 28px -4px rgba(14, 165, 233, 0.20);
        }
        .eapcet-cta-btn {
          background: linear-gradient(135deg, #0f766e 0%, #0284c7 100%);
          color: #ffffff;
          border: none;
          border-radius: 12px;
          padding: 12px 22px;
          font-size: 13.5px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
          box-shadow: 0 6px 18px rgba(2, 132, 199, 0.28);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .eapcet-cta-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 26px rgba(2, 132, 199, 0.36);
        }
        @media (max-width: 900px) {
          .eapcet-banner-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .eapcet-banner-box {
            padding: 18px 16px;
          }
        }
        @media (max-width: 520px) {
          .eapcet-banner-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="eapcet-banner-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
              <span style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', padding: '4px 11px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.5px' }}>
                STATE ENGINEERING COUNSELLING • APSCHE &amp; TGCHE PORTALS
              </span>
              <span style={{ background: '#dc2626', color: '#ffffff', padding: '3px 9px', borderRadius: '999px', fontSize: '10px', fontWeight: 900 }}>
                NEW • AP &amp; TELANGANA
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, color: '#0f172a', lineHeight: 1.25 }}>
              AP EAPCET &amp; TG EAPCET Engineering Colleges, Websites &amp; Seat Matrix
            </h2>
            <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#475569', fontWeight: 500, lineHeight: 1.45 }}>
              Explore top AP ({EAPCET_PORTALS.AP.approxColleges}) &amp; Telangana ({EAPCET_PORTALS.TG.approxColleges}) Colleges with EAPCET Codes, Official Websites, Category/Gender Cutoffs, Cat-A/Cat-B (JEE/IPE) &amp; 6 Seat Pathways.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button type="button" className="eapcet-cta-btn" onClick={() => onOpenDirectory()}>
              Explore AP &amp; TG Colleges →
            </button>
          </div>
        </div>

        <div className="eapcet-banner-grid">
          {quickCards.map((c) => (
            <div
              key={c.label}
              className="eapcet-stat-card"
              style={{ borderTop: `3px solid ${c.accent}` }}
              onClick={() => onOpenDirectory(c.preset)}
            >
              <div style={{ fontSize: '12px', fontWeight: 800, color: c.labelColor, marginBottom: '4px' }}>{c.label}</div>
              <div style={{ fontSize: '15px', fontWeight: 900, color: '#0f172a', lineHeight: 1.25 }}>{c.title}</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', fontWeight: 600 }}>{c.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const EapcetDirectoryPage = ({ onBack, initialPreset = null }) => {
  const [stateFilter, setStateFilter] = useState(initialPreset?.state || 'ALL');
  const [typeFilter, setTypeFilter] = useState(initialPreset?.type || 'ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [quotaFilter, setQuotaFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Unified Predictor & Pathways Toggles inside the SAME page
  const [showRankPredictor, setShowRankPredictor] = useState(false);
  const [showPathways, setShowPathways] = useState(false);
  const [rankInput, setRankInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('OC');
  const [selectedGender, setSelectedGender] = useState('BOYS');
  const [ipePercent, setIpePercent] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const parsedRank = Number(rankInput) > 0 ? Number(rankInput) : 0;
  const parsedIpe = Number(ipePercent) > 0 ? Math.min(100, Number(ipePercent)) : 0;
  const activeCatObj = EAPCET_CATEGORIES.find((c) => c.id === selectedCategory) || EAPCET_CATEGORIES[0];

  const districts = useMemo(() => {
    const s = new Set();
    EAPCET_COLLEGES.forEach((c) => {
      if (stateFilter === 'ALL' || c.state === stateFilter) s.add(c.district);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [stateFilter]);

  const branchOptions = useMemo(() => {
    const s = new Set();
    EAPCET_COLLEGES.forEach((c) => {
      if (stateFilter !== 'ALL' && c.state !== stateFilter) return;
      c.branches.forEach((b) => s.add(`${b.code} — ${b.name}`));
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [stateFilter]);

  const filteredColleges = useMemo(() => {
    const qv = searchQuery.trim().toLowerCase();
    return EAPCET_COLLEGES.filter((c) => {
      if (stateFilter !== 'ALL' && c.state !== stateFilter) return false;
      if (typeFilter !== 'ALL' && c.type !== typeFilter) return false;
      if (districtFilter !== 'ALL' && c.district !== districtFilter) return false;
      if (quotaFilter === 'CATA_ONLY' && c.catBPct > 0) return false;
      if (quotaFilter === 'CATB_MGMT' && c.catBPct === 0) return false;
      if (showRankPredictor && selectedGender === 'BOYS' && c.womenOnly) return false;

      if (branchFilter !== 'ALL') {
        const bCode = branchFilter.split(' — ')[0];
        if (!c.branches.some((b) => b.code === bCode)) return false;
      }

      if (qv) {
        const hay = `${c.code} ${c.name} ${c.shortName} ${c.district} ${c.region} ${c.type} ${c.address}`.toLowerCase();
        const bMatch = c.branches.some((b) => `${b.code} ${b.name}`.toLowerCase().includes(qv));
        if (!hay.includes(qv) && !bMatch) return false;
      }
      return true;
    });
  }, [stateFilter, typeFilter, districtFilter, branchFilter, quotaFilter, searchQuery, showRankPredictor, selectedGender]);

  const totalCount = filteredColleges.length;
  const numericPageSize = pageSize === 'ALL' ? Math.max(1, totalCount) : pageSize;
  const totalPages = pageSize === 'ALL' ? 1 : Math.max(1, Math.ceil(totalCount / numericPageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * numericPageSize;
  const visibleColleges = pageSize === 'ALL' ? filteredColleges : filteredColleges.slice(startIdx, startIdx + numericPageSize);
  const pageItems = getPaginationItems(safePage, totalPages);

  const handleReset = () => {
    setStateFilter('ALL');
    setTypeFilter('ALL');
    setDistrictFilter('ALL');
    setBranchFilter('ALL');
    setQuotaFilter('ALL');
    setSearchQuery('');
    setRankInput('');
    setSelectedCategory('OC');
    setSelectedGender('BOYS');
    setIpePercent('');
    setPageSize(10);
    setCurrentPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="eapcet-dir-root">
      <style>{`
        .eapcet-dir-root {
          min-height: 100vh;
          width: 100%;
          background: #f1f5f9;
          padding: 0 4% 48px;
          box-sizing: border-box;
          font-family: "Segoe UI", Roboto, sans-serif;
          color: #0f172a;
        }
        .eapcet-page-shell {
          width: 100%;
          max-width: 1240px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .eapcet-sticky-header {
          position: sticky;
          top: 0;
          z-index: 40;
          background: #f1f5f9;
          padding: 6px 0 6px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .eapcet-filters-row2 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
          gap: 10px;
          align-items: center;
          border-top: 1px solid #f1f5f9;
          padding-top: 8px;
        }
        .eapcet-note-pg-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          border-top: 1px solid #f1f5f9;
          padding-top: 7px;
          flex-wrap: nowrap;
        }
        .eapcet-note-text {
          min-width: 0;
          flex: 1;
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .eapcet-cards-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .eapcet-pill-btn {
          border: 1.5px solid #cbd5e1;
          border-radius: 9px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.16s ease;
          background: #f8fafc;
          color: #334155;
        }
        .eapcet-pill-btn.active {
          background: #0f172a !important;
          color: #ffffff !important;
          border-color: #0f172a !important;
        }
        .eapcet-pg-num, .eapcet-pg-arrow {
          border: 1.5px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          font-size: 12px;
          font-weight: 800;
          min-width: 26px;
          height: 26px;
          padding: 0 7px;
          border-radius: 7px;
          cursor: pointer;
        }
        .eapcet-pg-num.active {
          background: #0f766e;
          color: #ffffff;
          border-color: #0f766e;
        }
        .eapcet-table {
          width: 100%;
          border-collapse: collapse;
        }
        .eapcet-table th, .eapcet-table td {
          padding: 6px 7px;
          font-size: 11.5px;
          text-align: left;
        }
        .eapcet-hero-row {
          background: linear-gradient(135deg, #0f172a 0%, #0f766e 56%, #0369a1 100%);
          color: #ffffff;
          padding: 12px 18px;
          border-radius: 18px;
          box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: nowrap;
          gap: 12px;
        }
        @media (max-width: 980px) {
          .eapcet-sticky-header { position: static; padding: 12px 0 8px; }
          .eapcet-hero-row { flex-wrap: wrap; }
          .eapcet-cards-grid { grid-template-columns: 1fr; }
          .eapcet-filters-row2 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .eapcet-note-pg-row { flex-wrap: wrap; }
          .eapcet-note-text { white-space: normal; }
        }
        @media (max-width: 600px) {
          .eapcet-filters-row2 { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>

      <div className="eapcet-page-shell">
        <div className="eapcet-sticky-header">
          {/* Top Hero Header */}
          <div className="eapcet-hero-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 0', minWidth: 0 }}>
              <button
                type="button"
                onClick={onBack}
                style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.34)', padding: '7px 13px', borderRadius: '10px', fontSize: '12px', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                ← Back to Home
              </button>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '10px', fontWeight: 800, color: '#fde047', letterSpacing: '0.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  AP EAPCET (APSCHE) &amp; TG EAPCET (TGCHE) • COLLEGES, WEBSITES &amp; CUTOFF TIERS
                </div>
                <h1 style={{ margin: '1px 0 0', fontSize: '17px', fontWeight: 900, color: '#ffffff', lineHeight: 1.25 }}>
                  AP &amp; Telangana Top Engineering Colleges ({EAPCET_COLLEGES.length} Featured + Official Portals)
                </h1>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '7px', flexShrink: 0, alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setShowRankPredictor((v) => !v)}
                style={{
                  background: showRankPredictor ? '#fde047' : 'rgba(255,255,255,0.16)',
                  color: showRankPredictor ? '#0f172a' : '#ffffff',
                  border: '1px solid rgba(255,255,255,0.38)',
                  padding: '7px 12px',
                  borderRadius: '9px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {showRankPredictor ? '🎯 Hide Predictor' : '🎯 Rank & Gender'}
              </button>
              <button
                type="button"
                onClick={() => setShowPathways((v) => !v)}
                style={{
                  background: showPathways ? '#10b981' : 'rgba(255,255,255,0.16)',
                  color: '#ffffff',
                  border: '1px solid rgba(255,255,255,0.38)',
                  padding: '7px 12px',
                  borderRadius: '9px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {showPathways ? '✕ Hide 6 Pathways' : '🎓 6 Ways to Get Seat'}
              </button>
            </div>
          </div>

          {/* Filter Card */}
          <div style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '15px', padding: '10px 16px', boxShadow: '0 6px 20px rgba(15, 23, 42, 0.05)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'ALL' ? 'active' : ''}`} onClick={() => { setStateFilter('ALL'); setDistrictFilter('ALL'); setCurrentPage(1); }}>All (AP + TG)</button>
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'AP' ? 'active' : ''}`} style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }} onClick={() => { setStateFilter('AP'); setDistrictFilter('ALL'); setCurrentPage(1); }}>🏛️ AP EAPCET</button>
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'TG' ? 'active' : ''}`} style={{ background: '#faf5ff', color: '#7e22ce', borderColor: '#e9d5ff' }} onClick={() => { setStateFilter('TG'); setDistrictFilter('ALL'); setCurrentPage(1); }}>🏯 TG EAPCET</button>
                <button type="button" className={`eapcet-pill-btn ${quotaFilter === 'CATA_ONLY' ? 'active' : ''}`} style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }} onClick={() => { setQuotaFilter(quotaFilter === 'CATA_ONLY' ? 'ALL' : 'CATA_ONLY'); setCurrentPage(1); }}>100% Govt/Univ</button>
                <button type="button" className={`eapcet-pill-btn ${quotaFilter === 'CATB_MGMT' ? 'active' : ''}`} style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }} onClick={() => { setQuotaFilter(quotaFilter === 'CATB_MGMT' ? 'ALL' : 'CATB_MGMT'); setCurrentPage(1); }}>Has Cat-B (Mgmt/IPE)</button>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="🔍 Search college, code (CBIT, JNTH, AUCE), district..."
                style={{ flex: '1 1 240px', maxWidth: '340px', padding: '7px 12px', borderRadius: '9px', border: '1.5px solid #cbd5e1', fontSize: '12.5px', fontWeight: 600, background: '#f8fafc' }}
              />
            </div>

            <div className="eapcet-filters-row2">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap' }}>1. District:</span>
                <select value={districtFilter} onChange={(e) => { setDistrictFilter(e.target.value); setCurrentPage(1); }} style={{ flex: 1, minWidth: 0, padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '12px', fontWeight: 600, background: '#f8fafc' }}>
                  <option value="ALL">All Districts ({districts.length})</option>
                  {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap' }}>2. Type:</span>
                <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }} style={{ flex: 1, minWidth: 0, padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '12px', fontWeight: 600, background: '#f8fafc' }}>
                  <option value="ALL">All College Types</option>
                  <option value="Govt / Univ">Govt / State University</option>
                  <option value="Private Autonomous">Private Autonomous</option>
                  <option value="Minority / Private">Minority / Private</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap' }}>3. Branch:</span>
                <select value={branchFilter} onChange={(e) => { setBranchFilter(e.target.value); setCurrentPage(1); }} style={{ flex: 1, minWidth: 0, padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '12px', fontWeight: 600, background: '#f8fafc' }}>
                  <option value="ALL">All Branches ({branchOptions.length})</option>
                  {branchOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>

              <button type="button" onClick={handleReset} style={{ border: '1.5px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 800, padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                ↺ Reset
              </button>
            </div>

            {showRankPredictor && (
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '9px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#f8fafc', padding: '10px 12px', borderRadius: '10px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      Your EAPCET Rank:
                      <input
                        type="number"
                        min="1"
                        placeholder="e.g. 4500"
                        value={rankInput}
                        onChange={(e) => setRankInput(e.target.value)}
                        style={{ marginLeft: '6px', width: '105px', padding: '4px 8px', borderRadius: '7px', border: '1.5px solid #3b82f6', fontWeight: 800, fontSize: '12px' }}
                      />
                    </label>
                    <label style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      IPE MPC % (for Cat-B):
                      <input
                        type="number"
                        min="40"
                        max="100"
                        placeholder="e.g. 95"
                        value={ipePercent}
                        onChange={(e) => setIpePercent(e.target.value)}
                        style={{ marginLeft: '6px', width: '78px', padding: '4px 8px', borderRadius: '7px', border: '1.5px solid #cbd5e1', fontWeight: 800, fontSize: '12px' }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>Gender (33.3% Quota):</span>
                    <button type="button" onClick={() => setSelectedGender('BOYS')} style={{ padding: '4px 10px', borderRadius: '7px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', border: '1px solid #cbd5e1', background: selectedGender === 'BOYS' ? '#1d4ed8' : '#ffffff', color: selectedGender === 'BOYS' ? '#ffffff' : '#334155' }}>👦 Boys</button>
                    <button type="button" onClick={() => setSelectedGender('GIRLS')} style={{ padding: '4px 10px', borderRadius: '7px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', border: '1px solid #cbd5e1', background: selectedGender === 'GIRLS' ? '#be185d' : '#ffffff', color: selectedGender === 'GIRLS' ? '#ffffff' : '#334155' }}>👧 Girls</button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569', marginRight: '3px' }}>Category:</span>
                  {EAPCET_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      title={cat.note}
                      style={{
                        padding: '3px 9px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        border: selectedCategory === cat.id ? '1px solid #1d4ed8' : '1px solid #cbd5e1',
                        background: selectedCategory === cat.id ? '#1d4ed8' : '#ffffff',
                        color: selectedCategory === cat.id ? '#ffffff' : '#334155',
                      }}
                    >
                      {cat.label}
                    </button>
                  ))}
                  <span style={{ fontSize: '11px', color: '#475569', fontWeight: 600, marginLeft: '6px' }}>
                    • {activeCatObj.note}
                  </span>
                </div>
              </div>
            )}

            <div className="eapcet-note-pg-row">
              <div className="eapcet-note-text">
                ℹ️ Official State Portals:{' '}
                <a href={EAPCET_PORTALS.AP.url} target="_blank" rel="noopener noreferrer" style={{ color: '#0369a1', fontWeight: 800 }}>AP EAPCET ↗</a>
                {' • '}
                <a href={EAPCET_PORTALS.TG.url} target="_blank" rel="noopener noreferrer" style={{ color: '#6d28d9', fontWeight: 800 }}>TG EAPCET ↗</a>
                {' • '}Showing {visibleColleges.length} of {filteredColleges.length} featured colleges (verify final phase cutoffs on official portals).
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <select
                  aria-label="Colleges per page"
                  value={pageSize}
                  onChange={(e) => {
                    const v = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                    setPageSize(v);
                    setCurrentPage(1);
                  }}
                  style={{ border: '1.5px solid #cbd5e1', borderRadius: '7px', padding: '4px 8px', fontSize: '12px', fontWeight: 800, background: '#ffffff', color: '#0f172a', cursor: 'pointer' }}
                >
                  {PAGE_SIZE_OPTIONS.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                  <option value="ALL">All</option>
                </select>

                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <button type="button" className="eapcet-pg-arrow" onClick={() => setCurrentPage(Math.max(1, safePage - 1))} disabled={safePage <= 1}>‹</button>
                  {pageItems.map((item, i) =>
                    item === '...' ? (
                      <span key={`d-${i}`} style={{ padding: '0 4px', fontSize: '12px', fontWeight: 800 }}>...</span>
                    ) : (
                      <button key={item} type="button" className={`eapcet-pg-num ${safePage === item ? 'active' : ''}`} onClick={() => setCurrentPage(item)}>{item}</button>
                    )
                  )}
                  <button type="button" className="eapcet-pg-arrow" onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))} disabled={safePage >= totalPages}>›</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Optional 6 Admission Pathways Drawer */}
        {showPathways && (
          <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #f0f9ff 50%, #ecfdf5 100%)', border: '1.5px solid #38bdf8', borderRadius: '16px', padding: '14px 16px', marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>🎓 Complete Guide: 6 Official Ways to Get an Engineering Seat in AP &amp; Telangana Colleges</strong>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>
                AP Rank = 75% EAPCET + 25% IPE • TG Rank = 100% EAPCET Marks
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' }}>
              {EAPCET_ADMISSION_PATHWAYS.map((pw) => (
                <div key={pw.id} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderLeft: `4px solid ${pw.accent}`, borderRadius: '11px', padding: '10px 12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>{pw.title}</span>
                    <span style={{ fontSize: '10px', fontWeight: 800, color: pw.accent, background: '#f8fafc', padding: '2px 7px', borderRadius: '999px', border: '1px solid #e2e8f0' }}>{pw.share}</span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.45 }}>{pw.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Colleges Grid */}
        <div className="eapcet-cards-grid">
          {visibleColleges.map((c) => {
            const isTG = c.state === 'TG';
            const stateLabel = isTG ? `Telangana • ${c.region} Region` : `Andhra Pradesh • ${c.region} Region`;
            const isGovt = c.catBPct === 0;
            const bCodeFilter = branchFilter !== 'ALL' ? branchFilter.split(' — ')[0] : null;
            const shownBranches = bCodeFilter ? c.branches.filter((b) => b.code === bCodeFilter) : c.branches;

            return (
              <div key={c.code} style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '16px', padding: '14px 16px', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ background: '#0f172a', color: '#fde047', fontSize: '11px', fontWeight: 900, padding: '3px 8px', borderRadius: '7px' }}>CODE: {c.code}</span>
                    <span style={{ background: isTG ? '#faf5ff' : '#eff6ff', color: isTG ? '#7e22ce' : '#1d4ed8', border: `1px solid ${isTG ? '#e9d5ff' : '#bfdbfe'}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{stateLabel}</span>
                    <span style={{ background: isGovt ? '#eff6ff' : '#ecfdf5', color: isGovt ? '#1d4ed8' : '#047857', border: `1px solid ${isGovt ? '#bfdbfe' : '#a7f3d0'}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{c.type}</span>
                    {c.womenOnly && <span style={{ background: '#fdf2f8', color: '#be185d', border: '1px solid #fbcfe8', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>Women Campus</span>}
                  </div>
                  <a href={c.website} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11.5px', fontWeight: 800, color: '#0284c7', textDecoration: 'none' }}>
                    🌐 {c.website.replace(/^https?:\/\/(www\.)?/, '')} ↗
                  </a>
                </div>

                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0f172a' }}>{c.name}</h3>
                  <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>📍 {c.address}</div>
                </div>

                {/* Quota Split Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '9px', padding: '5px 10px', fontSize: '11px', fontWeight: 700 }}>
                  <span style={{ color: '#047857', whiteSpace: 'nowrap' }}>{c.catAPct}% Cat-A (Convener)</span>
                  <div style={{ flex: 1, height: '7px', borderRadius: '999px', background: '#fde68a', overflow: 'hidden' }}>
                    <div style={{ width: `${c.catAPct}%`, height: '100%', background: '#059669' }} />
                  </div>
                  <span style={{ color: isGovt ? '#64748b' : '#b45309', whiteSpace: 'nowrap' }}>
                    {isGovt ? '0% Mgmt' : `${c.catBPct}% Cat-B (JEE/EAPCET/IPE)`}
                  </span>
                </div>

                {/* Branches Table */}
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
                  <table className="eapcet-table">
                    <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <tr>
                        <th>Branch</th>
                        <th>Program Name</th>
                        <th style={{ textAlign: 'center' }}>Cat-A</th>
                        {showRankPredictor && <th style={{ textAlign: 'center' }}>Est. Tier ({selectedCategory})</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {shownBranches.map((br) => {
                        const match = showRankPredictor && parsedRank > 0
                          ? getBranchMatchBadge(parsedRank, br.ocCeiling, activeCatObj.factor, selectedGender)
                          : null;
                        return (
                          <tr key={br.code} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '1px 6px', borderRadius: '5px', fontWeight: 800, fontSize: '10.5px' }}>{br.code}</span>
                            </td>
                            <td style={{ fontWeight: 600, color: '#334155' }}>{br.name}</td>
                            <td style={{ textAlign: 'center', fontWeight: 800, color: '#059669' }}>{br.catA}</td>
                            {showRankPredictor && (
                              <td style={{ textAlign: 'center' }}>
                                {match ? (
                                  <span style={{ background: match.bg, color: match.color, border: `1px solid ${match.border}`, padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 800, whiteSpace: 'nowrap' }}>
                                    {match.text}
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 700 }}>
                                    ~{Math.round(br.ocCeiling * activeCatObj.factor * (selectedGender === 'GIRLS' ? 1.15 : 1)).toLocaleString('en-IN')}
                                  </span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!isGovt && parsedIpe > 0 && (
                  <div style={{ background: '#fffbeb', border: '1px dashed #f59e0b', borderRadius: '8px', padding: '5px 9px', fontSize: '11px', fontWeight: 700, color: '#92400e' }}>
                    💼 Cat-B Management Eligible (Your IPE: {parsedIpe}% MPC • Priority: JEE Main → EAPCET → IPE %)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default EapcetDirectoryPage;
