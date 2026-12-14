import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient'; 

const makeAnnularSectorPath = (cx, cy, rIn, rOut, a1Deg, a2Deg) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const a1 = toRad(a1Deg);
  const a2 = toRad(a2Deg);
  const xOut1 = cx + rOut * Math.cos(a1);
  const yOut1 = cy + rOut * Math.sin(a1);
  const xOut2 = cx + rOut * Math.cos(a2);
  const yOut2 = cy + rOut * Math.sin(a2);
  const xIn2 = cx + rIn * Math.cos(a2);
  const yIn2 = cy + rIn * Math.sin(a2);
  const xIn1 = cx + rIn * Math.cos(a1);
  const yIn1 = cy + rIn * Math.sin(a1);
  const large = a2Deg - a1Deg > 180 ? 1 : 0;

  return `M ${xOut1.toFixed(2)} ${yOut1.toFixed(2)} A ${rOut} ${rOut} 0 ${large} 1 ${xOut2.toFixed(2)} ${yOut2.toFixed(2)} L ${xIn2.toFixed(2)} ${yIn2.toFixed(2)} A ${rIn} ${rIn} 0 ${large} 0 ${xIn1.toFixed(2)} ${yIn1.toFixed(2)} Z`;
};

const getDifficultyBadge = (totalStudents, correctPct) => {
  if (!totalStudents) {
    return {
      label: '⏳ Awaiting Data',
      bg: '#f1f5f9',
      color: '#64748b',
      border: '#cbd5e1',
      isHardest: false,
    };
  }
  if (correctPct >= 65) {
    return {
      label: 'High Scoring',
      bg: '#dcfce7',
      color: '#15803d',
      border: '#bbf7d0',
      isHardest: false,
    };
  }
  if (correctPct >= 35) {
    return {
      label: 'Moderate',
      bg: '#dbeafe',
      color: '#1d4ed8',
      border: '#bfdbfe',
      isHardest: false,
    };
  }
  return {
    label: 'Hardest',
    bg: '#fef3c7',
    color: '#b45309',
    border: '#fde68a',
    isHardest: true,
  };
};

