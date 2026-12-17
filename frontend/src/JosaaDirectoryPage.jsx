import React, { useMemo, useState } from 'react';
import { JOSAA_INSTITUTES, JOSAA_SUMMARY } from './data/josaa2026Data';

const CATEGORY_PILLS = [
  { label: 'OPEN', bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
  { label: 'EWS',  bg: '#ecfeff', border: '#a5f3fc', color: '#0e7490' },
  { label: 'OBC',  bg: '#fffbeb', border: '#fde68a', color: '#b45309' },
  { label: 'SC',   bg: '#f5f3ff', border: '#ddd6fe', color: '#6d28d9' },
  { label: 'ST',   bg: '#fdf2f8', border: '#fbcfe8', color: '#be185d' },
];

const TYPE_META = {
  IIT: {
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    tag: '#dbeafe',
    badge: 'IIT / IISc • JEE Advanced',
  },
  'NIT + IIEST': {
    color: '#059669',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    tag: '#dcfce7',
    badge: 'NIT / IIEST • JEE Main',
  },
  IIIT: {
    color: '#7c3aed',
    bg: '#faf5ff',
    border: '#e9d5ff',
    tag: '#f3e8ff',
    badge: 'IIIT • JEE Main',
  },
  GFTI: {
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    tag: '#fef3c7',
    badge: 'GFTI • JEE Main',
  },
};

const BRANCH_CATEGORIES = [
  { value: 'cat:cse', label: 'Computer Science & Engg (CSE / Computing)', keys: ['computer science', 'computer engineering', '(cse)'] },
  { value: 'cat:it', label: 'Information Technology (IT)', keys: ['information technology'] },
  { value: 'cat:ai', label: 'AI / Data Science / Machine Learning', keys: ['artificial intelligence', 'data science', 'data analytics', 'machine learning', 'robotics'] },
  { value: 'cat:mnc', label: 'Mathematics & Computing', keys: ['mathematics and computing', 'mathematics & computing', 'computational'] },
  { value: 'cat:ece', label: 'Electronics, Comm. & VLSI (ECE)', keys: ['electronics', 'communication', 'vlsi', 'microelectronics', 'semiconductor'] },
  { value: 'cat:ee', label: 'Electrical Engineering (EE / EEE)', keys: ['electrical'] },
  { value: 'cat:me', label: 'Mechanical & Mechatronics (ME)', keys: ['mechanical', 'mechatronics', 'automobile'] },
  { value: 'cat:ce', label: 'Civil Engineering (CE)', keys: ['civil'] },
  { value: 'cat:che', label: 'Chemical & Polymer Engineering', keys: ['chemical', 'polymer', 'plastic'] },
  { value: 'cat:aero', label: 'Aerospace & Aeronautical Engg', keys: ['aerospace', 'aeronautical', 'aviation'] },
  { value: 'cat:meta', label: 'Metallurgy, Materials & Ceramic', keys: ['metallurg', 'materials', 'ceramic'] },
  { value: 'cat:ep', label: 'Engineering Physics & Engineering Science', keys: ['engineering physics', 'engineering science'] },
  { value: 'cat:prod', label: 'Production, Industrial & Manufacturing', keys: ['production', 'industrial', 'manufacturing'] },
  { value: 'cat:mine', label: 'Mining, Petroleum & Earth Sciences', keys: ['mining', 'mineral', 'petroleum', 'geology', 'geophysics', 'geotechnical'] },
  { value: 'cat:bio', label: 'Biotechnology, Biomedical & Bio Engg', keys: ['bio', 'biomedical'] },
  { value: 'cat:arch', label: 'Architecture & Planning (B.Arch / B.Plan)', keys: ['architecture', 'planning'] },
  { value: 'cat:agri', label: 'Agriculture, Food, Textile & Carpet Tech', keys: ['agricult', 'food', 'textile', 'carpet', 'handloom', 'dairy'] },
  { value: 'cat:sci', label: 'B.S. / Int. M.Sc (Physics, Chem, Maths, Eco)', keys: ['economics', 'chemistry', 'physics', 'mathematics', 'life science'] },
  { value: 'cat:mba', label: 'B.Tech + MBA (5-Year Dual Degree)', keys: ['mba', 'business'] },
];

const matchesBranchFilter = (progName, branchFilter) => {
  if (!branchFilter || branchFilter === 'ALL') return true;
  if (branchFilter.startsWith('exact:')) {
    return progName === branchFilter.slice(6);
  }
  const cat = BRANCH_CATEGORIES.find((c) => c.value === branchFilter);
  if (!cat) return true;
  const lower = progName.toLowerCase();
  return cat.keys.some((k) => lower.includes(k));
};

const formatProgramLabel = (name) =>
  name
    .replace(' (4 Years, Bachelor of Technology)', ' (B.Tech)')
    .replace(' (5 Years, Bachelor and Master of Technology (Dual Degree))', ' (5Y Dual)')
    .replace(' (5 Years, B.Tech. + M.Tech./MS (Dual Degree))', ' (5Y Dual)')
    .replace(' (5 Years, Bachelor of Technology and MBA (Dual Degree))', ' (5Y B.Tech+MBA)')
    .replace(' (4 Years, Bachelor of Science)', ' (B.S.)')
    .replace(' (5 Years, Bachelor of Architecture)', ' (B.Arch)');

const normalizeUrl = (raw) => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export const JosaaMainBanner = ({ onOpenDirectory }) => {
  const iit = JOSAA_SUMMARY.IIT;
  const nit = JOSAA_SUMMARY['NIT + IIEST'];
  const iiit = JOSAA_SUMMARY.IIIT;
  const gfti = JOSAA_SUMMARY.GFTI;

  const cards = [
    {
      label: `🏛️ ${iit.insts} IITs (+ IISc)`,
      total: iit.gn + iit.fo,
      gn: iit.gn,
      fo: iit.fo,
      accent: '#2563eb',
      labelColor: '#1d4ed8',
    },
    {
      label: `🏫 ${nit.insts} NITs (+ IIEST)`,
      total: nit.gn + nit.fo,
      gn: nit.gn,
      fo: nit.fo,
      accent: '#059669',
      labelColor: '#059669',
    },
    {
      label: `💻 ${iiit.insts} IIITs`,
      total: iiit.gn + iiit.fo,
      gn: iiit.gn,
      fo: iiit.fo,
      accent: '#7c3aed',
      labelColor: '#7c3aed',
    },
    {
      label: `⚙️ ${gfti.insts} GFTIs`,
      total: gfti.gn + gfti.fo,
      gn: gfti.gn,
      fo: gfti.fo,
      accent: '#d97706',
      labelColor: '#b45309',
    },
  ];

  const totalInsts = iit.insts + nit.insts + iiit.insts + gfti.insts;
  const totalSeats = cards.reduce((acc, c) => acc + c.total, 0);

  return (
    <div style={{ width: '100%', padding: '0 4% 26px 4%', boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      <style>{`
        .josaa-banner-box {
          width: 100%;
          max-width: 1200px;
          background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 52%, #ecfdf5 100%);
          color: #0f172a;
          border-radius: 24px;
          padding: 24px 28px;
          box-shadow: 0 12px 32px -5px rgba(67, 56, 202, 0.14);
          border: 1.5px solid #c7d2fe;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .josaa-banner-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .josaa-stat-card {
          background: rgba(255, 255, 255, 0.94);
          color: #0f172a;
          border: 1px solid rgba(203, 213, 225, 0.95);
          border-radius: 14px;
          padding: 12px 15px;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
          cursor: pointer;
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .josaa-stat-card:hover {
          transform: translateY(-6px);
          border-color: #818cf8;
          box-shadow: 0 14px 28px -4px rgba(67, 56, 202, 0.20);
        }
        .josaa-cta-btn {
          background: linear-gradient(135deg, #4338ca 0%, #2563eb 100%);
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 800;
          padding: 13px 22px;
          border-radius: 12px;
          border: none;
          cursor: pointer;
          box-shadow: 0 8px 20px rgba(67, 56, 202, 0.26);
          transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        .josaa-cta-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 26px rgba(67, 56, 202, 0.36);
        }
        @media (max-width: 900px) {
          .josaa-banner-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .josaa-banner-box {
            padding: 18px 16px;
          }
        }
        @media (max-width: 520px) {
          .josaa-banner-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="josaa-banner-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
              <span style={{ background: '#4338ca', color: '#ffffff', fontSize: '10.5px', fontWeight: 800, padding: '3px 11px', borderRadius: '999px', letterSpacing: '0.4px' }}>
                🏛️ JOSAA 2026-27 OFFICIAL DIRECTORY
              </span>
              <span style={{ background: '#ffffff', color: '#059669', border: '1px solid #86efac', fontSize: '10.5px', fontWeight: 800, padding: '3px 11px', borderRadius: '999px' }}>
                {totalInsts} Institutes • {totalSeats.toLocaleString('en-IN')} Verified Seats
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.2px' }}>
              IIT, NIT, IIIT &amp; GFTI Institutes — Addresses, Branches &amp; Gender-Wise Seats
            </h2>
            <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#334155', lineHeight: 1.45 }}>
              Explore complete official campus addresses, branch-wise intake, and Gender-Neutral + Female-Only category seat matrix across India.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button type="button" onClick={onOpenDirectory} className="josaa-cta-btn">
              Explore All {totalInsts} Institutes &amp; Seats →
            </button>
          </div>
        </div>

        <div className="josaa-banner-grid">
          {cards.map((c) => (
            <div
              key={c.label}
              onClick={onOpenDirectory}
              className="josaa-stat-card"
              style={{ borderTop: `4px solid ${c.accent}` }}
            >
              <div style={{ fontSize: '11.5px', fontWeight: 800, color: c.labelColor }}>{c.label}</div>
              <div style={{ fontSize: '19px', fontWeight: 900, margin: '2px 0' }}>{c.total.toLocaleString('en-IN')} Seats</div>
              <div style={{ fontSize: '11px', color: '#475569' }}>
                Gender-Neutral: <b>{c.gn.toLocaleString('en-IN')}</b> • Female-Only: <b style={{ color: '#be185d' }}>{c.fo.toLocaleString('en-IN')}</b>
              </div>
            </div>
          ))}
        </div>

        <div style={{ background: 'rgba(255,255,255,0.85)', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', fontWeight: 700, color: '#1e293b', flexWrap: 'wrap', gap: '8px' }}>
          <span>✅ Official Campus Addresses &amp; PIN Codes</span>
          <span>✅ 1,458 Branch &amp; Quota Rows (OPEN / EWS / OBC-NCL / SC / ST)</span>
          <span>✅ Filters: Institute • State • Branch • Gender (All / Gender-Neutral / Female-Only)</span>
        </div>
      </div>
    </div>
  );
};

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const getPaginationItems = (current, total) => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, '...', total];
  if (current >= total - 2) return [1, '...', total - 2, total - 1, total];
  return [1, '...', current - 1, current, current + 1, '...', total];
};

export default function JosaaDirectoryPage({ onBack }) {
  const [instType, setInstType] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('BOTH');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCards, setExpandedCards] = useState({});
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const stateList = useMemo(() => {
    const s = Array.from(new Set(JOSAA_INSTITUTES.map((item) => item.s))).sort();
    return s;
  }, []);

  const exactProgramList = useMemo(() => {
    const progs = new Set();
    for (const inst of JOSAA_INSTITUTES) {
      if (instType !== 'ALL' && inst.t !== instType) continue;
      if (stateFilter !== 'ALL' && inst.s !== stateFilter) continue;
      for (const br of inst.b) {
        progs.add(br.p);
      }
    }
    return Array.from(progs).sort((a, b) => a.localeCompare(b));
  }, [instType, stateFilter]);

  const { filteredList, totalMatchingSeats } = useMemo(() => {
    const qv = searchQuery.trim().toLowerCase();
    const out = [];
    let seatSum = 0;

    for (const inst of JOSAA_INSTITUTES) {
      if (instType !== 'ALL' && inst.t !== instType) continue;
      if (stateFilter !== 'ALL' && inst.s !== stateFilter) continue;

      let branches = inst.b;
      if (branchFilter !== 'ALL') {
        branches = branches.filter((x) => matchesBranchFilter(x.p, branchFilter));
        if (branches.length === 0) continue;
      }

      if (qv) {
        const hay = `${inst.n} ${inst.a} ${inst.s} ${inst.p} ${inst.c} ${inst.t}`.toLowerCase();
        if (!hay.includes(qv)) {
          const bMatch = branches.filter((x) => x.p.toLowerCase().includes(qv));
          if (bMatch.length === 0) continue;
          branches = bMatch;
        }
      }

      let instSeats = 0;
      for (const br of branches) {
        const gn = genderFilter === 'BOTH' || genderFilter === 'NEUTRAL' ? br.gn : 0;
        const fo = genderFilter === 'BOTH' || genderFilter === 'FEMALE' ? br.fo : 0;
        instSeats += gn + fo;
      }
      if (genderFilter === 'FEMALE' && instSeats === 0) continue;

      seatSum += instSeats;
      out.push({ inst, branches, instSeats });
    }

    return { filteredList: out, totalMatchingSeats: seatSum };
  }, [instType, stateFilter, branchFilter, genderFilter, searchQuery]);

  const totalCount = filteredList.length;
  const numericPageSize = pageSize === 'ALL' ? Math.max(1, totalCount) : pageSize;
  const totalPages = pageSize === 'ALL' ? 1 : Math.max(1, Math.ceil(totalCount / numericPageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * numericPageSize;
  const shownCards = pageSize === 'ALL' ? filteredList : filteredList.slice(startIdx, startIdx + numericPageSize);
  const pageItems = getPaginationItems(safePage, totalPages);
  const showNeutral = genderFilter === 'BOTH' || genderFilter === 'NEUTRAL';
  const showFemale = genderFilter === 'BOTH' || genderFilter === 'FEMALE';

  const scrollCardsToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setInstType('ALL');
    setStateFilter('ALL');
    setBranchFilter('ALL');
    setGenderFilter('BOTH');
    setSearchQuery('');
    setExpandedCards({});
    setPageSize(10);
    setCurrentPage(1);
    scrollCardsToTop();
  };

  const toggleExpand = (code) => {
    setExpandedCards((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const handleTypeSelect = (val) => {
    setInstType(val);
    setCurrentPage(1);
    scrollCardsToTop();
  };

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === safePage) return;
    setCurrentPage(page);
    scrollCardsToTop();
  };

  return (
    <div className="josaa-dir-root">
      <style>{`
        .josaa-dir-root {
          min-height: 100vh;
          width: 100%;
          background: #f1f5f9;
          padding: 0 4% 48px;
          box-sizing: border-box;
          font-family: "Segoe UI", Roboto, sans-serif;
          color: #0f172a;
        }
        .josaa-page-shell {
          width: 100%;
          max-width: 1240px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .josaa-sticky-header {
          position: sticky;
          top: 0;
          z-index: 40;
          background: #f1f5f9;
          padding: 6px 0 6px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .josaa-cards-scroll {
          padding-top: 0;
        }
        .josaa-cards-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .josaa-filters-row2 {
          display: grid;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.4fr) auto auto;
          gap: 12px;
          align-items: center;
          border-top: 1px solid #f1f5f9;
          padding-top: 8px;
        }
        .josaa-pill-btn {
          padding: 6px 13px;
          border-radius: 999px;
          font-size: 11.5px;
          font-weight: 800;
          cursor: pointer;
          border: 1.5px solid transparent;
          transition: all 0.16s ease;
        }
        .josaa-pill-btn.active {
          background: #1d4ed8 !important;
          color: #ffffff !important;
          border-color: #1e40af !important;
          box-shadow: 0 4px 12px rgba(29, 78, 216, 0.30);
        }
        .josaa-gbtn {
          padding: 5px 11px;
          border-radius: 7px;
          font-size: 11.5px;
          font-weight: 800;
          border: none;
          background: transparent;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.15s ease;
        }
        .josaa-gbtn.active {
          background: #0f172a !important;
          color: #ffffff !important;
          box-shadow: 0 2px 6px rgba(15, 23, 42, 0.25);
        }
        .josaa-pg-arrow {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          border: none;
          background: #e2e8f0;
          color: #0f172a;
          font-size: 13px;
          font-weight: 900;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .josaa-pg-arrow:hover:not(:disabled) {
          background: #cbd5e1;
        }
        .josaa-pg-arrow:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .josaa-pg-num {
          min-width: 25px;
          height: 25px;
          padding: 0 6px;
          border-radius: 6px;
          border: none;
          background: transparent;
          color: #334155;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .josaa-pg-num:hover {
          background: #f1f5f9;
        }
        .josaa-pg-num.active {
          background: #2563eb;
          color: #ffffff;
        }
        .josaa-table {
          width: 100%;
          border-collapse: collapse;
        }
        .josaa-table th, .josaa-table td {
          padding: 6px 8px;
          font-size: 11.5px;
          text-align: left;
        }
        .josaa-table th:nth-child(n+2), .josaa-table td:nth-child(n+2) {
          text-align: center;
        }
        .josaa-note-pg-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          border-top: 1px solid #f1f5f9;
          padding-top: 7px;
          flex-wrap: nowrap;
        }
        .josaa-note-text {
          min-width: 0;
          flex: 1;
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        @media (max-width: 980px) {
          .josaa-dir-root {
            padding: 0 4% 40px;
          }
          .josaa-sticky-header {
            position: static;
            padding: 14px 0 10px;
          }
          .josaa-cards-grid {
            grid-template-columns: 1fr;
          }
          .josaa-filters-row2 {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          }
          .josaa-note-pg-row {
            flex-wrap: wrap;
          }
          .josaa-note-text {
            white-space: normal;
          }
        }
        @media (max-width: 600px) {
          .josaa-filters-row2 {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="josaa-page-shell">
        <div className="josaa-sticky-header">
        {/* Top Hero Header */}
        <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #312e81 100%)', color: '#ffffff', padding: '13px 20px', borderRadius: '18px', boxShadow: '0 10px 24px rgba(15, 23, 42, 0.18)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onBack}
              style={{ background: 'rgba(255,255,255,0.14)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.32)', padding: '8px 14px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 800, cursor: 'pointer' }}
            >
              ← Back to Home
            </button>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#fde047', letterSpacing: '0.5px' }}>
                OFFICIAL JOSAA 2026-27 PARTICIPATING INSTITUTES &amp; SEAT MATRIX
              </div>
              <h1 style={{ margin: '1px 0 0', fontSize: '20px', fontWeight: 900, color: '#ffffff' }}>
                All 138 IIT, NIT (+ IIEST), IIIT &amp; GFTI Institutes — 67,323 Seats
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', fontSize: '12px', fontWeight: 800, flexWrap: 'wrap' }}>
            <div style={{ background: 'rgba(255,255,255,0.12)', padding: '6px 12px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.2)' }}>
              Showing {filteredList.length} Colleges
            </div>
            <div style={{ background: '#10b981', color: '#ffffff', padding: '6px 12px', borderRadius: '9px' }}>
              {totalMatchingSeats.toLocaleString('en-IN')} Matching Seats
            </div>
          </div>
        </div>

        {/* 4 Filters + Search Bar */}
        <div style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '15px', padding: '11px 16px', boxShadow: '0 6px 20px rgba(15, 23, 42, 0.05)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className={`josaa-pill-btn ${instType === 'ALL' ? 'active' : ''}`} style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }} onClick={() => handleTypeSelect('ALL')}>All ({JOSAA_INSTITUTES.length})</button>
              <button type="button" className={`josaa-pill-btn ${instType === 'IIT' ? 'active' : ''}`} style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }} onClick={() => handleTypeSelect('IIT')}>IIT + IISc ({JOSAA_SUMMARY.IIT.insts})</button>
              <button type="button" className={`josaa-pill-btn ${instType === 'NIT + IIEST' ? 'active' : ''}`} style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }} onClick={() => handleTypeSelect('NIT + IIEST')}>NIT + IIEST ({JOSAA_SUMMARY['NIT + IIEST'].insts})</button>
              <button type="button" className={`josaa-pill-btn ${instType === 'IIIT' ? 'active' : ''}`} style={{ background: '#faf5ff', color: '#7e22ce', borderColor: '#e9d5ff' }} onClick={() => handleTypeSelect('IIIT')}>IIIT ({JOSAA_SUMMARY.IIIT.insts})</button>
              <button type="button" className={`josaa-pill-btn ${instType === 'GFTI' ? 'active' : ''}`} style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }} onClick={() => handleTypeSelect('GFTI')}>GFTI ({JOSAA_SUMMARY.GFTI.insts})</button>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder="🔍 Search college, city, state, PIN or branch..."
              style={{ width: '325px', maxWidth: '100%', border: '1.5px solid #cbd5e1', borderRadius: '9px', padding: '7px 12px', fontSize: '12px', fontWeight: 700, background: '#f8fafc', color: '#0f172a', outline: 'none' }}
            />
          </div>

          <div className="josaa-filters-row2">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', flexShrink: 0 }}>1. State:</span>
              <select
                value={stateFilter}
                onChange={(e) => { setStateFilter(e.target.value); setCurrentPage(1); scrollCardsToTop(); }}
                style={{ flex: 1, width: '100%', maxWidth: '100%', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', border: '1.5px solid #cbd5e1', borderRadius: '9px', padding: '7px 10px', fontSize: '12px', fontWeight: 700, background: '#f8fafc', color: '#0f172a' }}
              >
                <option value="ALL">All States ({stateList.length} States/UTs)</option>
                {stateList.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap', flexShrink: 0 }}>2. Branch:</span>
              <select
                value={branchFilter}
                title={branchFilter.startsWith('exact:') ? formatProgramLabel(branchFilter.slice(6)) : undefined}
                onChange={(e) => { setBranchFilter(e.target.value); setCurrentPage(1); scrollCardsToTop(); }}
                style={{ flex: 1, width: '100%', maxWidth: '100%', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', border: '1.5px solid #cbd5e1', borderRadius: '9px', padding: '7px 10px', fontSize: '12px', fontWeight: 700, background: '#f8fafc', color: '#0f172a' }}
              >
                <option value="ALL">All Branches ({exactProgramList.length} Programs • 1,458 Rows)</option>
                <optgroup label="── Popular Branch Categories ──">
                  {BRANCH_CATEGORIES.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </optgroup>
                <optgroup label={`── All Specific JoSAA Programs (${exactProgramList.length}) ──`}>
                  {exactProgramList.map((prog) => (
                    <option key={prog} value={`exact:${prog}`}>{formatProgramLabel(prog)}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap' }}>3. Gender:</span>
              <div style={{ display: 'flex', gap: '3px', background: '#f1f5f9', padding: '3px', borderRadius: '8px', flexShrink: 0 }}>
                <button type="button" className={`josaa-gbtn ${genderFilter === 'BOTH' ? 'active' : ''}`} onClick={() => { setGenderFilter('BOTH'); setCurrentPage(1); }}>All Pools</button>
                <button type="button" className={`josaa-gbtn ${genderFilter === 'NEUTRAL' ? 'active' : ''}`} style={{ color: '#0f766e' }} onClick={() => { setGenderFilter('NEUTRAL'); setCurrentPage(1); }}>Gender-Neutral</button>
                <button type="button" className={`josaa-gbtn ${genderFilter === 'FEMALE' ? 'active' : ''}`} style={{ color: '#be185d' }} onClick={() => { setGenderFilter('FEMALE'); setCurrentPage(1); }}>Female-Only</button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', color: '#334155', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              ↺ Reset
            </button>
          </div>

          <div className="josaa-note-pg-row">
            <div
              className="josaa-note-text"
              title="Gender-Neutral seats are open to both Male & Female candidates. Female-Only seats are reserved exclusively for Female candidates (incl. supernumerary)."
            >
              ℹ️ <b>Gender-Neutral:</b> Open to Male &amp; Female • <b>Female-Only:</b> Reserved excl. for Female (incl. supernumerary).
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
              <select
                aria-label="Colleges per page"
                value={pageSize}
                onChange={(e) => {
                  const v = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                  setPageSize(v);
                  setCurrentPage(1);
                  scrollCardsToTop();
                }}
                style={{ border: '1.5px solid #cbd5e1', borderRadius: '7px', padding: '4px 8px', fontSize: '12px', fontWeight: 800, background: '#ffffff', color: '#0f172a', cursor: 'pointer' }}
              >
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>{sz}</option>
                ))}
                <option value="ALL">All</option>
              </select>

              <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                <button
                  type="button"
                  className="josaa-pg-arrow"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                >
                  ‹
                </button>
                {pageItems.map((item, idx) =>
                  item === '...' ? (
                    <span key={`dots-${idx}`} style={{ padding: '0 4px', fontSize: '12px', fontWeight: 800, color: '#64748b' }}>...</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      className={`josaa-pg-num ${safePage === item ? 'active' : ''}`}
                      onClick={() => handlePageChange(item)}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="josaa-pg-arrow"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>
        </div>

        {/* Scrollable Page Institute Cards Grid */}
        <div className="josaa-cards-scroll">
        {shownCards.length === 0 ? (
          <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '16px', padding: '42px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: '30px', marginBottom: '8px' }}>🔍</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>No Matching Institutes Found</div>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '6px 0 14px' }}>Try resetting filters or changing State / Branch selection.</p>
            <button type="button" onClick={handleReset} style={{ background: '#1d4ed8', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '9px', fontSize: '12.5px', fontWeight: 800, cursor: 'pointer' }}>
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="josaa-cards-grid">
            {shownCards.map(({ inst, branches, instSeats }) => {
              const sty = TYPE_META[inst.t] || TYPE_META.GFTI;
              const isExp = !!expandedCards[inst.c];
              const rowsToShow = isExp || branchFilter !== 'ALL' ? branches : branches.slice(0, 4);
              const hasMoreBranches = branches.length > 4 && branchFilter === 'ALL';
              const webHref = normalizeUrl(inst.w);

              return (
                <div key={inst.c} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderTop: `4.5px solid ${sty.color}`, borderRadius: '16px', padding: '15px 18px', boxShadow: '0 6px 18px rgba(15, 23, 42, 0.05)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <span style={{ background: sty.tag, color: sty.color, fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{sty.badge}</span>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748b' }}>Code: {inst.c} • {inst.s}</span>
                      </div>
                      <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>{inst.n}</h3>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px', lineHeight: 1.4 }}>📍 {inst.a}</div>
                      {webHref && (
                        <div style={{ fontSize: '11px', marginTop: '3px' }}>
                          🌐 <a href={webHref} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'none' }}>{inst.w}</a>
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', background: sty.bg, border: `1px solid ${sty.border}`, borderRadius: '10px', padding: '6px 11px', flexShrink: 0 }}>
                      <div style={{ fontSize: '9px', fontWeight: 800, color: sty.color }}>SEATS</div>
                      <div style={{ fontSize: '16px', fontWeight: 900, color: sty.color }}>{instSeats.toLocaleString('en-IN')}</div>
                    </div>
                  </div>

                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflowX: 'auto' }}>
                    <table className="josaa-table">
                      <thead>
                        <tr style={{ background: '#f8fafc', color: '#334155', fontWeight: 800, borderBottom: '1px solid #e2e8f0' }}>
                          <th>Branch &amp; Category Split</th>
                          <th>Quota</th>
                          {showNeutral && <th style={{ color: '#0f766e' }}>Gender-Neutral</th>}
                          {showFemale && <th style={{ color: '#be185d' }}>Female-Only</th>}
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rowsToShow.map((br, idx) => {
                          const rowTot = (showNeutral ? br.gn : 0) + (showFemale ? br.fo : 0);
                          const cats = [0, 1, 2, 3, 4].map((i) => (showNeutral ? br.gc[i] : 0) + (showFemale ? br.fc[i] : 0));
                          return (
                            <tr key={`${inst.c}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 ? '#fafcff' : '#ffffff' }}>
                              <td>
                                <div style={{ fontWeight: 700, color: '#0f172a' }}>{formatProgramLabel(br.p)}</div>
                                <div style={{ fontSize: '10px', marginTop: '4px', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                  {CATEGORY_PILLS.map((cp, ci) => (
                                    <span
                                      key={cp.label}
                                      style={{
                                        background: cp.bg,
                                        border: `1px solid ${cp.border}`,
                                        color: cp.color,
                                        borderRadius: '5px',
                                        padding: '1.5px 6px',
                                        fontWeight: 800,
                                      }}
                                    >
                                      {cp.label}:{cats[ci]}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td>
                                <span style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', fontWeight: 800, fontSize: '10px', display: 'inline-block' }}>
                                  {br.q}
                                </span>
                              </td>
                              {showNeutral && <td style={{ color: '#0f766e', fontWeight: 800 }}>{br.gn}</td>}
                              {showFemale && <td style={{ color: '#be185d', fontWeight: 800 }}>{br.fo}</td>}
                              <td><b>{rowTot}</b></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {hasMoreBranches ? (
                    <button
                      type="button"
                      onClick={() => toggleExpand(inst.c)}
                      style={{ alignSelf: 'flex-end', border: 'none', background: 'none', color: sty.color, fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', padding: 0 }}
                    >
                      {isExp ? '▲ Show fewer rows' : `+ Show all ${branches.length} branches / quotas ▾`}
                    </button>
                  ) : (
                    <div style={{ fontSize: '10.5px', color: sty.color, fontWeight: 700, textAlign: 'right' }}>
                      All {branches.length} matching rows shown ✓
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        </div>
      </div>
    </div>
  );
}
