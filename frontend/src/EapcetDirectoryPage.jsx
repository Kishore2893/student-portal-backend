import React, { useEffect, useMemo, useState } from 'react';
import {
  EAPCET_ADMISSION_PATHWAYS,
  EAPCET_CATEGORIES,
  EAPCET_COLLEGES,
  EAPCET_PORTALS,
} from './data/eapcetCollegesData';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const getPaginationItems = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, '...', total];
  if (current >= total - 2) return [1, '...', total - 3, total - 2, total - 1, total];
  return [1, '...', current - 1, current, current + 1, '...', total];
};

export const EapcetMainBanner = ({ onOpenDirectory }) => {
  const [liveBanner, setLiveBanner] = useState({
    apColleges: EAPCET_PORTALS.AP.officialColleges,
    apSeats: EAPCET_PORTALS.AP.officialSeats,
    apCourses: EAPCET_PORTALS.AP.officialCourses,
    tgColleges: EAPCET_PORTALS.TG.officialColleges,
    tgListed: EAPCET_PORTALS.TG.listedCount,
    tgLive: false,
  });

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    fetch('https://student-portal-backend-vo2b.onrender.com/api/eapcet-live-sync', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.success) return;
        const apRows = Array.isArray(json.ap?.colleges) ? json.ap.colleges : [];
        const tgRows = Array.isArray(json.tg?.colleges) ? json.tg.colleges : [];
        setLiveBanner((prev) => {
          let nextApSeats = prev.apSeats;
          let nextApCourses = prev.apCourses;
          let nextApColleges = prev.apColleges;
          if (json.ap?.live && apRows.length > 0) {
            nextApColleges = apRows.length;
            nextApSeats = apRows.reduce((s, c) => s + (c.seats || 0), 0);
            const bSet = new Set();
            apRows.forEach((c) => (c.b || []).forEach((br) => bSet.add(br.c)));
            if (bSet.size > 0) nextApCourses = bSet.size;
          }
          const isTgLive = Boolean(json.tg?.live && tgRows.length >= 20);
          return {
            apColleges: nextApColleges,
            apSeats: nextApSeats,
            apCourses: nextApCourses,
            tgColleges: isTgLive ? tgRows.length : prev.tgColleges,
            tgListed: isTgLive ? tgRows.length : prev.tgListed,
            tgLive: isTgLive,
          };
        });
      })
      .catch(() => {});
    return () => {
      active = false;
      ctrl.abort();
    };
  }, []);

  const quickCards = [
    {
      label: '🏛️ AP • Govt & Universities',
      title: 'AUCE, JNTUK, JNTUA, SVU',
      sub: '100% Convener • 75% EAPCET + 25% IPE',
      accent: '#0284c7',
      labelColor: '#0369a1',
      preset: { state: 'AP', type: 'Govt / Univ' },
    },
    {
      label: `🏫 AP • All ${liveBanner.apColleges} Colleges`,
      title: `${liveBanner.apSeats.toLocaleString('en-IN')} Official Seats`,
      sub: `${liveBanner.apCourses} Branches • Official APSCHE Data`,
      accent: '#059669',
      labelColor: '#047857',
      preset: { state: 'AP', type: 'ALL' },
    },
    {
      label: '🏯 TG • Govt & Universities',
      title: 'OUCE, JNTUH, KUCE, Manthani',
      sub: '100% Convener • 100% EAPCET Marks',
      accent: '#7c3aed',
      labelColor: '#6d28d9',
      preset: { state: 'TG', type: 'Govt / Univ' },
    },
    {
      label: `🏢 TG • ${liveBanner.tgColleges} Counselling Colleges`,
      title: `~${EAPCET_PORTALS.TG.officialConvenerSeats.toLocaleString('en-IN')} Convener Seats`,
      sub: liveBanner.tgLive ? `🟢 Live Synced ${liveBanner.tgListed} Colleges` : `${liveBanner.tgListed} Featured Campuses + Auto-Sync`,
      accent: '#d97706',
      labelColor: '#b45309',
      preset: { state: 'TG', type: 'ALL' },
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
                STATE ENGINEERING COUNSELLING • OFFICIAL APSCHE &amp; TGCHE DATA
              </span>
              <span style={{ background: '#dc2626', color: '#ffffff', padding: '3px 9px', borderRadius: '999px', fontSize: '10px', fontWeight: 900 }}>
                NEW • AP &amp; TELANGANA
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, color: '#0f172a', lineHeight: 1.25 }}>
              AP EAPCET ({liveBanner.apColleges}) &amp; TG EAPCET ({liveBanner.tgColleges}) Colleges, Websites &amp; Seats
            </h2>
            <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#475569', fontWeight: 500, lineHeight: 1.45 }}>
              Browse all {liveBanner.apColleges} AP colleges ({liveBanner.apSeats.toLocaleString('en-IN')} official seats &amp; branches from cap.apcfss.in) + TG colleges, Cat-A/Cat-B quotas &amp; 6 seat pathways.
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

  const [showEligibilityPanel, setShowEligibilityPanel] = useState(false);
  const [showPathways, setShowPathways] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedGender, setSelectedGender] = useState('ALL');
  const [ipePercent, setIpePercent] = useState('');
  const [eapcetMarks, setEapcetMarks] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [collegesData, setCollegesData] = useState(EAPCET_COLLEGES);
  const [syncInfo, setSyncInfo] = useState({ tgLive: false, apLive: false, tgMsg: 'Auto-sync armed for tgeapcet.nic.in', checking: false });

  const mergeLiveData = (json) => {
    if (!json?.success) return;
    const liveAp = json.ap?.live && Array.isArray(json.ap.colleges) && json.ap.colleges.length > 0
      ? json.ap.colleges
      : EAPCET_COLLEGES.filter((c) => c.st === 'AP');

    const bundledTgByCode = new Map(EAPCET_COLLEGES.filter((c) => c.st === 'TG').map((c) => [c.code, c]));
    const liveTg = json.tg?.live && Array.isArray(json.tg.colleges) && json.tg.colleges.length >= 20
      ? json.tg.colleges.map((c) => {
          const curated = bundledTgByCode.get(c.code);
          return curated ? { ...c, web: c.web || curated.web, b: curated.b } : c;
        })
      : EAPCET_COLLEGES.filter((c) => c.st === 'TG');

    setCollegesData([...liveAp, ...liveTg]);
    setSyncInfo({
      tgLive: Boolean(json.tg?.live && json.tg?.colleges?.length >= 20),
      apLive: Boolean(json.ap?.live && json.ap?.colleges?.length > 0),
      tgMsg: json.tg?.statusMessage || 'Auto-sync armed for tgeapcet.nic.in',
      checking: false,
    });
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch('https://student-portal-backend-vo2b.onrender.com/api/eapcet-live-sync', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) mergeLiveData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const handleManualSync = async () => {
    if (syncInfo.checking) return;
    setSyncInfo((p) => ({ ...p, checking: true }));
    try {
      const resp = await fetch('https://student-portal-backend-vo2b.onrender.com/api/eapcet-live-sync?refresh=1');
      if (resp.ok) {
        const json = await resp.json();
        mergeLiveData(json);
        return;
      }
    } catch {
      // ignore fallback to existing state
    }
    setSyncInfo((p) => ({ ...p, checking: false }));
  };

  const parsedIpe = ipePercent !== '' ? Math.max(0, Math.min(100, Number(ipePercent))) : null;
  const parsedMarks = eapcetMarks !== '' ? Math.max(0, Math.min(160, Number(eapcetMarks))) : null;
  const activeCatObj = selectedCategory === 'ALL'
    ? null
    : (EAPCET_CATEGORIES.find((c) => c.id === selectedCategory) || null);
  const eligibilityCatObj = activeCatObj || EAPCET_CATEGORIES[0];

  const apCombinedScore = useMemo(() => {
    if (parsedMarks === null || parsedIpe === null) return null;
    return (0.75 * ((parsedMarks / 160) * 100) + 0.25 * parsedIpe).toFixed(2);
  }, [parsedMarks, parsedIpe]);

  const apCount = useMemo(() => collegesData.filter((c) => c.st === 'AP').length, [collegesData]);
  const apTotalSeats = useMemo(
    () => collegesData.filter((c) => c.st === 'AP').reduce((sum, c) => sum + (c.seats || 0), 0),
    [collegesData]
  );
  const tgCount = useMemo(() => collegesData.filter((c) => c.st === 'TG').length, [collegesData]);

  const collegeTypes = useMemo(() => {
    const s = new Set();
    collegesData.forEach((c) => {
      if (stateFilter === 'ALL' || c.st === stateFilter) s.add(c.type);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [stateFilter, collegesData]);

  const districts = useMemo(() => {
    const s = new Set();
    collegesData.forEach((c) => {
      if (stateFilter === 'ALL' || c.st === stateFilter) s.add(c.dist);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [stateFilter, collegesData]);

  const branchOptions = useMemo(() => {
    const map = new Map();
    collegesData.forEach((c) => {
      if (stateFilter !== 'ALL' && c.st !== stateFilter) return;
      c.b.forEach((br) => {
        if (!map.has(br.c)) map.set(br.c, br.n);
      });
    });
    return Array.from(map.entries())
      .map(([c, n]) => ({ c, label: `${c} — ${n}` }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [stateFilter, collegesData]);

  const filteredColleges = useMemo(() => {
    const qv = searchQuery.trim().toLowerCase();
    return collegesData.filter((c) => {
      if (stateFilter !== 'ALL' && c.st !== stateFilter) return false;
      if (typeFilter !== 'ALL' && c.type !== typeFilter) return false;
      if (districtFilter !== 'ALL' && c.dist !== districtFilter) return false;
      if (quotaFilter === 'CATA_ONLY' && c.catB > 0) return false;
      if (quotaFilter === 'CATB_MGMT' && c.catB === 0) return false;
      if (quotaFilter === 'WOMEN' && c.coed !== 'GIRLS') return false;
      if (selectedGender === 'BOYS' && c.coed === 'GIRLS') return false;
      if (selectedGender === 'GIRLS_ONLY' && c.coed !== 'GIRLS') return false;

      if (branchFilter !== 'ALL' && !c.b.some((br) => br.c === branchFilter)) {
        return false;
      }

      if (qv) {
        const hay = `${c.code} ${c.name} ${c.dist} ${c.reg} ${c.type} ${c.addr} ${c.affl}`.toLowerCase();
        const bMatch = c.b.some((br) => `${br.c} ${br.n}`.toLowerCase().includes(qv));
        if (!hay.includes(qv) && !bMatch) return false;
      }
      return true;
    });
  }, [collegesData, stateFilter, typeFilter, districtFilter, branchFilter, quotaFilter, searchQuery, selectedGender]);

  const totalMatchingSeats = useMemo(
    () => filteredColleges.reduce((sum, c) => sum + (c.seats || 0), 0),
    [filteredColleges]
  );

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
    setSelectedCategory('ALL');
    setSelectedGender('ALL');
    setIpePercent('');
    setEapcetMarks('');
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
          padding: 6px 11px;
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
          padding: 5px 7px;
          font-size: 11.5px;
          text-align: left;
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
                  OFFICIAL AP ({apCount} COLLEGES • {apTotalSeats.toLocaleString('en-IN')} SEATS) &amp; TG ({tgCount} {syncInfo.tgLive ? 'LIVE' : 'FEATURED / 175 TOTAL'})
                </div>
                <h1 style={{ margin: '1px 0 0', fontSize: '17px', fontWeight: 900, color: '#ffffff', lineHeight: 1.25 }}>
                  AP EAPCET &amp; TG EAPCET Engineering Colleges, Branches &amp; Websites
                </h1>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '7px', flexShrink: 0, alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setShowEligibilityPanel((v) => !v)}
                style={{
                  background: showEligibilityPanel ? '#fde047' : 'rgba(255,255,255,0.16)',
                  color: showEligibilityPanel ? '#0f172a' : '#ffffff',
                  border: '1px solid rgba(255,255,255,0.38)',
                  padding: '7px 12px',
                  borderRadius: '9px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {showEligibilityPanel ? '🎯 Hide Eligibility' : '🎯 Score, Category & Gender'}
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
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'ALL' ? 'active' : ''}`} onClick={() => { setStateFilter('ALL'); setDistrictFilter('ALL'); setTypeFilter('ALL'); setCurrentPage(1); }}>All ({collegesData.length})</button>
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'AP' ? 'active' : ''}`} style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }} onClick={() => { setStateFilter('AP'); setDistrictFilter('ALL'); setTypeFilter('ALL'); setCurrentPage(1); }}>🏛️ AP EAPCET ({apCount})</button>
                <button type="button" className={`eapcet-pill-btn ${stateFilter === 'TG' ? 'active' : ''}`} style={{ background: '#faf5ff', color: '#7e22ce', borderColor: '#e9d5ff' }} onClick={() => { setStateFilter('TG'); setDistrictFilter('ALL'); setTypeFilter('ALL'); setCurrentPage(1); }}>🏯 TG EAPCET ({tgCount}/175)</button>
                <button type="button" className={`eapcet-pill-btn ${quotaFilter === 'CATA_ONLY' ? 'active' : ''}`} style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }} onClick={() => { setQuotaFilter(quotaFilter === 'CATA_ONLY' ? 'ALL' : 'CATA_ONLY'); setCurrentPage(1); }}>100% Govt/Univ</button>
                <button type="button" className={`eapcet-pill-btn ${quotaFilter === 'CATB_MGMT' ? 'active' : ''}`} style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }} onClick={() => { setQuotaFilter(quotaFilter === 'CATB_MGMT' ? 'ALL' : 'CATB_MGMT'); setCurrentPage(1); }}>Has Cat-B (Mgmt/IPE)</button>
                <button type="button" className={`eapcet-pill-btn ${quotaFilter === 'WOMEN' ? 'active' : ''}`} style={{ background: '#fdf2f8', color: '#be185d', borderColor: '#fbcfe8' }} onClick={() => { setQuotaFilter(quotaFilter === 'WOMEN' ? 'ALL' : 'WOMEN'); setCurrentPage(1); }}>👩 Women Campuses</button>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="🔍 Search college, code (AUCE, CBIT), district, branch..."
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
                  <option value="ALL">All Types ({collegeTypes.length})</option>
                  {collegeTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', whiteSpace: 'nowrap' }}>3. Branch:</span>
                <select value={branchFilter} onChange={(e) => { setBranchFilter(e.target.value); setCurrentPage(1); }} style={{ flex: 1, minWidth: 0, padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '12px', fontWeight: 600, background: '#f8fafc' }}>
                  <option value="ALL">All Branches ({branchOptions.length})</option>
                  {branchOptions.map((b) => <option key={b.c} value={b.c}>{b.label}</option>)}
                </select>
              </div>

              <button type="button" onClick={handleReset} style={{ border: '1.5px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 800, padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                ↺ Reset
              </button>
            </div>

            {showEligibilityPanel && (
              <div style={{ borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px', background: '#f8fafc', padding: '10px 12px', borderRadius: '10px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      EAPCET Marks (/160):
                      <input
                        type="number"
                        min="0"
                        max="160"
                        placeholder="e.g. 95"
                        value={eapcetMarks}
                        onChange={(e) => setEapcetMarks(e.target.value)}
                        style={{ marginLeft: '6px', width: '78px', padding: '4px 8px', borderRadius: '7px', border: '1.5px solid #3b82f6', fontWeight: 800, fontSize: '12px' }}
                      />
                    </label>
                    <label style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a' }}>
                      IPE MPC % (/100):
                      <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="e.g. 92"
                        value={ipePercent}
                        onChange={(e) => setIpePercent(e.target.value)}
                        style={{ marginLeft: '6px', width: '78px', padding: '4px 8px', borderRadius: '7px', border: '1.5px solid #cbd5e1', fontWeight: 800, fontSize: '12px' }}
                      />
                    </label>
                    {apCombinedScore !== null && (
                      <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800 }}>
                        AP Combined (75:25): {apCombinedScore}% • TG EAPCET: {parsedMarks}/160
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>Gender:</span>
                    {[
                      { id: 'ALL', label: 'All Campuses' },
                      { id: 'BOYS', label: '👦 Boys (Excl. Women-Only)' },
                      { id: 'GIRLS_ONLY', label: '👧 Women-Only' },
                    ].map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => { setSelectedGender(g.id); setCurrentPage(1); }}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '7px',
                          fontSize: '11px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          border: '1px solid #cbd5e1',
                          background: selectedGender === g.id ? (g.id === 'GIRLS_ONLY' ? '#be185d' : '#1d4ed8') : '#ffffff',
                          color: selectedGender === g.id ? '#ffffff' : '#334155',
                        }}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: parsedIpe !== null && parsedIpe < eligibilityCatObj.minIpe ? '#dc2626' : '#047857', fontWeight: 700 }}>
                      {parsedIpe !== null
                        ? (parsedIpe >= eligibilityCatObj.minIpe
                          ? `✓ Eligible (${parsedIpe}% ≥ ${eligibilityCatObj.minIpe}% min IPE MPC for ${eligibilityCatObj.label})`
                          : `✗ Min ${eligibilityCatObj.minIpe}% IPE MPC required for ${eligibilityCatObj.label}`)
                        : `• ${eligibilityCatObj.note}`}
                    </span>
                  </div>
                  <span style={{ fontSize: '10.5px', color: '#475569', fontWeight: 600 }}>
                    Select any Category below to view Est. Quota Seats per branch ↓
                  </span>
                </div>
              </div>
            )}

            {/* 1-Click Statutory Reservation Category Strip (Always visible in Filter Bar) */}
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '7px' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569', marginRight: '2px' }}>Category Quota:</span>
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                style={{
                  padding: '3px 9px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: selectedCategory === 'ALL' ? '1px solid #0f172a' : '1px solid #cbd5e1',
                  background: selectedCategory === 'ALL' ? '#0f172a' : '#f8fafc',
                  color: selectedCategory === 'ALL' ? '#ffffff' : '#334155',
                }}
              >
                All Categories
              </button>
              {EAPCET_CATEGORIES.map((cat) => {
                const isAct = selectedCategory === cat.id;
                const pctText = stateFilter === 'TG'
                  ? `${cat.tgPct}%`
                  : (cat.apPct === cat.tgPct ? `${cat.apPct}%` : `${cat.apPct}/${cat.tgPct}%`);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(isAct ? 'ALL' : cat.id)}
                    title={cat.note}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '999px',
                      fontSize: '10.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: `1px solid ${isAct ? cat.color : cat.border}`,
                      background: isAct ? cat.color : cat.bg,
                      color: isAct ? '#ffffff' : cat.color,
                    }}
                  >
                    {cat.label} ({pctText})
                  </button>
                );
              })}
            </div>

            <div className="eapcet-note-pg-row">
              <div className="eapcet-note-text">
                ℹ️ Official Data:{' '}
                <a href={EAPCET_PORTALS.AP.capUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#0369a1', fontWeight: 800 }}>AP cap.apcfss.in ({apCount} Coll • {apInfoSeatsText(totalMatchingSeats, filteredColleges.length)}) ↗</a>
                {' • '}
                <a href={EAPCET_PORTALS.TG.tgcheUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#6d28d9', fontWeight: 800 }}>TGCHE ({EAPCET_PORTALS.TG.officialColleges} Coll) ↗</a>
                {' • '}
                <a href={EAPCET_PORTALS.TG.url} target="_blank" rel="noopener noreferrer" style={{ color: '#7c3aed', fontWeight: 800 }}>tgeapcet.nic.in ↗</a>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncInfo.checking}
                  title="Sync latest colleges and seats from AP cap.apcfss.in & TG tgeapcet.nic.in"
                  style={{ border: '1.5px solid #bae6fd', borderRadius: '7px', padding: '4px 8px', fontSize: '11px', fontWeight: 800, background: syncInfo.apLive || syncInfo.tgLive ? '#f0fdf4' : '#f0f9ff', color: '#0369a1', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  {syncInfo.checking ? '⏳ Sync...' : '🔄 Live Sync'}
                </button>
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

        {/* Telangana Transparency & Auto-Sync Status Banner */}
        {stateFilter === 'TG' && (
          <div style={{ background: syncInfo.tgLive ? '#f0fdf4' : '#faf5ff', border: `1px solid ${syncInfo.tgLive ? '#86efac' : '#d8b4fe'}`, borderRadius: '12px', padding: '9px 14px', marginBottom: '10px', fontSize: '12px', color: syncInfo.tgLive ? '#166534' : '#581c87', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              {syncInfo.tgLive ? '🟢' : 'ℹ️'} <b>TG EAPCET Status:</b>{' '}
              {syncInfo.tgLive
                ? `Live synced ${tgCount} official colleges directly from tgeapcet.nic.in!`
                : <>Official portal (<a href={EAPCET_PORTALS.TG.url} target="_blank" rel="noopener noreferrer" style={{ color: '#6d28d9', fontWeight: 800 }}>tgeapcet.nic.in</a>) is offline (`503`). Auto-sync runs automatically and updates all ~175 TG colleges the moment the portal opens!</>}
            </div>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncInfo.checking}
              style={{ background: '#ffffff', color: '#4c1d95', border: '1px solid #c4b5fd', borderRadius: '8px', padding: '4px 10px', fontSize: '11px', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              {syncInfo.checking ? '⏳ Checking...' : '🔄 Check TG Portal Now'}
            </button>
          </div>
        )}

        {/* Colleges Grid */}
        <div className="eapcet-cards-grid">
          {visibleColleges.map((c) => {
            const isTG = c.st === 'TG';
            const stateLabel = isTG ? `Telangana • ${c.reg}` : `Andhra Pradesh • ${c.reg}`;
            const isGovt = c.catB === 0;
            const shownBranches = branchFilter !== 'ALL' ? c.b.filter((br) => br.c === branchFilter) : c.b;

            return (
              <div key={`${c.st}-${c.code}`} style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '16px', padding: '14px 16px', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ background: '#0f172a', color: '#fde047', fontSize: '11px', fontWeight: 900, padding: '3px 8px', borderRadius: '7px' }}>CODE: {c.code}</span>
                    <span style={{ background: isTG ? '#faf5ff' : '#eff6ff', color: isTG ? '#7e22ce' : '#1d4ed8', border: `1px solid ${isTG ? '#e9d5ff' : '#bfdbfe'}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{stateLabel}</span>
                    <span style={{ background: isGovt ? '#eff6ff' : '#ecfdf5', color: isGovt ? '#1d4ed8' : '#047857', border: `1px solid ${isGovt ? '#bfdbfe' : '#a7f3d0'}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{c.type}</span>
                    {c.coed === 'GIRLS' && <span style={{ background: '#fdf2f8', color: '#be185d', border: '1px solid #fbcfe8', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>Women Only</span>}
                    {c.min && c.min !== 'NA' && <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>Minority: {c.min}</span>}
                  </div>
                  {c.web ? (
                    <a href={c.web} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11.5px', fontWeight: 800, color: '#0284c7', textDecoration: 'none' }}>
                      🌐 {c.web.replace(/^https?:\/\/(www\.)?/, '')} ↗
                    </a>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>Affl: {c.affl || 'State Univ'}</span>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 900, color: '#0f172a' }}>{c.name}</h3>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>📍 {c.addr} ({c.dist})</div>
                  </div>
                  {c.seats !== null && (
                    <span style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', padding: '3px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {c.seats.toLocaleString('en-IN')} Seats
                    </span>
                  )}
                </div>

                {/* Quota Split Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '9px', padding: '5px 10px', fontSize: '11px', fontWeight: 700 }}>
                  <span style={{ color: '#047857', whiteSpace: 'nowrap' }}>{c.catA}% Cat-A (Convener)</span>
                  <div style={{ flex: 1, height: '7px', borderRadius: '999px', background: '#fde68a', overflow: 'hidden' }}>
                    <div style={{ width: `${c.catA}%`, height: '100%', background: '#059669' }} />
                  </div>
                  <span style={{ color: isGovt ? '#64748b' : '#b45309', whiteSpace: 'nowrap' }}>
                    {isGovt ? '0% Mgmt' : `${c.catB}% Cat-B (JEE/EAPCET/IPE)`}
                  </span>
                </div>

                {/* Category-Wise Statutory Seat Pills (33.3% Girls Horizontal Reservation) */}
                {c.min && c.min !== 'NA' ? (
                  <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: '8px', padding: '4px 9px', fontSize: '10.5px', fontWeight: 700, color: '#92400e' }}>
                    🕌 Minority Institution ({c.min}): 70% Cat-A Convener seats follow Minority quota norms • Remaining open/portal rules apply.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
                    {EAPCET_CATEGORIES.map((cat) => {
                      const pct = isTG ? cat.tgPct : cat.apPct;
                      const estCollegeSeats = c.seats !== null ? Math.round((c.seats * pct) / 100) : null;
                      const isSel = selectedCategory === cat.id;
                      return (
                        <span
                          key={cat.id}
                          title={`Est. ${cat.label} (${pct}% Govt quota • incl. 33.3% Girls reservation)`}
                          style={{
                            background: isSel ? cat.color : cat.bg,
                            color: isSel ? '#ffffff' : cat.color,
                            border: `1px solid ${isSel ? cat.color : cat.border}`,
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 6px',
                            borderRadius: '6px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {cat.label} {estCollegeSeats !== null ? `~${estCollegeSeats}` : `${pct}%`}
                        </span>
                      );
                    })}
                    <span style={{ fontSize: '10px', color: '#be185d', fontWeight: 700, marginLeft: '2px' }}>• 33% Girls</span>
                  </div>
                )}

                {/* Branches Table */}
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
                  <table className="eapcet-table">
                    <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <tr>
                        <th>Branch</th>
                        <th>Program Name</th>
                        <th style={{ textAlign: 'right' }}>Official Seats</th>
                        {activeCatObj && (
                          <th style={{ textAlign: 'right', color: activeCatObj.color }}>
                            Est. {activeCatObj.label} ({isTG ? activeCatObj.tgPct : activeCatObj.apPct}%)
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {shownBranches.map((br) => {
                        const pct = activeCatObj ? (isTG ? activeCatObj.tgPct : activeCatObj.apPct) : 0;
                        const estCat = br.s !== null && activeCatObj ? Math.round((br.s * pct) / 100) : null;
                        const isMinorityCol = c.min && c.min !== 'NA';
                        return (
                          <tr key={br.c} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '1px 6px', borderRadius: '5px', fontWeight: 800, fontSize: '10.5px' }}>{br.c}</span>
                            </td>
                            <td style={{ fontWeight: 600, color: '#334155' }}>{br.n}</td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: br.s !== null ? '#059669' : '#64748b', whiteSpace: 'nowrap' }}>
                              {br.s !== null ? br.s : 'Cat-A Portal'}
                            </td>
                            {activeCatObj && (
                              <td style={{ textAlign: 'right', fontWeight: 800, color: isMinorityCol ? '#92400e' : activeCatObj.color, whiteSpace: 'nowrap' }}>
                                {isMinorityCol ? 'Minority Pool' : (estCat !== null ? `~${estCat}` : `${pct}% Quota`)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!isGovt && parsedIpe !== null && parsedIpe >= 45 && (
                  <div style={{ background: '#fffbeb', border: '1px dashed #f59e0b', borderRadius: '8px', padding: '5px 9px', fontSize: '11px', fontWeight: 700, color: '#92400e' }}>
                    💼 Eligible for 30% Cat-B Management Quota (Your IPE: {parsedIpe}% MPC • Priority: JEE Main → EAPCET → IPE %)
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

function apInfoSeatsText(seats, count) {
  return `${count} Shown${seats > 0 ? ` • ${seats.toLocaleString('en-IN')} Official AP Seats` : ''}`;
}

export default EapcetDirectoryPage;