const AccuracyDonut = ({ uid, totalStudents, animC, animW, animU, displayC, displayW, displayU, centerSymbol }) => {
  const rIn = 36.5;
  const rOut = 51.0;
  const rMid = (rIn + rOut) / 2;
  const cx = 128;
  const cy = 58;

  const hasData = totalStudents > 0;
  const showCorrect = hasData && displayC >= 1;
  const showWrong = hasData && displayW >= 1;
  const showUnatt = hasData && displayU >= 1;

  const activeSlices = [
    { key: 'Wrong', pct: showWrong ? animW : 0, fill: `url(#redBand_${uid})` },
    { key: 'Unattempted', pct: showUnatt ? animU : 0, fill: `url(#slateBand_${uid})` },
    { key: 'Correct', pct: showCorrect ? animC : 0, fill: `url(#greenBand_${uid})` },
  ].filter((s) => s.pct > 0.3);

  const minorTotal =
    (showWrong ? animW : 0) + (showUnatt ? animU : 0);
  const minorSpan = (minorTotal / 100) * 360;
  const minorStart = -minorSpan / 2 - 4;

  const anchors = {};
  let curDeg = minorStart;
  const gapDeg = activeSlices.length > 1 ? 3.2 : 0;

  const wedgeElements = [];
  if (!hasData || activeSlices.length === 0) {
    wedgeElements.push(
      <circle
        key="idle-ring"
        cx={cx}
        cy={cy}
        r={rMid}
        fill="none"
        stroke="#64748b"
        strokeWidth={rOut - rIn}
      />
    );
  } else {
    activeSlices.forEach((slice) => {
      const sweep = (slice.pct / 100) * 360;
      if (sweep >= 359.2) {
        wedgeElements.push(
          <circle
            key={slice.key}
            cx={cx}
            cy={cy}
            r={rMid}
            fill="none"
            stroke={slice.fill}
            strokeWidth={rOut - rIn}
          />
        );
        anchors[slice.key] = {
          a1: 0,
          a2: 360,
          mid: slice.key === 'Correct' ? 145 : -8,
          isFull: true,
        };
      } else {
        let a1 = curDeg + gapDeg / 2;
        let a2 = curDeg + sweep - gapDeg / 2;
        if (a2 <= a1 + 2) {
          a1 = curDeg + 0.6;
          a2 = curDeg + Math.max(sweep - 0.6, 3);
        }
        wedgeElements.push(
          <path
            key={slice.key}
            d={makeAnnularSectorPath(cx, cy, rIn, rOut, a1, a2)}
            fill={slice.fill}
            stroke="#ffffff"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        );
        anchors[slice.key] = { a1, a2, mid: (a1 + a2) / 2, isFull: false };
      }
      curDeg += sweep;
    });
  }

  const toRad = (deg) => (deg * Math.PI) / 180;

  // Place green dot strictly inside Correct wedge (preferring ~145 deg on bottom-left)
  let cDeg = 145;
  if (anchors.Correct && !anchors.Correct.isFull) {
    const { a1, a2, mid } = anchors.Correct;
    if (145 >= a1 + 4 && 145 <= a2 - 4) {
      cDeg = 145;
    } else if (a2 - a1 > 10) {
      cDeg = Math.min(Math.max(145, a1 + 5), a2 - 5);
    } else {
      cDeg = mid;
    }
  }
  const cRad = toRad(cDeg);
  const cxDot = cx + rMid * Math.cos(cRad);
  const cyDot = cy + rMid * Math.sin(cRad);

  const wDeg = anchors.Wrong ? anchors.Wrong.mid : -8;
  const wRad = toRad(wDeg);
  const wxDot = cx + rMid * Math.cos(wRad);
  const wyDot = cy + rMid * Math.sin(wRad);

  const uDeg = anchors.Unattempted ? anchors.Unattempted.mid : 10;
  const uRad = toRad(uDeg);
  const uxDot = cx + rMid * Math.cos(uRad);
  const uyDot = cy + rMid * Math.sin(uRad);

  return (
    <svg width="295" height="118" viewBox="0 0 295 118" style={{ overflow: 'visible', maxWidth: '100%' }}>
      <defs>
        <filter id={`donutShadow_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor={hasData ? '#10b981' : '#64748b'} floodOpacity="0.18" />
        </filter>
        <radialGradient id={`greenBand_${uid}`} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="65%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
        <linearGradient id={`redBand_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="45%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
        <linearGradient id={`slateBand_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>

      <circle cx={cx} cy={cy} r={rOut + 2.2} fill="#ffffff" filter={`url(#donutShadow_${uid})`} />
      <circle cx={cx} cy={cy} r={rMid} fill="none" stroke="#f1f5f9" strokeWidth={rOut - rIn} />

      {wedgeElements}

      <circle cx={cx} cy={cy} r={rIn} fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r={rIn - 2} fill="none" stroke="rgba(15,23,42,0.04)" strokeWidth="2.5" />

      <g transform={`translate(${cx}, ${cy})`}>{centerSymbol}</g>

      {showCorrect && (
        <>
          <circle cx={cxDot} cy={cyDot} r="2.7" fill="#047857" />
          <polyline points={`${cxDot.toFixed(1)},${cyDot.toFixed(1)} 71,95 50,95`} fill="none" stroke="#059669" strokeWidth="1.4" />
          <text x="45" y="92" textAnchor="end" fontSize="13.5" fontWeight="800" fill="#059669">{displayC}%</text>
          <text x="45" y="105" textAnchor="end" fontSize="10.5" fontWeight="600" fill="#475569">Correct</text>
        </>
      )}

      {showWrong && (
        <>
          <circle cx={wxDot} cy={wyDot} r="2.6" fill="#dc2626" />
          <polyline points={`${wxDot.toFixed(1)},${wyDot.toFixed(1)} 191,18 207,18`} fill="none" stroke="#dc2626" strokeWidth="1.4" />
          <text x="212" y="21" textAnchor="start" fontSize="13.5" fontWeight="800" fill="#dc2626">{displayW}%</text>
          <text x="212" y="34" textAnchor="start" fontSize="10.5" fontWeight="600" fill="#475569">Wrong</text>
        </>
      )}

      {showUnatt && (
        <>
          <circle cx={uxDot} cy={uyDot} r="2.6" fill="#64748b" />
          <line x1={uxDot} y1={uyDot} x2="207" y2={uyDot} stroke="#94a3b8" strokeWidth="1.3" />
          <text x="212" y={uyDot + 3} textAnchor="start" fontSize="13.5" fontWeight="800" fill="#334155">{displayU}%</text>
          <text x="212" y={uyDot + 16} textAnchor="start" fontSize="10.5" fontWeight="600" fill="#475569">Unattempted</text>
        </>
      )}
    </svg>
  );
};

const SubjectAnalysisCard = ({
  uid,
  name,
  hoverClass,
  ribbonGrad,
  ribbonSymbol,
  centerSymbol,
  highMark,
  lowMark,
  totalStudents,
  rawCorrectPct,
  animC,
  animW,
  animU,
  qCorrect,
  qWrong,
  qUnatt,
  animQCorrect,
  animQWrong,
  animQUnatt,
}) => {
  const displayC = totalStudents > 0 ? Math.round(animC) : 0;
  const displayW = totalStudents > 0 ? Math.round(animW) : 0;
  const displayU = totalStudents > 0 ? Math.max(0, 100 - displayC - displayW) : 0;
  const badge = getDifficultyBadge(totalStudents, rawCorrectPct);

  // Continuous unrounded height so lollipop stems glide smoothly at 60fps without stepping
  const calcStemHeight = (animVal) => (animVal > 0 ? Math.min(52, (animVal / 25) * 52) : 0);
  const lolItems = [
    { label: 'Correct', val: qCorrect, animVal: animQCorrect, color: '#10b981', textColor: '#059669', ringBg: 'rgba(16,185,129,0.18)', grad: 'linear-gradient(180deg, #10b981 0%, rgba(16,185,129,0.08) 100%)' },
    { label: 'Wrong', val: qWrong, animVal: animQWrong, color: '#ef4444', textColor: '#dc2626', ringBg: 'rgba(239,68,68,0.18)', grad: 'linear-gradient(180deg, #ef4444 0%, rgba(239,68,68,0.08) 100%)' },
    { label: 'Unattempted', val: qUnatt, animVal: animQUnatt, color: '#94a3b8', textColor: '#64748b', ringBg: 'rgba(148,163,184,0.2)', grad: 'linear-gradient(180deg, #94a3b8 0%, rgba(148,163,184,0.08) 100%)' },
  ];

  return (
    <div className={`subj-row-card ${hoverClass}`}>
      <div className="subj-ribbon" style={{ background: ribbonGrad }}>
        <span className="subj-ribbon-ico">{ribbonSymbol}</span>
        <span>{name}</span>
      </div>

      <div className="subj-row-grid">
        <div className="marks-col">
          <div className="mark-box mark-hi">
            <div className="mark-label">Highest Mark</div>
            <div className="mark-val-row">
              <span className="mark-num-hi">{highMark}</span>
              <span className="mark-den">/ 100</span>
              <span className="mark-arrow-hi">▲</span>
            </div>
          </div>
          <div className="mark-box mark-lo">
            <div className="mark-label">Lowest Mark</div>
            <div className="mark-val-row">
              <span className="mark-num-lo">{lowMark}</span>
              <span className="mark-den">/ 100</span>
              <span className="mark-arrow-lo">▼</span>
            </div>
          </div>
        </div>

        <div className="v-divider" />

        <div className="chart-col">
          <div className="col-heading">Avg. Accuracy</div>
          <AccuracyDonut
            uid={uid}
            totalStudents={totalStudents}
            animC={animC}
            animW={animW}
            animU={animU}
            displayC={displayC}
            displayW={displayW}
            displayU={displayU}
            centerSymbol={centerSymbol}
          />
          <div
            className="diff-pill"
            style={{ background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}
          >
            {badge.isHardest && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#d97706" style={{ verticalAlign: '-1.5px', marginRight: '4px', display: 'inline' }}>
                <path d="M12 2L1 21h22L12 2zm0 6l.9 7h-1.8l.9-7zm0 10.5a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2z" />
              </svg>
            )}
            {badge.label}
          </div>
        </div>

        <div className="v-divider" />

        <div className="breakdown-col">
          <div className="breakdown-title">Avg. Question Breakdown</div>
          <div className="lollipop-area">
            <div className="lollipop-baseline" />
            {lolItems.map((item) => (
              <div key={item.label} className="lollipop-item">
                <div className="lol-val" style={{ color: item.textColor }}>{item.val}</div>
                <div className="lol-stem-wrap">
                  <div className="lol-dot" style={{ background: item.color, boxShadow: `0 0 0 3px ${item.ringBg}` }} />
                  <div className="lol-stem" style={{ height: `${calcStemHeight(item.animVal).toFixed(2)}px`, background: item.grad }} />
                </div>
                <div className="lol-lbl">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const AnalysisDashboard = () => {
  const [stats, setStats] = useState({
    overallHighest: 0, overallLowest: 0,
    mathHigh: 0, mathLow: 0,
    phyHigh: 0, phyLow: 0,
    chemHigh: 0, chemLow: 0,
    totalStudents: 0,
    m: { c: 0, w: 0, u: 0, cP: 0, wP: 0, uP: 100 },
    p: { c: 0, w: 0, u: 0, cP: 0, wP: 0, uP: 100 },
    ch: { c: 0, w: 0, u: 0, cP: 0, wP: 0, uP: 100 }
  });

  const [animProgress, setAnimProgress] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data, error } = await supabase.from('jee_results').select('*');
        
        if (error) {
          console.error("Error fetching data:", error);
          return;
        }

        if (data && data.length > 0) {
          const totals = data.map(d => d.total_marks || 0);
          const maths = data.map(d => d.math_marks || 0);
          const phys = data.map(d => d.phy_marks || 0);
          const chems = data.map(d => d.chem_marks || 0);

          const avg = (arr) => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
          
          const calcStats = (cArr, wArr, uArr) => {
            const avgC = Math.round(avg(cArr));
            const avgW = Math.round(avg(wArr));
            const avgU = Math.max(0, 25 - (avgC + avgW));
            const total = 25;
            const cP = Math.round((avgC / total) * 100);
            const wP = Math.round((avgW / total) * 100);
            return { c: avgC, w: avgW, u: avgU, cP, wP, uP: Math.max(0, 100 - cP - wP) };
          };

          setStats({
            overallHighest: Math.max(...totals),
            overallLowest: Math.min(...totals),
            mathHigh: Math.max(...maths),
            mathLow: Math.min(...maths),
            phyHigh: Math.max(...phys),
            phyLow: Math.min(...phys),
            chemHigh: Math.max(...chems),
            chemLow: Math.min(...chems),
            totalStudents: data.length,
            m: calcStats(data.map(d => d.math_c || 0), data.map(d => d.math_w || 0), data.map(d => d.math_u || 0)),
            p: calcStats(data.map(d => d.phy_c || 0), data.map(d => d.phy_w || 0), data.map(d => d.phy_u || 0)),
            ch: calcStats(data.map(d => d.chem_c || 0), data.map(d => d.chem_w || 0), data.map(d => d.chem_u || 0))
          });
        }
      } catch (err) {
        console.error("Fetch Error:", err);
      }
    };
    fetchStats();
  }, []);

  // 🚀 డేటా లోడ్ అయ్యాక యానిమేషన్ స్టార్ట్ చేసే కోడ్ (1.5 సెకండ్స్ Delay తో)
  useEffect(() => {
    if (stats.totalStudents > 0) {
      
      // పాపప్ క్లోజ్ చేయడానికి టైమ్ కోసం 1.5 సెకండ్స్ లేట్ గా స్టార్ట్ చేస్తున్నాం
      const delayTimer = setTimeout(() => {
        let start = null;
        const duration = 2500; // యానిమేషన్ టైమ్ 2.5 సెకండ్స్ (మరింత స్మూత్‌గా)
        
        const step = (timestamp) => {
          if (!start) start = timestamp;
          const progress = Math.min((timestamp - start) / duration, 1);
          // Smooth ease-out effect
          const easeProgress = 1 - Math.pow(1 - progress, 4);
          setAnimProgress(easeProgress);
          
          if (progress < 1) {
            window.requestAnimationFrame(step);
          }
        };
        window.requestAnimationFrame(step);
      }, 1500); // ఇక్కడ 1500 అంటే 1.5 సెకండ్స్.

      return () => clearTimeout(delayTimer);
    }
  }, [stats.totalStudents]);

  // యానిమేటెడ్ పర్సంటేజీలు క్యాలిక్యులేట్ చేయడం
  const animMathC = stats.m.cP * animProgress;
  const animMathW = stats.m.wP * animProgress;
  const animMathU = Math.max(0, 100 - animMathC - animMathW);

  const animPhyC = stats.p.cP * animProgress;
  const animPhyW = stats.p.wP * animProgress;
  const animPhyU = Math.max(0, 100 - animPhyC - animPhyW);

  const animChemC = stats.ch.cP * animProgress;
  const animChemW = stats.ch.wP * animProgress;
  const animChemU = Math.max(0, 100 - animChemC - animChemW);

  const subjectCards = [
    {
      uid: 'math',
      name: 'Mathematics',
      hoverClass: 'hover-math',
      ribbonGrad: 'linear-gradient(90deg, #1d4ed8 0%, #3b82f6 100%)',
      ribbonSymbol: (
        <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1e293b', border: '1px solid rgba(255,255,255,0.35)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
          <img src="/math-symbol.jpg" alt="Math" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </span>
      ),
      centerSymbol: (
        <>
          <defs><clipPath id="mathCircleClip"><circle cx="0" cy="0" r="27" /></clipPath></defs>
          <image href="/math-symbol.jpg" x="-27" y="-27" width="54" height="54" preserveAspectRatio="xMidYMid slice" clipPath="url(#mathCircleClip)" />
          <circle cx="0" cy="0" r="27" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
        </>
      ),
      highMark: Math.round(stats.mathHigh * animProgress),
      lowMark: Math.round(stats.mathLow * animProgress),
      rawCorrectPct: stats.m.cP,
      animC: animMathC,
      animW: animMathW,
      animU: animMathU,
      qCorrect: Math.round(stats.m.c * animProgress),
      qWrong: Math.round(stats.m.w * animProgress),
      qUnatt: Math.round(stats.m.u * animProgress),
      animQCorrect: stats.m.c * animProgress,
      animQWrong: stats.m.w * animProgress,
      animQUnatt: stats.m.u * animProgress,
    },
    {
      uid: 'phy',
      name: 'Physics',
      hoverClass: 'hover-phy',
      ribbonGrad: 'linear-gradient(90deg, #059669 0%, #10b981 100%)',
      ribbonSymbol: (
        <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1e293b', border: '1px solid rgba(255,255,255,0.35)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#4ade80', flexShrink: 0 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(90 12 12)" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(150 12 12)" />
          </svg>
        </span>
      ),
      centerSymbol: (
        <g transform="translate(-22,-22)">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(90 12 12)" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(150 12 12)" />
          </svg>
        </g>
      ),
      highMark: Math.round(stats.phyHigh * animProgress),
      lowMark: Math.round(stats.phyLow * animProgress),
      rawCorrectPct: stats.p.cP,
      animC: animPhyC,
      animW: animPhyW,
      animU: animPhyU,
      qCorrect: Math.round(stats.p.c * animProgress),
      qWrong: Math.round(stats.p.w * animProgress),
      qUnatt: Math.round(stats.p.u * animProgress),
      animQCorrect: stats.p.c * animProgress,
      animQWrong: stats.p.w * animProgress,
      animQUnatt: stats.p.u * animProgress,
    },
    {
      uid: 'chem',
      name: 'Chemistry',
      hoverClass: 'hover-chem',
      ribbonGrad: 'linear-gradient(90deg, #ea580c 0%, #f97316 100%)',
      ribbonSymbol: (
        <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1e293b', border: '1px solid rgba(255,255,255,0.35)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fb923c', flexShrink: 0 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 3h6" />
            <path d="M10 3v5l-6 10a2 2 0 001.7 3h12.6a2 2 0 001.7-3l-6-10V3" />
            <path d="M6 16h12" />
          </svg>
        </span>
      ),
      centerSymbol: (
        <g transform="translate(-22,-22)">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 3h6" />
            <path d="M10 3v5l-6 10a2 2 0 001.7 3h12.6a2 2 0 001.7-3l-6-10V3" />
            <path d="M6 16h12" />
          </svg>
        </g>
      ),
      highMark: Math.round(stats.chemHigh * animProgress),
      lowMark: Math.round(stats.chemLow * animProgress),
      rawCorrectPct: stats.ch.cP,
      animC: animChemC,
      animW: animChemW,
      animU: animChemU,
      qCorrect: Math.round(stats.ch.c * animProgress),
      qWrong: Math.round(stats.ch.w * animProgress),
      qUnatt: Math.round(stats.ch.u * animProgress),
      animQCorrect: stats.ch.c * animProgress,
      animQWrong: stats.ch.w * animProgress,
      animQUnatt: stats.ch.u * animProgress,
    },
  ];

  return (
    <section style={{ 
      width: '100%',
      padding: '20px 4% 30px 4%',
      display: 'flex',
      justifyContent: 'center',
      boxSizing: 'border-box',
      background: '#f8fafc', 
      fontFamily: "'Inter', sans-serif"
    }}>
      
      <style>{`
        .subj-rows-stack {
          display: flex;
          flex-direction: column;
          gap: 18px;
          margin-top: 24px;
        }
        .subj-row-card {
          position: relative;
          background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
          border: 1.5px solid #cbd5e1;
          border-radius: 18px;
          box-shadow: 0 6px 20px -4px rgba(15, 23, 42, 0.07);
          overflow: hidden;
          padding: 18px 24px 18px 20px;
          transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
        }
        .hover-math { border-top: 4px solid #bfdbfe; }
        .hover-phy  { border-top: 4px solid #a7f3d0; }
        .hover-chem { border-top: 4px solid #fed7aa; }
        .hover-math:hover {
          transform: translateY(-6px);
          border-color: #3b82f6;
          border-top-color: #2563eb;
          box-shadow: 0 18px 34px -6px rgba(37, 99, 235, 0.28), 0 0 0 1px rgba(59, 130, 246, 0.18);
        }
        .hover-phy:hover {
          transform: translateY(-6px);
          border-color: #10b981;
          border-top-color: #059669;
          box-shadow: 0 18px 34px -6px rgba(16, 185, 129, 0.28), 0 0 0 1px rgba(16, 185, 129, 0.18);
        }
        .hover-chem:hover {
          transform: translateY(-6px);
          border-color: #f97316;
          border-top-color: #ea580c;
          box-shadow: 0 18px 34px -6px rgba(249, 115, 22, 0.28), 0 0 0 1px rgba(249, 115, 22, 0.18);
        }
        .subj-ribbon {
          position: absolute;
          top: 0;
          left: 0;
          width: 170px;
          display: inline-flex;
          align-items: center;
          justify-content: flex-start;
          gap: 9px;
          color: #ffffff;
          font-size: 14.5px;
          font-weight: 700;
          padding: 6px 16px 6px 12px;
          border-bottom-right-radius: 12px;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.12);
        }
        .subj-ribbon-ico { display: inline-flex; align-items: center; justify-content: center; }
        .subj-row-grid {
          display: grid;
          grid-template-columns: 1.05fr 1px 1.28fr 1px 1.02fr;
          align-items: center;
          gap: 18px;
          padding-top: 22px;
        }
        .v-divider { width: 1px; height: 118px; background: #e2e8f0; }
        .marks-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .mark-box { border-radius: 12px; padding: 14px 14px; display: flex; flex-direction: column; gap: 5px; }
        .mark-hi { background: #f0fdf4; border: 1px solid #bbf7d0; }
        .mark-lo { background: #fef2f2; border: 1px solid #fecaca; }
        .mark-label { font-size: 12.5px; font-weight: 600; color: #334155; }
        .mark-val-row { display: flex; align-items: baseline; gap: 4px; }
        .mark-num-hi { font-size: 25px; font-weight: 900; color: #15803d; line-height: 1; }
        .mark-num-lo { font-size: 25px; font-weight: 900; color: #dc2626; line-height: 1; }
        .mark-den { font-size: 12.5px; font-weight: 600; color: #64748b; }
        .mark-arrow-hi { font-size: 11px; color: #16a34a; margin-left: 2px; }
        .mark-arrow-lo { font-size: 11px; color: #dc2626; margin-left: 2px; }
        .chart-col { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
        .col-heading { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 2px; }
        .diff-pill { font-size: 11.5px; font-weight: 700; padding: 3px 13px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05); }
        .breakdown-col { display: flex; flex-direction: column; align-items: center; justify-content: center; padding-left: 6px; }
        .breakdown-title { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
        .lollipop-area {
          width: 100%; max-width: 260px; height: 92px; position: relative;
          display: grid; grid-template-columns: repeat(3, 1fr); align-items: end; padding-bottom: 22px;
        }
        .lollipop-baseline { position: absolute; left: 6px; right: 6px; bottom: 22px; height: 1px; background: #cbd5e1; }
        .lollipop-item { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; position: relative; z-index: 2; }
        .lol-val { font-size: 13px; font-weight: 800; margin-bottom: 4px; line-height: 1; }
        .lol-stem-wrap { display: flex; flex-direction: column; align-items: center; }
        .lol-dot { width: 8px; height: 8px; border-radius: 50%; margin-bottom: -1px; }
        .lol-stem { width: 3px; border-radius: 2px 2px 0 0; }
        .lol-lbl { position: absolute; bottom: -19px; font-size: 11px; font-weight: 600; color: #475569; white-space: nowrap; }
        @media (max-width: 860px) {
          .subj-row-card { padding: 18px 16px; }
          .subj-row-grid { grid-template-columns: 1fr; gap: 18px; padding-top: 28px; }
          .v-divider { width: 100%; height: 1px; }
          .breakdown-col { padding-left: 0; }
        }
        
        .dash-outer-box {
          width: 100%;
          max-width: 1200px;
          background: linear-gradient(135deg, #dce6fc 0%, #eff5ff 55%, #e3f1f4 100%);
          border: 1.5px solid #8aa9eb;
          border-radius: 24px;
          padding: 32px 28px;
          box-shadow: 0 12px 32px -5px rgba(37, 99, 235, 0.12);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
          box-sizing: border-box;
        }
        .dash-outer-box:hover {
          transform: translateY(-4px);
          border-color: #3b82f6;
          box-shadow: 0 16px 36px -4px rgba(59, 130, 246, 0.22);
        }

        .kpi-border-hi {
          background: #ffffff;
          border: 1.5px solid #0284c7;
          border-top: 6px solid #0284c7;
          border-radius: 20px;
          padding: 16px 24px;
          box-shadow: 0 4px 16px rgba(2, 132, 199, 0.12);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .kpi-border-hi:hover {
          transform: translateY(-6px);
          border-color: #0284c7;
          border-top-color: #0369a1;
          box-shadow: 0 16px 32px -5px rgba(2, 132, 199, 0.35);
        }

        .kpi-border-lo {
          background: #ffffff;
          border: 1.5px solid #ea580c;
          border-top: 6px solid #ea580c;
          border-radius: 20px;
          padding: 16px 24px;
          box-shadow: 0 4px 16px rgba(234, 88, 12, 0.12);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .kpi-border-lo:hover {
          transform: translateY(-6px);
          border-color: #ea580c;
          border-top-color: #c2410c;
          box-shadow: 0 16px 32px -5px rgba(234, 88, 12, 0.35);
        }

        @media (max-width: 768px) {
          .dash-outer-box {
            padding: 22px 14px;
            border-radius: 18px;
          }
          .kpi-border-hi, .kpi-border-lo {
            padding: 14px 18px;
            border-radius: 16px;
          }
        }
      `}</style>

      <div className="dash-outer-box">
        <header className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            JEE Main 2027 <span className="text-[#0284c7]">Live Exam Analysis Dashboard</span>
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm mt-2 font-semibold">
            Aggregated performance analytics from over <span className="text-[#0284c7] font-bold">{Math.round(stats.totalStudents * animProgress)}</span> evaluated student response sheets
          </p>
        </header>

        <div className="space-y-8">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            
            {/* Overall Highest Score */}
            <div className="kpi-border-hi flex justify-between items-center">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-blue-50 border border-blue-200 text-[#0284c7] flex items-center justify-center text-2xl sm:text-3xl shrink-0">
                  🏆
                </div>
                <div>
                  <h3 className="text-slate-900 text-xs sm:text-sm font-extrabold uppercase tracking-wide">Overall Highest Score</h3>
                  <p className="text-slate-500 text-[11px] sm:text-xs mt-0.5 font-medium">Top candidate evaluated score</p>
                </div>
              </div>
              <div className="text-right shrink-0 pl-2">
                <div className="text-3xl sm:text-4xl md:text-5xl font-black text-[#0284c7] leading-none">
                  {Math.round(stats.overallHighest * animProgress)}
                </div>
                <p className="text-slate-500 mt-1 text-[11px] sm:text-xs font-semibold">out of 300</p>
              </div>
            </div>
            
            {/* Overall Lowest Score */}
            <div className="kpi-border-lo flex justify-between items-center">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-orange-50 border border-orange-200 text-[#ea580c] flex items-center justify-center text-2xl sm:text-3xl shrink-0">
                  📉
                </div>
                <div>
                  <h3 className="text-slate-900 text-xs sm:text-sm font-extrabold uppercase tracking-wide">Overall Lowest Score</h3>
                  <p className="text-slate-500 text-[11px] sm:text-xs mt-0.5 font-medium">Lowest recorded score</p>
                </div>
              </div>
              <div className="text-right shrink-0 pl-2">
                <div className="text-3xl sm:text-4xl md:text-5xl font-black text-[#ea580c] leading-none">
                  {Math.round(stats.overallLowest * animProgress)}
                </div>
                <p className="text-slate-500 mt-1 text-[11px] sm:text-xs font-semibold">out of 300</p>
              </div>
            </div>
          </div>
        </div>

        <div className="subj-rows-stack">
          {subjectCards.map((card) => (
            <SubjectAnalysisCard
              key={card.uid}
              totalStudents={stats.totalStudents}
              {...card}
            />
          ))}
        </div>
      </div>
  </section>
  );
};

export default AnalysisDashboard;
