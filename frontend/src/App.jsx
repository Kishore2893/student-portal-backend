import React, { useState, useEffect, useRef } from 'react';
import ExamConsole from './ExamConsole.jsx';
import Modals from './Modals';
import AnalysisDashboard from './AnalysisDashboard'; 
import JosaaDirectoryPage, { JosaaMainBanner } from './JosaaDirectoryPage.jsx';
import EapcetDirectoryPage, { EapcetMainBanner } from './EapcetDirectoryPage.jsx';
import { supabase } from './supabaseClient';

const REPORT_SUBJECT_META = {
  All: { short: 'All Qs', accent: '#38bdf8', softBg: 'rgba(56, 189, 248, 0.14)', border: '#0284c7', badgeText: '#7dd3fc', grad: 'linear-gradient(135deg, #0284c7, #2563eb)' },
  Mathematics: { short: 'Maths', accent: '#3b82f6', softBg: 'rgba(59, 130, 246, 0.14)', border: '#2563eb', badgeText: '#93c5fd', grad: 'linear-gradient(135deg, #1d4ed8, #3b82f6)' },
  Physics: { short: 'Physics', accent: '#22c55e', softBg: 'rgba(34, 197, 94, 0.14)', border: '#16a34a', badgeText: '#86efac', grad: 'linear-gradient(135deg, #15803d, #22c55e)' },
  Chemistry: { short: 'Chemistry', accent: '#f59e0b', softBg: 'rgba(245, 158, 11, 0.15)', border: '#d97706', badgeText: '#fcd34d', grad: 'linear-gradient(135deg, #b45309, #f59e0b)' }
};

function getFilteredSubjectQuestions(scoreData, subjectName, statusFilter = 'All') {
  const subjectOrder = subjectName === 'All' ? ['Mathematics', 'Physics', 'Chemistry'] : [subjectName];
  const combined = [];
  subjectOrder.forEach((sub) => {
    const rawList = scoreData?.subjects?.[sub]?.questions || [];
    rawList.forEach((q, idx) => {
      combined.push({
        ...q,
        subjectName: sub,
        qNumber: idx + 1,
        globalNumber: combined.length + 1,
        section: q.section || (idx < 20 ? 'A' : 'B'),
        marks: typeof q.marks === 'number'
          ? q.marks
          : (q.status === 'Correct' ? 4 : q.status === 'Wrong' ? -1 : 0)
      });
    });
  });
  if (statusFilter === 'All') return combined;
  return combined.filter((q) => (q.status || 'Unattempted') === statusFilter);
}

function getStatusPillStyle(status, isLight = false) {
  const norm = (status || 'Unattempted').toLowerCase();
  if (norm === 'correct') {
    return isLight
      ? { label: '✓ Correct', bg: '#dcfce7', border: '#86efac', color: '#15803d', markColor: '#15803d' }
      : { label: '✓ Correct', bg: 'rgba(22, 163, 74, 0.18)', border: 'rgba(74, 222, 128, 0.45)', color: '#4ade80', markColor: '#4ade80' };
  }
  if (norm === 'wrong') {
    return isLight
      ? { label: '✗ Wrong', bg: '#fee2e2', border: '#fca5a5', color: '#dc2626', markColor: '#dc2626' }
      : { label: '✗ Wrong', bg: 'rgba(220, 38, 38, 0.18)', border: 'rgba(248, 113, 113, 0.45)', color: '#f87171', markColor: '#f87171' };
  }
  return isLight
    ? { label: '○ Unattempted', bg: '#fef3c7', border: '#fde047', color: '#b45309', markColor: '#64748b' }
    : { label: '○ Unattempted', bg: 'rgba(234, 179, 8, 0.16)', border: 'rgba(250, 204, 21, 0.4)', color: '#fde047', markColor: '#94a3b8' };
}

function resolveOptionSummaries(q) {
  const options = Array.isArray(q?.options) ? q.options : [];
  const correctKeys = Array.isArray(q?.correctKeys) ? q.correctKeys.map(k => String(k).trim()) : [];
  const studentOptId = q?.studentOptionId && q.studentOptionId !== '--' ? String(q.studentOptionId).trim() : '';

  const correctOptions = options.filter(opt => opt.optionId && correctKeys.includes(String(opt.optionId).trim()));
  const studentOption = options.find(opt => opt.optionId && studentOptId && String(opt.optionId).trim() === studentOptId) || null;
  return { options, correctKeys, studentOptId, correctOptions, studentOption };
}

const ThemeToggleButton = ({ viewerTheme, setViewerTheme, compact = false }) => {
  const isLight = viewerTheme === 'light';
  const size = compact ? '22px' : '26px';
  const fSize = compact ? '12px' : '13.5px';
  return (
    <button
      type="button"
      onClick={() => setViewerTheme(isLight ? 'dark' : 'light')}
      title={isLight ? 'Switch to Dark Mode' : 'Switch to Day Mode'}
      aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Day Mode'}
      style={{
        backgroundColor: isLight ? '#e2e8f0' : '#0b162c',
        border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
        padding: '3px',
        borderRadius: '999px',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        flexShrink: 0
      }}
    >
      <span style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: fSize,
        backgroundColor: isLight ? '#ffffff' : 'transparent',
        boxShadow: isLight ? '0 1px 4px rgba(15, 23, 42, 0.16)' : 'none',
        opacity: isLight ? 1 : 0.55,
        transition: 'all 0.2s ease'
      }}>☀️</span>
      <span style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: fSize,
        backgroundColor: !isLight ? '#2563eb' : 'transparent',
        boxShadow: !isLight ? '0 2px 6px rgba(37, 99, 235, 0.45)' : 'none',
        opacity: !isLight ? 1 : 0.55,
        transition: 'all 0.2s ease'
      }}>🌙</span>
    </button>
  );
};

// Official NTA JEE Main Paper 1 (B.E./B.Tech) Qualifying Cutoffs for JEE (Advanced) (2019–2026)
const QUALIFYING_CUTOFF_CATEGORIES = [
  { key: 'year', label: 'Year', gradient: null },
  { key: 'crl', label: 'Common Rank List (CRL)', gradient: 'linear-gradient(90deg, #1d4ed8, #3b82f6)' },
  { key: 'ews', label: 'GEN-EWS', gradient: 'linear-gradient(90deg, #0e7490, #06b6d4)' },
  { key: 'obc', label: 'OBC-NCL', gradient: 'linear-gradient(90deg, #b45309, #f59e0b)' },
  { key: 'sc', label: 'SC', gradient: 'linear-gradient(90deg, #047857, #10b981)' },
  { key: 'st', label: 'ST', gradient: 'linear-gradient(90deg, #6d28d9, #8b5cf6)' },
  { key: 'pwd', label: 'PwD / PwBD', gradient: 'linear-gradient(90deg, #be123c, #f43f5e)' },
];

const JEE_MAIN_OFFICIAL_QUALIFYING_CUTOFFS = [
  { year: '2026', crl: '93.4123549', ews: '82.4164528', obc: '80.9232583', sc: '63.9172792', st: '52.0174712', pwd: '0.0023186', accent: '#3b82f6', chipBg: 'linear-gradient(135deg, #2563eb, #1d4ed8)' },
  { year: '2025', crl: '93.1023262', ews: '80.3830119', obc: '79.4313582', sc: '61.1526933', st: '47.9026465', pwd: '0.0079349', accent: '#6366f1', chipBg: 'linear-gradient(135deg, #4f46e5, #4338ca)' },
  { year: '2024', crl: '93.2362181', ews: '81.3266412', obc: '79.6757881', sc: '60.0923182', st: '46.6975840', pwd: '0.0018700', accent: '#14b8a6', chipBg: 'linear-gradient(135deg, #0d9488, #0f766e)' },
  { year: '2023', crl: '90.7788642', ews: '75.6229025', obc: '73.6114227', sc: '51.9776027', st: '37.2348772', pwd: '0.0013527', accent: '#10b981', chipBg: 'linear-gradient(135deg, #059669, #047857)' },
  { year: '2022', crl: '88.4121383', ews: '63.1114141', obc: '67.0090297', sc: '43.0820954', st: '26.7771328', pwd: '0.0031029', accent: '#f59e0b', chipBg: 'linear-gradient(135deg, #d97706, #b45309)' },
  { year: '2021', crl: '87.8992241', ews: '66.2214845', obc: '68.0234447', sc: '46.8825338', st: '34.6728999', pwd: '0.0096375', accent: '#f97316', chipBg: 'linear-gradient(135deg, #ea580c, #c2410c)' },
  { year: '2020', crl: '90.3765335', ews: '70.2435518', obc: '72.8887969', sc: '50.1760245', st: '39.0696101', pwd: '0.0618524', accent: '#ec4899', chipBg: 'linear-gradient(135deg, #db2777, #be185d)' },
  { year: '2019', crl: '89.7548849', ews: '78.2174869', obc: '74.3166557', sc: '54.0128155', st: '44.3345172', pwd: '0.1137173', accent: '#94a3b8', chipBg: 'linear-gradient(135deg, #64748b, #475569)' },
];

const QualifyingCutoffsSection = ({ isLight = false, isMobile = false }) => {
  const [hoveredYear, setHoveredYear] = useState(null);
  const gridCols = isMobile
    ? '70px 1.25fr 1fr 1fr 1fr 1fr 1fr'
    : '92px 1.25fr 1fr 1fr 1fr 1fr 1fr';

  return (
    <div style={{
      marginTop: isMobile ? '2px' : '2px',
      backgroundColor: isLight ? '#ffffff' : '#0f1c36',
      border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(148, 163, 184, 0.24)',
      borderRadius: isMobile ? '11px' : '14px',
      padding: isMobile ? '11px 10px' : '15px 18px',
      boxShadow: isLight ? '0 4px 16px rgba(15, 23, 42, 0.06)' : '0 12px 28px rgba(2, 6, 23, 0.42)',
      width: '100%',
      boxSizing: 'border-box'
    }}>
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        marginBottom: isMobile ? '10px' : '13px'
      }}>
        <div>
          <div style={{
            fontSize: isMobile ? '12px' : '14.5px',
            fontWeight: '800',
            color: isLight ? '#0f172a' : '#f8fafc',
            letterSpacing: '0.2px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span>🎯</span>
            <span>JEE MAIN OFFICIAL QUALIFYING CUTOFFS (2019 – 2026)</span>
          </div>
          <div style={{
            fontSize: isMobile ? '9.5px' : '11.5px',
            color: isLight ? '#475569' : '#94a3b8',
            marginTop: '2px'
          }}>
            Official NTA Qualifying Cutoff NTA Score (Percentile) for JEE (Advanced) Paper 1 (B.E./B.Tech)
          </div>
        </div>
        <span style={{
          backgroundColor: isLight ? '#ecfdf5' : 'rgba(16, 185, 129, 0.14)',
          border: isLight ? '1px solid #6ee7b7' : '1px solid rgba(16, 185, 129, 0.38)',
          color: isLight ? '#047857' : '#6ee7b7',
          fontSize: isMobile ? '9.5px' : '11px',
          fontWeight: '700',
          padding: isMobile ? '3px 8px' : '4px 10px',
          borderRadius: '999px',
          whiteSpace: 'nowrap'
        }}>
          ✓ Verified Official NTA Data
        </span>
      </div>

      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ minWidth: isMobile ? '630px' : '100%' }}>
          {/* Category Gradient Pill Headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: gridCols,
            gap: isMobile ? '5px' : '8px',
            marginBottom: '8px'
          }}>
            {QUALIFYING_CUTOFF_CATEGORIES.map((cat) => (
              <div
                key={cat.key}
                style={{
                  background: cat.gradient || (isLight ? '#e2e8f0' : '#334155'),
                  color: cat.gradient ? '#ffffff' : (isLight ? '#1e293b' : '#e2e8f0'),
                  border: cat.gradient ? 'none' : (isLight ? '1px solid #cbd5e1' : '1px solid #475569'),
                  textAlign: 'center',
                  padding: isMobile ? '6px 4px' : '8px 6px',
                  borderRadius: '999px',
                  fontSize: isMobile ? '10px' : '11.5px',
                  fontWeight: '800',
                  letterSpacing: '0.2px',
                  boxShadow: cat.gradient ? '0 3px 10px rgba(2, 6, 23, 0.18)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  whiteSpace: 'nowrap'
                }}
              >
                {cat.label}
              </div>
            ))}
          </div>

          {/* Year-Wise Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '5px' : '6px' }}>
            {JEE_MAIN_OFFICIAL_QUALIFYING_CUTOFFS.map((row, rIdx) => {
              const isHover = hoveredYear === row.year;
              const defaultBg = isLight
                ? (rIdx % 2 === 0 ? '#f8fafc' : '#ffffff')
                : (rIdx % 2 === 0 ? 'rgba(30, 41, 59, 0.55)' : 'rgba(15, 23, 42, 0.65)');
              const hoverBg = isLight ? '#eff6ff' : '#162b54';

              const rowBorderCol = isLight ? '#e2e8f0' : 'rgba(148, 163, 184, 0.16)';

              return (
              <div
                key={row.year}
                onMouseEnter={() => setHoveredYear(row.year)}
                onMouseLeave={() => setHoveredYear(null)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: gridCols,
                  gap: isMobile ? '5px' : '8px',
                  alignItems: 'center',
                  backgroundColor: isHover ? hoverBg : defaultBg,
                  borderTop: `1px solid ${rowBorderCol}`,
                  borderRight: `1px solid ${rowBorderCol}`,
                  borderBottom: `1px solid ${rowBorderCol}`,
                  borderLeft: `${isHover ? '5px' : '3px'} solid ${row.accent}`,
                  borderRadius: '10px',
                  padding: isMobile ? '5px 0' : '7px 0',
                  boxShadow: isHover ? '0 4px 14px rgba(37, 99, 235, 0.16)' : 'none',
                  transform: isHover ? 'translateY(-1px)' : 'none',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
                  cursor: 'default'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <span style={{
                    background: row.chipBg,
                    color: '#ffffff',
                    minWidth: isMobile ? '50px' : '64px',
                    padding: isMobile ? '3px 8px' : '4px 12px',
                    borderRadius: '8px',
                    fontSize: isMobile ? '11px' : '12.5px',
                    fontWeight: '800',
                    textAlign: 'center',
                    boxShadow: isHover || row.year === '2026' ? '0 2px 8px rgba(37, 99, 235, 0.35)' : 'none'
                  }}>
                    {row.year}
                  </span>
                </div>
                {['crl', 'ews', 'obc', 'sc', 'st', 'pwd'].map((k) => (
                  <div
                    key={k}
                    style={{
                      textAlign: 'center',
                      fontSize: isMobile ? '11px' : '13px',
                      fontWeight: k === 'crl' || isHover ? '800' : '600',
                      color: isHover
                        ? (isLight ? '#1d4ed8' : '#ffffff')
                        : (isLight ? (k === 'crl' ? '#0f172a' : '#1e293b') : (k === 'crl' ? '#ffffff' : '#f1f5f9')),
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {row[k]}
                  </div>
                ))}
              </div>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{
        marginTop: '10px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '6px 16px',
        fontSize: isMobile ? '9px' : '10.5px',
        color: isLight ? '#64748b' : '#94a3b8'
      }}>
        <span>Source: National Testing Agency (nta.ac.in / jeemain.nta.nic.in)</span>
        <span>Note: Above percentiles are for JEE (Advanced) eligibility; JoSAA NIT/IIIT/GFTI admission depends on Ranks.</span>
      </div>
    </div>
  );
};

const ReportTabSwitcher = ({ reportTab, setReportTab, totalQsCount, isMobile, inlineHeader = false, isLight = false }) => (
  <div style={inlineHeader ? {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    backgroundColor: isLight ? '#e2e8f0' : '#0b162c',
    border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a',
    padding: '4px',
    borderRadius: '11px'
  } : {
    display: 'flex',
    gap: isMobile ? '6px' : '8px',
    padding: isMobile ? '8px 10px' : '8px 18px',
    backgroundColor: isLight ? '#f1f5f9' : '#09152c',
    borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a',
    justifyContent: 'center',
    flexWrap: 'wrap'
  }}>
    <button
      type="button"
      onClick={() => setReportTab('scorecard')}
      style={{
        flex: isMobile ? 1 : '0 0 auto',
        padding: inlineHeader ? '6px 12px' : (isMobile ? '7px 10px' : '8px 16px'),
        borderRadius: '8px',
        border: reportTab === 'scorecard' ? '1px solid #60a5fa' : '1px solid transparent',
        background: reportTab === 'scorecard'
          ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
          : (inlineHeader ? 'transparent' : (isLight ? '#ffffff' : '#0f172a')),
        color: reportTab === 'scorecard' ? '#ffffff' : (isLight ? '#334155' : '#cbd5e1'),
        fontSize: inlineHeader ? '12px' : (isMobile ? '11.5px' : '13px'),
        fontWeight: '700',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '5px',
        whiteSpace: 'nowrap',
        boxShadow: reportTab === 'scorecard' ? '0 3px 10px rgba(37, 99, 235, 0.32)' : 'none',
        transition: 'all 0.18s ease'
      }}
    >
      <span>📊</span>
      <span>Scorecard Summary</span>
    </button>
    <button
      type="button"
      onClick={() => setReportTab('questions')}
      style={{
        flex: isMobile ? 1.25 : '0 0 auto',
        padding: inlineHeader ? '6px 12px' : (isMobile ? '7px 10px' : '8px 16px'),
        borderRadius: '8px',
        border: reportTab === 'questions' ? '1px solid #38bdf8' : (inlineHeader ? '1px solid transparent' : '1px solid #1d4ed8'),
        background: reportTab === 'questions'
          ? 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)'
          : (inlineHeader ? (isLight ? '#dbeafe' : 'rgba(30, 58, 138, 0.35)') : (isLight ? '#eff6ff' : 'rgba(30, 58, 138, 0.28)')),
        color: reportTab === 'questions' ? '#ffffff' : (isLight ? '#1d4ed8' : '#93c5fd'),
        fontSize: inlineHeader ? '12px' : (isMobile ? '11.5px' : '13px'),
        fontWeight: '700',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '5px',
        whiteSpace: 'nowrap',
        boxShadow: reportTab === 'questions' ? '0 3px 10px rgba(14, 165, 233, 0.32)' : 'none',
        transition: 'all 0.18s ease'
      }}
    >
      <span>📖</span>
      <span>Question Paper • {totalQsCount || 75} Qs</span>
    </button>
  </div>
);

const QuestionPaperTab = ({
  scoreData,
  qViewerSubject,
  setQViewerSubject,
  qViewerStatus,
  setQViewerStatus,
  onSelectQuestion,
  isMobile,
  viewerTheme = 'dark'
}) => {
  const isLight = viewerTheme === 'light';
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const allSubjectQuestions = getFilteredSubjectQuestions(scoreData, qViewerSubject, 'All');
  const filteredQuestions = getFilteredSubjectQuestions(scoreData, qViewerSubject, qViewerStatus);
  const totalPaperQs =
    (scoreData?.subjects?.Mathematics?.questions?.length || 0) +
    (scoreData?.subjects?.Physics?.questions?.length || 0) +
    (scoreData?.subjects?.Chemistry?.questions?.length || 0) || 75;

  const countByStatus = {
    All: allSubjectQuestions.length,
    Correct: allSubjectQuestions.filter(q => q.status === 'Correct').length,
    Wrong: allSubjectQuestions.filter(q => q.status === 'Wrong').length,
    Unattempted: allSubjectQuestions.filter(q => (q.status || 'Unattempted') === 'Unattempted').length
  };

  const getSubjectPillPalette = (subName) => {
    if (isLight) {
      if (subName === 'Physics') return { bg: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' };
      if (subName === 'Chemistry') return { bg: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' };
      return { bg: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
    }
    if (subName === 'Physics') return { bg: 'rgba(34, 197, 94, 0.2)', color: '#86efac', border: '1px solid rgba(34, 197, 94, 0.45)' };
    if (subName === 'Chemistry') return { bg: 'rgba(245, 158, 11, 0.2)', color: '#fcd34d', border: '1px solid rgba(245, 158, 11, 0.45)' };
    return { bg: 'rgba(59, 130, 246, 0.22)', color: '#93c5fd', border: '1px solid rgba(59, 130, 246, 0.45)' };
  };

  const renderAnsText = (q, isCorrectCol) => {
    const isSecB = q.section === 'B' || q.qNumber > 20;
    const { correctKeys, studentOptId, correctOptions, studentOption } = resolveOptionSummaries(q);
    const isCorrectStatus = (q.status || '').toLowerCase() === 'correct';
    const isWrongStatus = (q.status || '').toLowerCase() === 'wrong';
    const greenColor = isLight ? '#15803d' : '#4ade80';
    const redColor = isLight ? '#dc2626' : '#f87171';
    const mutedColor = isLight ? '#64748b' : '#94a3b8';

    if (isSecB) {
      if (isCorrectCol) {
        return (
          <span style={{ color: greenColor, fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>
            {q.isDrop ? 'Dropped (+4)' : (correctKeys.length > 0 ? `Key: ${correctKeys.join(' / ')}` : '—')}
          </span>
        );
      }
      if (!q.chosenAnswer || q.chosenAnswer === '--') {
        return <span style={{ color: mutedColor, fontWeight: '700' }}>—</span>;
      }
      return (
        <span style={{ color: isCorrectStatus ? greenColor : isWrongStatus ? redColor : (isLight ? '#0f172a' : '#e2e8f0'), fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>
          Value: {q.chosenAnswer}
        </span>
      );
    }

    if (isCorrectCol) {
      if (q.isDrop) {
        return <span style={{ color: greenColor, fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>Dropped (+4)</span>;
      }
      if (correctOptions.length > 0) {
        const opt = correctOptions[0];
        return (
          <span style={{ color: greenColor, fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>
            Option {opt.label} ({opt.optionId || '—'})
          </span>
        );
      }
      return (
        <span style={{ color: greenColor, fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>
          {correctKeys.length > 0 ? correctKeys.join(', ') : '—'}
        </span>
      );
    }

    if (!studentOptId) {
      return <span style={{ color: mutedColor, fontWeight: '700' }}>—</span>;
    }

    const ansColor = isCorrectStatus ? greenColor : isWrongStatus ? redColor : (isLight ? '#334155' : '#cbd5e1');
    return (
      <span style={{ color: ansColor, fontWeight: '700', fontSize: isMobile ? '11.5px' : '12.5px' }}>
        {studentOption ? `Option ${studentOption.label} (${studentOptId})` : studentOptId}
      </span>
    );
  };

  return (
    <div style={{ padding: isMobile ? '10px 8px 18px' : '14px 0 16px', display: 'flex', flexDirection: 'column', gap: '12px', flex: isMobile ? undefined : 1, minHeight: 0 }}>
      {/* Subject (Left) & Status (Right) Filters */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        backgroundColor: isLight ? '#ffffff' : '#0b162c',
        border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a',
        borderRadius: '12px',
        padding: isMobile ? '10px' : '12px 16px',
        boxShadow: isLight ? '0 2px 8px rgba(15, 23, 42, 0.04)' : 'none',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* SUBJECT LEFT */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            {!isMobile && (
              <span style={{ fontSize: '10.5px', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.4px', marginRight: '2px' }}>
                Subject:
              </span>
            )}
            {['All', 'Mathematics', 'Physics', 'Chemistry'].map((subName) => {
              const meta = REPORT_SUBJECT_META[subName];
              const isActive = qViewerSubject === subName;
              const subQs = subName === 'All'
                ? totalPaperQs
                : (scoreData?.subjects?.[subName]?.questions?.length || 25);
              return (
                <button
                  key={subName}
                  type="button"
                  onClick={() => { setQViewerSubject(subName); }}
                  style={{
                    padding: isMobile ? '5px 9px' : '5px 12px',
                    borderRadius: '999px',
                    border: isActive ? '1px solid #1d4ed8' : (isLight ? '1px solid #cbd5e1' : '1px solid #334155'),
                    background: isActive ? '#2563eb' : (isLight ? '#ffffff' : '#0f172a'),
                    color: isActive ? '#ffffff' : (isLight ? '#334155' : '#e2e8f0'),
                    fontSize: isMobile ? '11px' : '11.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: isActive ? '0 2px 6px rgba(37, 99, 235, 0.28)' : 'none'
                  }}
                >
                  {subName === 'All' ? `All (${subQs})` : `${isMobile ? meta.short : subName} (${subQs})`}
                </button>
              );
            })}
          </div>

          {/* STATUS RIGHT */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            {!isMobile && (
              <span style={{ fontSize: '10.5px', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.4px', marginRight: '2px' }}>
                Status:
              </span>
            )}
            {[
              { id: 'All', label: `All (${countByStatus.All})`, lBg: '#2563eb', lColor: '#ffffff', lBorder: '#1d4ed8', dBg: '#1e3a8a', dColor: '#60a5fa', dBorder: '#60a5fa' },
              { id: 'Correct', label: `✓ Correct (${countByStatus.Correct})`, lBg: '#dcfce7', lColor: '#15803d', lBorder: '#86efac', dBg: 'rgba(22, 163, 74, 0.16)', dColor: '#4ade80', dBorder: 'rgba(74, 222, 128, 0.45)' },
              { id: 'Wrong', label: `✗ Wrong (${countByStatus.Wrong})`, lBg: '#fee2e2', lColor: '#dc2626', lBorder: '#fca5a5', dBg: 'rgba(220, 38, 38, 0.16)', dColor: '#f87171', dBorder: 'rgba(248, 113, 113, 0.45)' },
              { id: 'Unattempted', label: `○ Unattempted (${countByStatus.Unattempted})`, lBg: '#fef9c3', lColor: '#a16207', lBorder: '#fde047', dBg: 'rgba(234, 179, 8, 0.14)', dColor: '#facc15', dBorder: 'rgba(250, 204, 21, 0.4)' }
            ].map((st) => {
              const active = qViewerStatus === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setQViewerStatus(st.id)}
                  style={{
                    padding: isMobile ? '5px 9px' : '5px 12px',
                    borderRadius: '999px',
                    border: active
                      ? `1.5px solid ${isLight ? (st.id === 'All' ? '#1d4ed8' : st.lColor) : st.dColor}`
                      : `1px solid ${isLight ? st.lBorder : st.dBorder}`,
                    backgroundColor: isLight
                      ? (st.id === 'All' && !active ? '#ffffff' : st.lBg)
                      : st.dBg,
                    color: isLight
                      ? (st.id === 'All' && !active ? '#334155' : st.lColor)
                      : st.dColor,
                    fontSize: isMobile ? '10.5px' : '11.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: active ? '0 2px 6px rgba(37, 99, 235, 0.18)' : 'none'
                  }}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: isLight ? '#eff6ff' : 'rgba(14, 165, 233, 0.1)',
          border: isLight ? '1px solid #bfdbfe' : '1px solid rgba(56, 189, 248, 0.35)',
          borderRadius: '8px',
          padding: '7px 12px',
          fontSize: isMobile ? '10.5px' : '12px',
          color: isLight ? '#1e40af' : '#bae6fd',
          fontWeight: '600'
        }}>
          <span>ℹ️</span>
          <span>Click any row or the <b>👁 View</b> pill button to inspect the full Question image, all 4 Option images &amp; Official Key popup.</span>
        </div>
      </div>

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '28px 16px', backgroundColor: isLight ? '#ffffff' : '#0b162c', borderRadius: '12px', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', color: isLight ? '#475569' : '#94a3b8', fontSize: '13px', fontWeight: '600' }}>
          No questions match this filter in {qViewerSubject}.
        </div>
      ) : isMobile ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filteredQuestions.map((q, idx) => {
            const stStyle = getStatusPillStyle(q.status, isLight);
            const subPal = getSubjectPillPalette(q.subjectName);
            const markStr = q.marks > 0 ? `+${q.marks}` : String(q.marks);
            return (
              <div
                key={`${q.questionId}-${idx}`}
                onClick={() => onSelectQuestion(idx)}
                style={{
                  backgroundColor: isLight ? '#ffffff' : '#0b162c',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a',
                  borderRadius: '10px',
                  padding: '10px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                      Q.{qViewerSubject === 'All' ? q.globalNumber : q.qNumber}
                    </span>
                    <span style={{ fontSize: '11.5px', color: isLight ? '#0f172a' : '#f8fafc', fontWeight: '700' }}>{q.questionId}</span>
                    <span style={{
                      background: isLight ? '#eff6ff' : 'rgba(37, 99, 235, 0.2)',
                      color: isLight ? '#1d4ed8' : '#93c5fd',
                      border: isLight ? '1px solid #bfdbfe' : '1px solid rgba(96, 165, 250, 0.45)',
                      fontSize: '10px',
                      fontWeight: '700',
                      padding: '2px 8px',
                      borderRadius: '999px'
                    }}>
                      👁 View
                    </span>
                    {(q.hasSolution || q.solution) && (
                      <span style={{
                        background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.18)',
                        color: isLight ? '#b45309' : '#fcd34d',
                        border: isLight ? '1px solid #fcd34d' : '1px solid rgba(245, 158, 11, 0.45)',
                        fontSize: '9.5px',
                        fontWeight: '800',
                        padding: '2px 7px',
                        borderRadius: '999px'
                      }}>
                        💡 Sol
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ backgroundColor: stStyle.bg, border: `1px solid ${stStyle.border}`, color: stStyle.color, padding: '2px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: '700' }}>
                      {stStyle.label}
                    </span>
                    <span style={{ color: stStyle.markColor, fontWeight: '800', fontSize: '12px' }}>{markStr}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ backgroundColor: subPal.bg, color: subPal.color, border: subPal.border, fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '999px' }}>
                    {q.subjectName}
                  </span>
                  <span style={{ fontSize: '10px', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '600' }}>Sec {q.section}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b', paddingTop: '6px', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                    <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>You:</span>
                    {renderAnsText(q, false)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
                    <span style={{ color: isLight ? '#64748b' : '#94a3b8' }}>Key:</span>
                    {renderAnsText(q, true)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ backgroundColor: isLight ? '#ffffff' : '#0b162c', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a', borderRadius: '12px', overflow: 'hidden', boxShadow: isLight ? '0 4px 16px rgba(15, 23, 42, 0.05)' : 'none', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '72px 248px 115px 115px 1fr 1fr 64px',
            gap: '8px',
            padding: '11px 18px',
            backgroundColor: isLight ? '#f8fafc' : '#0f1e3a',
            borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a',
            fontSize: '11.5px',
            fontWeight: '800',
            color: isLight ? '#334155' : '#93c5fd',
            textTransform: 'uppercase',
            letterSpacing: '0.4px',
            flexShrink: 0,
            overflowY: 'hidden',
            scrollbarGutter: 'stable'
          }}>
            <div>Q.No</div>
            <div>Question ID</div>
            <div>Subject</div>
            <div>Status</div>
            <div>Your Answer</div>
            <div>Correct Answer</div>
            <div style={{ textAlign: 'right' }}>Marks</div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, scrollbarGutter: 'stable' }}>
            {filteredQuestions.map((q, idx) => {
              const stStyle = getStatusPillStyle(q.status, isLight);
              const subPal = getSubjectPillPalette(q.subjectName);
              const markStr = q.marks > 0 ? `+${q.marks}` : String(q.marks);
              const isHover = hoveredIdx === idx;
              const rowBgDefault = isLight
                ? '#ffffff'
                : (idx % 2 === 0 ? '#0b162c' : '#0d1a33');
              const rowBgHover = isLight ? '#eff6ff' : '#14274c';

              return (
                <div
                  key={`${q.questionId}-${idx}`}
                  onClick={() => onSelectQuestion(idx)}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '72px 248px 115px 115px 1fr 1fr 64px',
                    gap: '8px',
                    alignItems: 'center',
                    padding: '11px 18px',
                    borderBottom: idx === filteredQuestions.length - 1 ? 'none' : (isLight ? '1px solid #e2e8f0' : '1px solid #1e293b'),
                    backgroundColor: isHover ? rowBgHover : rowBgDefault,
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease'
                  }}
                >
                  <div style={{ fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', fontSize: '13px' }}>
                    {qViewerSubject === 'All' ? q.globalNumber : q.qNumber}.{' '}
                    <span style={{ color: isLight ? '#64748b' : '#94a3b8', fontSize: '10px', fontWeight: '600' }}>Sec {q.section}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                    <span style={{ color: isLight ? '#0f172a' : '#f8fafc', fontWeight: '800', fontSize: '13px', fontVariantNumeric: 'tabular-nums', minWidth: '82px' }}>
                      {q.questionId}
                    </span>
                    <span style={{
                      background: isHover
                        ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                        : (isLight ? '#eff6ff' : 'rgba(37, 99, 235, 0.2)'),
                      color: isHover ? '#ffffff' : (isLight ? '#1d4ed8' : '#93c5fd'),
                      border: isHover
                        ? '1px solid #1d4ed8'
                        : (isLight ? '1px solid #bfdbfe' : '1px solid rgba(96, 165, 250, 0.45)'),
                      fontSize: '10.5px',
                      fontWeight: '700',
                      padding: '3px 9px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      boxShadow: isHover ? '0 2px 6px rgba(37, 99, 235, 0.28)' : 'none',
                      transition: 'all 0.15s ease',
                      whiteSpace: 'nowrap'
                    }}>
                      {isHover && (q.hasSolution || q.solution) ? '👁 View + 💡 Sol' : '👁 View'}
                    </span>
                    {!isHover && (q.hasSolution || q.solution) && (
                      <span style={{
                        background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.18)',
                        color: isLight ? '#b45309' : '#fcd34d',
                        border: isLight ? '1px solid #fcd34d' : '1px solid rgba(245, 158, 11, 0.45)',
                        fontSize: '9.5px',
                        fontWeight: '800',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap'
                      }}>
                        💡 Sol Ready
                      </span>
                    )}
                  </div>

                  <div>
                    <span style={{ backgroundColor: subPal.bg, color: subPal.color, border: subPal.border, padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', display: 'inline-block' }}>
                      {q.subjectName}
                    </span>
                  </div>

                  <div>
                    <span style={{ display: 'inline-block', backgroundColor: stStyle.bg, border: `1px solid ${stStyle.border}`, color: stStyle.color, padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700' }}>
                      {stStyle.label}
                    </span>
                  </div>

                  <div style={{ minWidth: 0 }}>{renderAnsText(q, false)}</div>
                  <div style={{ minWidth: 0 }}>{renderAnsText(q, true)}</div>

                  <div style={{ textAlign: 'right', color: stStyle.markColor, fontWeight: '800', fontSize: '13.5px' }}>
                    {markStr}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const QuestionDetailModal = ({ filteredQuestions, selectedIdx, subjectName, onClose, onSelectIdx, viewerTheme = 'dark', setViewerTheme }) => {
  const [zoomedImgUrl, setZoomedImgUrl] = useState(null);
  const [solViewMode, setSolViewMode] = useState('both');
  const [liveSolMap, setLiveSolMap] = useState({});
  const [solLoading, setSolLoading] = useState(false);
  const [solErrorState, setSolErrorState] = useState({ qId: null, msg: '' });

  useEffect(() => {
    setZoomedImgUrl(null);
  }, [selectedIdx]);

  useEffect(() => {
    if (selectedIdx === null || selectedIdx === undefined) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (zoomedImgUrl) {
          setZoomedImgUrl(null);
        } else {
          onClose();
        }
      } else if (!zoomedImgUrl && e.key === 'ArrowLeft' && selectedIdx > 0) {
        onSelectIdx(selectedIdx - 1);
      } else if (!zoomedImgUrl && e.key === 'ArrowRight' && selectedIdx < filteredQuestions.length - 1) {
        onSelectIdx(selectedIdx + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [selectedIdx, filteredQuestions.length, onClose, onSelectIdx, zoomedImgUrl]);

  if (selectedIdx === null || selectedIdx === undefined) return null;
  const q = filteredQuestions[selectedIdx];
  if (!q) return null;

  const isLight = viewerTheme === 'light';
  const activeSubName = q.subjectName || subjectName;
  const stStyle = getStatusPillStyle(q.status, isLight);
  const subMeta = REPORT_SUBJECT_META[activeSubName] || REPORT_SUBJECT_META.Mathematics;
  const isSecB = q.section === 'B' || q.qNumber > 20;
  const { options, correctKeys, studentOptId } = resolveOptionSummaries(q);
  const markStr = q.marks > 0 ? `+${q.marks}` : String(q.marks);
  const activeSol = q.solution || liveSolMap[q.questionId] || null;
  const activeSolError = solErrorState.qId === q.questionId ? solErrorState.msg : '';

  const handleLoadLiveSolution = async () => {
    if (!q?.questionId || solLoading) return;
    setSolLoading(true);
    setSolErrorState({ qId: q.questionId, msg: '' });
    try {
      const resp = await fetch('https://student-portal-backend-vo2b.onrender.com/api/generate-solution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: q.questionId,
          subjectName: activeSubName,
          correctKeys
        })
      });
      const json = await resp.json();
      if (json.success && json.solution) {
        setLiveSolMap((prev) => ({ ...prev, [q.questionId]: json.solution }));
      } else {
        setSolErrorState({
          qId: q.questionId,
          msg: json.message || 'Official solution will be available once shift key is processed.'
        });
      }
    } catch {
      setSolErrorState({ qId: q.questionId, msg: 'Could not connect to solution server right now.' });
    } finally {
      setSolLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundColor: isLight ? 'rgba(15, 23, 42, 0.65)' : 'rgba(2, 6, 23, 0.86)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '880px',
          maxHeight: '95vh',
          backgroundColor: isLight ? '#f8fafc' : '#0b1324',
          border: isLight ? '1px solid #93c5fd' : '1px solid #2563eb',
          borderRadius: '16px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: isLight ? '#0f172a' : '#ffffff',
          fontFamily: '"Segoe UI", sans-serif'
        }}
      >
        {/* Header */}
        <div style={{
          padding: '10px 16px',
          borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
          background: isLight
            ? 'linear-gradient(90deg, #eff6ff 0%, #e0f2fe 55%, #eff6ff 100%)'
            : 'linear-gradient(90deg, #091122 0%, #10244a 55%, #091122 100%)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '14.5px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
              Question ID {q.questionId} • {subMeta.short} (Q.{q.qNumber})
            </span>
            <span style={{ fontSize: '11px', fontWeight: '700', backgroundColor: isLight ? '#dbeafe' : subMeta.softBg, color: isLight ? '#1e40af' : subMeta.badgeText, border: `1px solid ${subMeta.accent}`, padding: '2px 8px', borderRadius: '999px' }}>
              Section {q.section}
            </span>
            {q.isDrop && (
              <span style={{ fontSize: '11px', fontWeight: '700', backgroundColor: isLight ? '#fef3c7' : 'rgba(234, 179, 8, 0.2)', color: isLight ? '#b45309' : '#fde047', border: '1px solid #eab308', padding: '2px 8px', borderRadius: '999px' }}>
                Dropped (+4 Bonus)
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {setViewerTheme && <ThemeToggleButton viewerTheme={viewerTheme} setViewerTheme={setViewerTheme} compact />}
            <button
              type="button"
              onClick={onClose}
              style={{
                backgroundColor: isLight ? '#ffffff' : '#1e293b',
                color: isLight ? '#0f172a' : '#e2e8f0',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #475569',
                padding: '5px 11px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '700'
              }}
            >
              Close ✕
            </button>
          </div>
        </div>

        {/* Fixed Screen-Fit Content */}
        <div style={{ padding: '12px 16px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
          {/* Question Stem + Status/Marks Row */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'stretch' }}>
            <div style={{ flex: '1 1 480px', backgroundColor: '#ffffff', borderRadius: '10px', padding: '10px 12px 26px', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '6px', minHeight: '72px', position: 'relative' }}>
              {Array.isArray(q.questionImgs) && q.questionImgs.length > 0 ? (
                <>
                  {q.questionImgs.map((imgUrl, i) => (
                    <img
                      key={i}
                      src={imgUrl}
                      alt={`Question ${q.questionId} part ${i + 1}`}
                      referrerPolicy="no-referrer"
                      onClick={() => setZoomedImgUrl(imgUrl)}
                      title="Click to zoom question image"
                      style={{ maxWidth: '100%', maxHeight: q.questionImgs.length > 1 ? '18vh' : '30vh', width: 'auto', objectFit: 'contain', display: 'block', cursor: 'zoom-in' }}
                    />
                  ))}
                  <span
                    onClick={() => setZoomedImgUrl(q.questionImgs[0])}
                    style={{ position: 'absolute', right: '8px', bottom: '5px', fontSize: '10.5px', fontWeight: '700', color: '#1d4ed8', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '2px 8px', borderRadius: '999px', cursor: 'zoom-in', userSelect: 'none' }}
                  >
                    🔍 Click image to zoom
                  </span>
                </>
              ) : q.questionImg ? (
                <>
                  <img
                    src={q.questionImg}
                    alt={`Question ${q.questionId}`}
                    referrerPolicy="no-referrer"
                    onClick={() => setZoomedImgUrl(q.questionImg)}
                    title="Click to zoom question image"
                    style={{ maxWidth: '100%', maxHeight: '30vh', width: 'auto', objectFit: 'contain', display: 'block', cursor: 'zoom-in' }}
                  />
                  <span
                    onClick={() => setZoomedImgUrl(q.questionImg)}
                    style={{ position: 'absolute', right: '8px', bottom: '5px', fontSize: '10.5px', fontWeight: '700', color: '#1d4ed8', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '2px 8px', borderRadius: '999px', cursor: 'zoom-in', userSelect: 'none' }}
                  >
                    🔍 Click image to zoom
                  </span>
                </>
              ) : q.questionText ? (
                <div style={{ color: '#0f172a', fontSize: '13.5px', fontWeight: '600', textAlign: 'left', width: '100%', lineHeight: 1.4 }}>{q.questionText}</div>
              ) : (
                <div style={{ color: '#475569', fontSize: '12.5px', fontWeight: '600', textAlign: 'center' }}>
                  Question image preview was not cached for this earlier sheet.
                </div>
              )}
            </div>

            <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'stretch' }}>
              <div style={{ backgroundColor: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', borderRadius: '10px', padding: '8px 13px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '4px', minWidth: '108px' }}>
                <div style={{ fontSize: '10px', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Status</div>
                <span style={{ backgroundColor: stStyle.bg, border: `1px solid ${stStyle.border}`, color: stStyle.color, padding: '3px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                  {stStyle.label}
                </span>
              </div>
              <div style={{ backgroundColor: isLight ? '#ffffff' : '#0f172a', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b', borderRadius: '10px', padding: '8px 13px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '2px', minWidth: '76px' }}>
                <div style={{ fontSize: '10px', color: isLight ? '#64748b' : '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Marks</div>
                <div style={{ fontSize: '20px', fontWeight: '900', color: stStyle.markColor }}>{markStr}</div>
              </div>
            </div>
          </div>

          {/* Answer Options or Section B Numerical Comparison */}
          {isSecB || options.length === 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <div style={{
                backgroundColor: q.status === 'Correct' ? (isLight ? '#dcfce7' : 'rgba(22, 163, 74, 0.14)') : q.status === 'Wrong' ? (isLight ? '#fee2e2' : 'rgba(220, 38, 38, 0.14)') : (isLight ? '#ffffff' : '#0f172a'),
                border: `1.5px solid ${q.status === 'Correct' ? '#22c55e' : q.status === 'Wrong' ? '#ef4444' : (isLight ? '#cbd5e1' : '#334155')}`,
                borderRadius: '10px',
                padding: '12px'
              }}>
                <div style={{ fontSize: '10.5px', color: isLight ? '#475569' : '#94a3b8', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Your Given Numerical Answer</div>
                <div style={{ fontSize: '19px', fontWeight: '900', color: isLight ? '#0f172a' : '#ffffff' }}>
                  {q.chosenAnswer && q.chosenAnswer !== '--' ? q.chosenAnswer : 'Unattempted (—)'}
                </div>
              </div>
              <div style={{
                backgroundColor: isLight ? '#dcfce7' : 'rgba(22, 163, 74, 0.14)',
                border: '1.5px solid #22c55e',
                borderRadius: '10px',
                padding: '12px'
              }}>
                <div style={{ fontSize: '10.5px', color: isLight ? '#15803d' : '#86efac', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Official NTA Answer Key</div>
                <div style={{ fontSize: '19px', fontWeight: '900', color: isLight ? '#16a34a' : '#4ade80' }}>
                  {q.isDrop ? 'Dropped (+4 Bonus)' : (correctKeys.length > 0 ? correctKeys.join(' / ') : '—')}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: isLight ? '#475569' : '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' }}>
                Answer Options
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '8px' }}>
                {options.map((opt) => {
                  const optIdClean = String(opt.optionId || '').trim();
                  const isCorrectOpt = optIdClean !== '' && correctKeys.includes(optIdClean);
                  const isStudentOpt = optIdClean !== '' && studentOptId !== '' && studentOptId === optIdClean;

                  let cardBg = isLight ? '#ffffff' : '#0f172a';
                  let cardBorder = isLight ? '#cbd5e1' : '#1e293b';
                  let badgeBg = isLight ? '#e2e8f0' : '#1e293b';
                  let badgeColor = isLight ? '#334155' : '#cbd5e1';

                  if (isCorrectOpt) {
                    cardBg = isLight ? '#dcfce7' : 'rgba(22, 163, 74, 0.14)';
                    cardBorder = '#22c55e';
                    badgeBg = '#16a34a';
                    badgeColor = '#ffffff';
                  } else if (isStudentOpt) {
                    cardBg = isLight ? '#fee2e2' : 'rgba(220, 38, 38, 0.14)';
                    cardBorder = '#ef4444';
                    badgeBg = '#dc2626';
                    badgeColor = '#ffffff';
                  }

                  return (
                    <div
                      key={opt.label}
                      style={{
                        backgroundColor: cardBg,
                        border: `1.5px solid ${cardBorder}`,
                        borderRadius: '10px',
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '22px', height: '22px', borderRadius: '6px', backgroundColor: badgeBg, color: badgeColor, fontWeight: '800', fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {opt.label}
                          </span>
                          <span style={{ fontSize: '10.5px', color: isLight ? '#475569' : '#94a3b8', fontWeight: '600' }}>ID: {opt.optionId || '—'}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {isCorrectOpt && (
                            <span style={{ backgroundColor: '#16a34a', color: '#ffffff', fontSize: '10px', fontWeight: '800', padding: '2px 6px', borderRadius: '6px' }}>
                              ✓ Correct Answer
                            </span>
                          )}
                          {isStudentOpt && (
                            <span style={{ backgroundColor: isCorrectOpt ? '#2563eb' : '#dc2626', color: '#ffffff', fontSize: '10px', fontWeight: '800', padding: '2px 6px', borderRadius: '6px' }}>
                              {isCorrectOpt ? '✓ Your Choice' : '✗ Your Choice'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '5px 8px', border: isLight ? '1px solid #e2e8f0' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '36px' }}>
                        {opt.imgSrc ? (
                          <img src={opt.imgSrc} alt={`Option ${opt.label}`} referrerPolicy="no-referrer" style={{ maxWidth: '100%', maxHeight: '54px', objectFit: 'contain' }} />
                        ) : (
                          <span style={{ color: '#0f172a', fontSize: '12.5px', fontWeight: '600' }}>
                            {opt.text || `Option ${opt.label} (${opt.optionId || 'N/A'})`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Short Method & Step-by-Step Solution */}
          <div style={{
            backgroundColor: isLight ? '#f8fafc' : '#0f172a',
            border: isLight ? '1.5px solid #93c5fd' : '1.5px solid #38bdf8',
            borderRadius: '12px',
            padding: '11px 13px',
            marginTop: '2px'
          }}>
            <style>{`
              .sol-header-bar {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                flex-wrap: nowrap;
              }
              @media (max-width: 760px) {
                .sol-header-bar {
                  flex-wrap: wrap;
                }
              }
            `}</style>
            <div
              className="sol-header-bar"
              style={{
                paddingBottom: activeSol ? '8px' : '0',
                borderBottom: activeSol ? (isLight ? '1px solid #cbd5e1' : '1px solid #334155') : 'none',
                marginBottom: activeSol ? '9px' : '0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'nowrap', flex: '1 1 0', minWidth: 0 }}>
                <span style={{ fontSize: '13px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  💡 Solution &amp; Concept
                </span>
                {activeSol ? (
                  <>
                    <span style={{
                      backgroundColor: isLight ? '#dcfce7' : '#15803d',
                      color: isLight ? '#15803d' : '#ffffff',
                      border: isLight ? '1px solid #86efac' : '1px solid #22c55e',
                      fontSize: '11px',
                      fontWeight: '700',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}>
                      ✓ Verified with NTA Key
                    </span>
                    {activeSol.chapter && (
                      <span
                        title={activeSol.chapter}
                        style={{
                          backgroundColor: isLight ? '#eff6ff' : '#1e40af',
                          color: isLight ? '#1d4ed8' : '#ffffff',
                          border: isLight ? '1px solid #bfdbfe' : '1px solid #3b82f6',
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          minWidth: 0
                        }}
                      >
                        {activeSol.chapter}
                      </span>
                    )}
                  </>
                ) : (
                  <span style={{ fontSize: '11.5px', color: isLight ? '#475569' : '#cbd5e1', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeSolError || 'Pre-cached solutions appear instantly after NTA shift release.'}
                  </span>
                )}
              </div>

              {activeSol ? (
                <div style={{ display: 'inline-flex', flexShrink: 0, backgroundColor: isLight ? '#e2e8f0' : '#1e293b', padding: '3px', borderRadius: '8px', gap: '3px', border: isLight ? '1px solid #cbd5e1' : '1px solid #475569' }}>
                  {[
                    { id: 'both', label: 'Both Side-by-Side' },
                    { id: 'short', label: '⚡ Short Only' },
                    { id: 'full', label: '📝 Full Steps Only' }
                  ].map((tab) => {
                    const isAct = solViewMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSolViewMode(tab.id)}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '11px',
                          fontWeight: '700',
                          whiteSpace: 'nowrap',
                          backgroundColor: isAct ? '#0284c7' : 'transparent',
                          color: isAct ? '#ffffff' : (isLight ? '#1e293b' : '#e2e8f0')
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLoadLiveSolution}
                  disabled={solLoading}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: solLoading ? 'wait' : 'pointer',
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: '800',
                    opacity: solLoading ? 0.7 : 1
                  }}
                >
                  {solLoading ? '⏳ Checking Solution...' : '✨ Check / Load Solution'}
                </button>
              )}
            </div>

            {activeSol && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: solViewMode === 'both' ? 'repeat(auto-fit, minmax(260px, 1fr))' : '1fr',
                gap: '10px'
              }}>
                {(solViewMode === 'both' || solViewMode === 'short') && (
                  <div style={{
                    backgroundColor: '#fffbeb',
                    border: '1px solid #fcd34d',
                    borderLeft: '4px solid #f59e0b',
                    borderRadius: '9px',
                    padding: '10px 12px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                  }}>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '5px' }}>
                      ⚡ 30-Sec Short Method / Formula
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', lineHeight: 1.55, color: '#0f172a', fontWeight: '600' }}>
                      {(activeSol.shortMethod || []).map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                )}

                {(solViewMode === 'both' || solViewMode === 'full') && (
                  <div style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderLeft: '4px solid #10b981',
                    borderRadius: '9px',
                    padding: '10px 12px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                  }}>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: '#047857', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '5px' }}>
                      📝 Clear Step-by-Step Solution
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', lineHeight: 1.55, color: '#0f172a', fontWeight: '600' }}>
                      {(activeSol.fullSteps || []).map((step, i) => (
                        <div key={i}>{step}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Navigation */}
        <div style={{
          padding: '9px 16px',
          borderTop: isLight ? '1px solid #cbd5e1' : '1px solid #1e293b',
          backgroundColor: isLight ? '#eff6ff' : '#091122',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0
        }}>
          <span style={{ fontSize: '12.5px', color: isLight ? '#475569' : '#94a3b8', fontWeight: '700' }}>
            Q {selectedIdx + 1} / {filteredQuestions.length} ({subMeta.short})
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              disabled={selectedIdx <= 0}
              onClick={() => onSelectIdx(selectedIdx - 1)}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: isLight ? '1px solid #cbd5e1' : '1px solid #334155',
                backgroundColor: selectedIdx <= 0 ? (isLight ? '#f1f5f9' : '#0f172a') : (isLight ? '#ffffff' : '#1e293b'),
                color: selectedIdx <= 0 ? (isLight ? '#94a3b8' : '#475569') : (isLight ? '#0f172a' : '#ffffff'),
                fontWeight: '700',
                fontSize: '12.5px',
                cursor: selectedIdx <= 0 ? 'not-allowed' : 'pointer'
              }}
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={selectedIdx >= filteredQuestions.length - 1}
              onClick={() => onSelectIdx(selectedIdx + 1)}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid #2563eb',
                backgroundColor: selectedIdx >= filteredQuestions.length - 1 ? (isLight ? '#e2e8f0' : '#1e293b') : '#2563eb',
                color: selectedIdx >= filteredQuestions.length - 1 ? (isLight ? '#94a3b8' : '#475569') : '#ffffff',
                fontWeight: '700',
                fontSize: '12.5px',
                cursor: selectedIdx >= filteredQuestions.length - 1 ? 'not-allowed' : 'pointer'
              }}
            >
              Next →
            </button>
          </div>
        </div>
      </div>

      {/* Clear Full-Screen Single Question Image Zoom Lightbox */}
      {zoomedImgUrl && (
        <div
          onClick={(e) => { e.stopPropagation(); setZoomedImgUrl(null); }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.92)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000100,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
            boxSizing: 'border-box'
          }}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setZoomedImgUrl(null); }}
            style={{
              position: 'fixed',
              top: '16px',
              right: '20px',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              border: 'none',
              padding: '8px 14px',
              borderRadius: '999px',
              fontSize: '13px',
              fontWeight: '800',
              cursor: 'pointer',
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
              zIndex: 1000101
            }}
          >
            ✕ Close Zoom
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              padding: '18px',
              maxWidth: '94vw',
              maxHeight: '88vh',
              overflow: 'auto',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <img
              src={zoomedImgUrl}
              alt={`Zoomed Question ${q.questionId}`}
              referrerPolicy="no-referrer"
              style={{ maxWidth: '88vw', maxHeight: '82vh', width: 'auto', height: 'auto', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

const SecureShieldIcon = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden="true">
    <path
      d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
      fill="#99f6e4"
      stroke="#0d9488"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M9 12.2L11 14.2L15.2 10"
      stroke="#0f766e"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const HowToGetUrlModal = ({ isOpen, onClose, onGotItPaste }) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
        zIndex: 999999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '16px',
        boxSizing: 'border-box',
        fontFamily: '"Segoe UI", system-ui, sans-serif'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '490px',
          backgroundColor: '#ffffff',
          borderRadius: '20px',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)'
        }}
      >
        {/* Top Blue Header */}
        <div style={{
          position: 'relative',
          background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
          padding: '22px 24px 20px',
          textAlign: 'center',
          color: '#ffffff'
        }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              position: 'absolute',
              top: '14px',
              right: '14px',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              color: '#0f172a',
              border: 'none',
              fontSize: '15px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 3px 10px rgba(0,0,0,0.2)'
            }}
          >
            ✕
          </button>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px', paddingRight: '20px' }}>
            <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.25)', color: '#fef08a', border: '1px solid rgba(250, 204, 21, 0.4)', padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700' }}>
              ⚡ Instant Result
            </span>
            <span style={{ backgroundColor: 'rgba(244, 63, 94, 0.28)', color: '#fecdd3', border: '1px solid rgba(244, 63, 94, 0.45)', padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700' }}>
              🎯 Accurate
            </span>
            <span style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)', color: '#ffffff', border: '1px solid rgba(255, 255, 255, 0.28)', padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '700' }}>
              📄 Based on NTA Key
            </span>
          </div>

          <h2 style={{ margin: 0, fontSize: '21px', fontWeight: '800', letterSpacing: '-0.2px' }}>
            How to Get Your Response Sheet URL?
          </h2>
          <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#dbeafe', fontWeight: '500' }}>
            Follow these 3 easy steps to find your link
          </p>
        </div>

        {/* 3 Steps Body */}
        <div style={{ padding: '22px 24px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {[
              {
                num: '1',
                title: 'Open JEE Main Candidate Login (Response Sheet)',
                desc: (
                  <>
                    Log in to the official NTA JEE Main candidate portal (
                    <a
                      href="https://jeemain.nta.nic.in/"
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        color: '#2563eb',
                        fontWeight: '700',
                        textDecoration: 'underline',
                        textUnderlineOffset: '2px'
                      }}
                    >
                      jeemain.nta.nic.in
                    </a>
                    ) and open your response sheet.
                  </>
                )
              },
              {
                num: '2',
                title: 'Copy Full URL from Address Bar',
                desc: 'Once your response sheet opens, copy the complete link from your browser’s address bar.'
              },
              {
                num: '3',
                title: 'Paste URL & Click Calculate Score',
                desc: 'Paste the copied link into the input box above and click "Calculate Score" to view your marks.'
              }
            ].map((step, i) => (
              <div key={step.num} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', position: 'relative' }}>
                {i < 2 && (
                  <div style={{ position: 'absolute', left: '14px', top: '30px', bottom: '-16px', width: '2px', backgroundColor: '#bfdbfe' }} />
                )}
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: '800',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  zIndex: 1,
                  boxShadow: '0 3px 8px rgba(37, 99, 235, 0.25)'
                }}>
                  {step.num}
                </div>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#0f172a', marginBottom: '2px' }}>{step.title}</div>
                  <div style={{ fontSize: '13px', color: '#475569', lineHeight: '1.45', fontWeight: '500' }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div style={{
            backgroundColor: '#f1f5f9',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '10px 14px',
            textAlign: 'center',
            fontSize: '13px',
            fontWeight: '700',
            color: '#1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}>
            <SecureShieldIcon size={17} />
            <span>100% Secure • No password required</span>
          </div>

          <button
            type="button"
            onClick={onGotItPaste}
            style={{
              width: '100%',
              padding: '13px 20px',
              background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '11px',
              fontSize: '15px',
              fontWeight: '800',
              cursor: 'pointer',
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)'
            }}
          >
            Got It, Paste URL ✓
          </button>

          <div style={{ textAlign: 'center' }}>
            <a
              href="https://jeemain.nta.nic.in/"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#2563eb', fontSize: '13px', fontWeight: '700', textDecoration: 'none' }}
            >
              Go to Official NTA Website ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

function buildSampleQuestions(subPrefix, startId, correctIndices, wrongIndices, stems, stemSolutions = []) {
  return Array.from({ length: 25 }).map((_, i) => {
    const qId = String(startId + i);
    const isSecB = i >= 20;
    const isCorrect = correctIndices.includes(i);
    const isWrong = wrongIndices.includes(i);
    const status = isCorrect ? 'Correct' : isWrong ? 'Wrong' : 'Unattempted';
    const marks = isCorrect ? 4 : isWrong ? -1 : 0;
    const optIds = [1, 2, 3, 4].map(n => String(startId * 10 + i * 4 + n));
    const correctOptId = optIds[0];
    const studentOptId = isCorrect ? optIds[0] : (isWrong ? optIds[1] : '--');
    const matchedSol = stemSolutions.length > 0 ? stemSolutions[i % stemSolutions.length] : null;
    return {
      questionId: qId,
      status,
      section: isSecB ? 'B' : 'A',
      marks,
      isDrop: false,
      correctKeys: isSecB ? ['24'] : [correctOptId],
      studentOptionId: isSecB ? undefined : studentOptId,
      chosenAnswer: isSecB ? (isCorrect ? '24' : isWrong ? '18' : '--') : undefined,
      questionText: `${subPrefix} Sample Q.${i + 1} (${isSecB ? 'Numerical Value' : 'Single Choice MCQ'}): ${stems[i % stems.length]}`,
      hasSolution: Boolean(matchedSol),
      solution: matchedSol ? {
        ...matchedSol,
        verifiedKey: isSecB ? '24' : `Opt A (${correctOptId})`
      } : null,
      options: isSecB ? [] : ['A', 'B', 'C', 'D'].map((label, idx) => ({
        label,
        num: String(idx + 1),
        optionId: optIds[idx],
        imgSrc: '',
        text: `${label} — Sample Option Value ${idx + 1} (${subPrefix})`
      }))
    };
  });
}

const SAMPLE_SCORECARD_DATA = {
  success: true,
  isSample: true,
  studentInfo: {
    name: 'Jee Main Topper (SAMPLE)',
    appNo: '270310012345',
    rollNo: 'TS010601999',
    examDate: '24/01/2027',
    examShift: 'Shift1'
  },
  totalMarks: 215,
  correctCount: 56,
  wrongCount: 9,
  unattemptedCount: 10,
  subjects: {
    Mathematics: {
      secAPositive: 60, secANegative: 2, secATotal: 58,
      secBPositive: 16, secBNegative: 0, secBTotal: 16,
      totalMarks: 74, correct: 19, wrong: 2, unattempted: 4,
      questions: buildSampleQuestions('Maths', 69112101, [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,20,21,22,23], [15,16], [
        'If the system of linear equations x + 2y + 3z = 6 has infinitely many solutions, find k.',
        'Evaluate the definite integral from 0 to pi/2 of sin^4(x) / (sin^4(x) + cos^4(x)) dx.',
        'Find the locus of the midpoint of chords of the parabola y^2 = 4ax passing through the focus.'
      ], [
        {
          chapter: 'Matrices & Determinants',
          shortMethod: [
            'Infinite solutions => Δ = 0 and Δ₁ = Δ₂ = Δ₃ = 0.',
            'Directly equate the coefficient determinant Δ = 0 to solve for k in 15 seconds.'
          ],
          fullSteps: [
            'Step 1: Write coefficient matrix A and augmented condition for consistency.',
            'Step 2: Set det(A) = 0 to find candidate values of k.',
            'Step 3: Check Δx = Δy = Δz = 0 to confirm non-trivial infinite solutions.'
          ]
        },
        {
          chapter: 'Definite Integration',
          shortMethod: [
            'King’s Property Shortcut: For ∫₀^(π/2) f(sin x)/(f(sin x)+f(cos x)) dx = (b - a)/2.',
            'Answer directly equals (π/2 - 0) / 2 = π/4.'
          ],
          fullSteps: [
            'Step 1: Let I = ∫₀^(π/2) sin⁴x / (sin⁴x + cos⁴x) dx.',
            'Step 2: Replace x -> (π/2 - x): I = ∫₀^(π/2) cos⁴x / (cos⁴x + sin⁴x) dx.',
            'Step 3: Add both equations: 2I = ∫₀^(π/2) 1 dx = π/2 => I = π/4.'
          ]
        },
        {
          chapter: 'Parabola (Conic Sections)',
          shortMethod: [
            'Focal chord midpoint locus for y² = 4ax passes through vertex (a, 0) using T = S₁.',
            'Replace y₁² - 4ax₁ with focus (a, 0) constraint: y² = 2a(x - a).'
          ],
          fullSteps: [
            'Step 1: Let midpoint be P(h, k). Equation of chord with midpoint (h, k) is T = S₁.',
            'Step 2: ky - 2a(x + h) = k² - 4ah.',
            'Step 3: Since chord passes through focus (a, 0), substitute x = a, y = 0 => y² = 2a(x - a).'
          ]
        }
      ])
    },
    Physics: {
      secAPositive: 64, secANegative: 3, secATotal: 61,
      secBPositive: 16, secBNegative: 1, secBTotal: 15,
      totalMarks: 76, correct: 20, wrong: 4, unattempted: 1,
      questions: buildSampleQuestions('Physics', 69112201, [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,20,21,22,23], [16,17,18,24], [
        'A uniform solid cylinder of mass m and radius R rolls without slipping down an incline of 30 degrees.',
        'Find the equivalent capacitance between points A and B in the infinite ladder network.',
        'In a Young double slit experiment, wavelength 600 nm produces fringe width 2.4 mm.'
      ], [
        {
          chapter: 'Rotational Motion',
          shortMethod: [
            'Rolling acceleration down incline: a = (g sinθ) / (1 + I / mR²).',
            'For solid cylinder I / mR² = 1/2 => a = (2/3) g sin(30°) = g / 3.'
          ],
          fullSteps: [
            'Step 1: Force equation along incline: mg sinθ - f = ma.',
            'Step 2: Torque equation about COM: fR = Iα = (½mR²)(a/R) => f = ma/2.',
            'Step 3: Substitute f: mg(½) = (3/2)ma => a = g/3 ≈ 3.27 m/s².'
          ]
        },
        {
          chapter: 'Electrostatics (Capacitors)',
          shortMethod: [
            'Self-similar ladder: Replace remaining infinite chain after 1st section with C_eq.',
            'Solve quadratic C_eq = C₁ + (C₂ · C_eq) / (C₂ + C_eq).'
          ],
          fullSteps: [
            'Step 1: Let total capacitance across A-B be C_eq.',
            'Step 2: Removing first repeating unit leaves capacitance still equal to C_eq.',
            'Step 3: Simplify series-parallel combo to get positive root C_eq = C(1 + √5)/2 (ratio form).'
          ]
        },
        {
          chapter: 'Wave Optics (YDSE)',
          shortMethod: [
            'Fringe width β = λD / d (directly proportional to λ).',
            'If λ changes in same setup, use β₂ / β₁ = λ₂ / λ₁.'
          ],
          fullSteps: [
            'Step 1: Given λ = 600 nm = 6 × 10⁻⁷ m and β = 2.4 mm.',
            'Step 2: Use angular fringe width θ = β / D = λ / d.',
            'Step 3: Solve directly for target D or shifted fringe width using β₁/λ₁ = β₂/λ₂.'
          ]
        }
      ])
    },
    Chemistry: {
      secAPositive: 56, secANegative: 3, secATotal: 53,
      secBPositive: 12, secBNegative: 0, secBTotal: 12,
      totalMarks: 65, correct: 17, wrong: 3, unattempted: 5,
      questions: buildSampleQuestions('Chemistry', 69112301, [0,1,2,3,4,5,6,7,8,9,10,11,12,13,20,21,22], [14,15,16], [
        'Arrange the following complexes in increasing order of crystal field splitting energy (Delta_o).',
        'For a first order reaction, 75% completion takes 32 minutes. Find time for 50% completion.',
        'Identify the major organic product obtained on treating benzaldehyde with conc. NaOH.'
      ], [
        {
          chapter: 'Coordination Compounds (CFT)',
          shortMethod: [
            'Use Spectrochemical Series Trick: Halides < O-donors < N-donors < CN⁻ / CO.',
            'Higher ligand field strength & higher metal oxidation state => larger Δ₀.'
          ],
          fullSteps: [
            'Step 1: Identify ligand donor atoms (I⁻ < Br⁻ < Cl⁻ < F⁻ < H₂O < NH₃ < en < CN⁻ < CO).',
            'Step 2: Check central metal oxidation state (+3 gives higher Δ₀ than +2).',
            'Step 3: Arrange strictly in increasing order of Δ₀.'
          ]
        },
        {
          chapter: 'Chemical Kinetics',
          shortMethod: [
            'First-order Golden Rule: t₇₅% = 2 × t₅₀%.',
            'Therefore t₅₀% = 32 / 2 = 16 minutes immediately!'
          ],
          fullSteps: [
            'Step 1: 75% completion equals two half-lives (100% -> 50% -> 25% remaining).',
            'Step 2: Since t₇₅% = 2 × t₅₀% = 32 min,',
            'Step 3: Half-life t₅₀% = 32 / 2 = 16 minutes.'
          ]
        },
        {
          chapter: 'Aldehydes & Ketones (Cannizzaro)',
          shortMethod: [
            'No α-H on Benzaldehyde + conc. NaOH => Cannizzaro Disproportionation!',
            'Products: Sodium benzoate (oxidized) + Benzyl alcohol (reduced).'
          ],
          fullSteps: [
            'Step 1: C₆H₅CHO has zero α-hydrogens, so Aldol does not occur.',
            'Step 2: Hydride transfer happens from one C₆H₅CHO molecule to another in conc. NaOH.',
            'Step 3: Yields C₆H₅CH₂OH (Benzyl alcohol) + C₆H₅COONa (Sodium benzoate).'
          ]
        }
      ])
    }
  }
};

const QuickGuideSection = () => {
  return (
    <div style={{ width: '100%', padding: '0 4% 25px 4%', boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: '1200px' }}>
      <style>{`
        .guide-divider {
          display: flex;
          align-items: center;
          margin: 6px 0 24px;
        }
        .guide-divider-line {
          flex: 1;
          height: 1px;
          background: #e2e8f0;
        }
        .guide-divider-badge {
          padding: 6px 18px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 9999px;
          font-weight: 800;
          font-size: 11.5px;
          color: #334155;
          text-transform: uppercase;
          letter-spacing: 0.6px;
          box-shadow: 0 2px 6px rgba(0,0,0,0.03);
          margin: 0 14px;
        }
        .guide-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
        }
        .guide-card {
          background: linear-gradient(135deg, #dce6fc 0%, #eff5ff 55%, #e3f1f4 100%);
          border: 1.5px solid #8aa9eb;
          border-radius: 18px;
          padding: 22px 20px;
          box-shadow: 0 8px 22px -4px rgba(37, 99, 235, 0.10);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
          display: flex;
          flex-direction: column;
        }
        .guide-card:hover {
          border-color: #3b82f6;
          box-shadow: 0 12px 26px -4px rgba(59, 130, 246, 0.15);
        }
        .guide-card-head {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
        }
        .guide-card-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 9px;
        }
        .guide-ico-wrap {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 22px;
          flex-shrink: 0;
        }
        .guide-card-title {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.25;
        }
        .guide-card-sub {
          font-size: 11.5px;
          color: #64748b;
          font-weight: 500;
          margin-top: 2px;
        }
        .guide-step-row {
          display: flex;
          align-items: center;
          gap: 10px;
          background: rgba(255, 255, 255, 0.9);
          padding: 9px 11px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.96);
          min-height: 42px;
          box-sizing: border-box;
        }
        .guide-step-badge {
          background: #2563eb;
          color: #ffffff;
          width: 21px;
          height: 21px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 800;
          flex-shrink: 0;
        }
        .guide-step-text {
          font-size: 12px;
          color: #1e293b;
          line-height: 1.4;
        }
        .guide-feat-pill {
          padding: 9px 11px;
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.96);
          border-radius: 10px;
          font-size: 12px;
          color: #1e293b;
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 42px;
          box-sizing: border-box;
        }
        @media (max-width: 900px) {
          .guide-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }
        }
      `}</style>

      <div className="guide-divider">
        <div className="guide-divider-line"></div>
        <div className="guide-divider-badge">💡 Quick Guide & Exam Pattern</div>
        <div className="guide-divider-line"></div>
      </div>

      <div className="guide-grid">
        {/* Card 1: How to Calculate */}
        <div className="guide-card">
          <div className="guide-card-head">
            <div className="guide-ico-wrap" style={{ background: '#ffffff', border: '1px solid #bfdbfe', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.08)' }}>📋</div>
            <div>
              <div className="guide-card-title">How to Calculate?</div>
              <div className="guide-card-sub">Simple 4-step evaluation</div>
            </div>
          </div>
          <div className="guide-card-body">
            <div className="guide-step-row">
              <div className="guide-step-badge">1</div>
              <div className="guide-step-text"><b>Copy URL:</b> Copy your NTA response sheet link.</div>
            </div>
            <div className="guide-step-row">
              <div className="guide-step-badge">2</div>
              <div className="guide-step-text"><b>Paste in Box:</b> Paste link into input field above.</div>
            </div>
            <div className="guide-step-row">
              <div className="guide-step-badge">3</div>
              <div className="guide-step-text"><b>Calculate Score:</b> Click button for instant marks.</div>
            </div>
            <div className="guide-step-row">
              <div className="guide-step-badge">4</div>
              <div className="guide-step-text"><b>Review &amp; Save:</b> Check 75 Qs &amp; download JPG.</div>
            </div>
          </div>
        </div>

        {/* Card 2: Marking & Exam Pattern */}
        <div className="guide-card">
          <div className="guide-card-head">
            <div className="guide-ico-wrap" style={{ background: '#ffffff', border: '1px solid #bfdbfe', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.08)' }}>⚖️</div>
            <div>
              <div className="guide-card-title">Marking &amp; Exam Pattern</div>
              <div className="guide-card-sub">Official NTA JEE Pattern</div>
            </div>
          </div>
          <div className="guide-card-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', minHeight: '42px' }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.92)', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#166534', fontWeight: 700, fontSize: '11.5px' }}>✓ Correct</span>
                <span style={{ background: '#22c55e', color: 'white', borderRadius: '4px', padding: '2px 7px', fontSize: '11px', fontWeight: 800 }}>+4</span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.92)', border: '1px solid #fecaca', borderRadius: '10px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#991b1b', fontWeight: 700, fontSize: '11.5px' }}>✗ Wrong</span>
                <span style={{ background: '#ef4444', color: 'white', borderRadius: '4px', padding: '2px 7px', fontSize: '11px', fontWeight: 800 }}>-1</span>
              </div>
            </div>
            <div className="guide-feat-pill">
              <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#eff6ff', color: '#2563eb', fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>📚</div>
              <div style={{ fontSize: '12px', color: '#1e293b', lineHeight: 1.4 }}><b>Subjects:</b> Physics, Chemistry, Mathematics</div>
            </div>
            <div className="guide-feat-pill">
              <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#f0fdf4', color: '#16a34a', fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>📝</div>
              <div style={{ fontSize: '12px', color: '#1e293b', lineHeight: 1.4 }}><b>75 Questions:</b> 20 MCQs + 5 NV per Subject</div>
            </div>
            <div className="guide-feat-pill">
              <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#faf5ff', color: '#7c3aed', fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>⏱️</div>
              <div style={{ fontSize: '12px', color: '#1e293b', lineHeight: 1.4 }}><b>Exam Specs:</b> 300 Max Marks • 3 Hours Duration</div>
            </div>
          </div>
        </div>

        {/* Card 3: Key Features */}
        <div className="guide-card">
          <div className="guide-card-head">
            <div className="guide-ico-wrap" style={{ background: '#ffffff', border: '1px solid #bfdbfe', boxShadow: '0 2px 6px rgba(37, 99, 235, 0.08)' }}>🚀</div>
            <div>
              <div className="guide-card-title">Key Features</div>
              <div className="guide-card-sub">Fast, Safe &amp; Accurate</div>
            </div>
          </div>
          <div className="guide-card-body">
            {[
              { title: 'No Login Required:', desc: '100% free instant evaluation.' },
              { title: 'Section A & B Matrix:', desc: 'Deep subject-wise analysis.' },
              { title: '75 Qs & Solutions:', desc: 'Short tricks & clear steps.' },
              { title: 'Cutoffs & JPG:', desc: '2019–2026 NTA data & 1-click JPG.' },
            ].map((feat) => (
              <div key={feat.title} className="guide-feat-pill">
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 900, flexShrink: 0 }}>✓</span>
                <span style={{ lineHeight: 1.4 }}><b>{feat.title}</b> {feat.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

const FaqAccordion = () => {
  const [openIdx, setOpenIdx] = useState(-1);

  const faqs = [
    {
      q: "Is JEE Main score calculator accurate?",
      a: "Yes, it is 100% accurate! The evaluation is calculated strictly based on the official answer keys and marking scheme released by NTA."
    },
    {
      q: "Is there negative marking in JEE Main?",
      a: "Yes. For each correct response, +4 marks are awarded. For each incorrect response in both Section A (MCQs) and Section B (Numerical Value Questions), -1 mark is deducted. Unattempted questions receive 0 marks."
    },
    {
      q: "Do I need login details to calculate score?",
      a: "No login is required! You only need your official candidate response sheet URL (digialm.com) to instantly view your complete score and question breakdown."
    },
    {
      q: "Why You Should Use This Tool?",
      a: "Our tool provides instant, comprehensive subject-wise breakdown, Section A and Section B performance analysis, downloadable high-res scorecards, and live comparison with peer students across all shifts."
    },
    {
      q: "Can I view question-wise analysis and check each question's answer?",
      a: "Yes! Inside the full-page result view, switch to the Question-Wise Analysis tab to filter all 75 questions by Subject (Mathematics, Physics, Chemistry) or Status (Correct, Wrong, Unattempted), compare Your Answer vs the Official NTA Answer, toggle Light/Dark mode, and click any question image to zoom in clearly."
    },
    {
      q: "Can I test the calculator before the official NTA answer key is live?",
      a: "Yes! Click the \"Try Sample Response Sheet\" button anytime to preview a full sample Scorecard, high-res JPG download layout, and interactive 75-question breakdown even before NTA releases the official keys."
    },
    {
      q: "What is included in the JoSAA 2026-27 Institutes & Seat Matrix Directory?",
      a: "It covers all 138 JoSAA participating institutes (24 IITs + IISc, 32 NITs + IIEST, 26 IIITs, and 56 GFTIs) with 67,323 sanctioned seats across 286 programs. You can check official campus addresses, PIN codes, websites, quotas (All India / HS / OS), and category-wise splits (OPEN, GEN-EWS, OBC-NCL, SC, ST) using Institute, State, Branch, and Gender filters. (Note: State-level 10th-merit institutes like RGUKT IIITs are outside JoSAA counseling.)"
    },
    {
      q: "What is the difference between Gender-Neutral and Female-Only seats in JoSAA?",
      a: "Gender-Neutral (56,617 seats) is open to both Male and Female candidates (there is no separate Male-only quota in JoSAA). Female-Only (10,706 seats) includes dedicated and supernumerary seats reserved exclusively for Female candidates without reducing Gender-Neutral intake."
    },
    {
      q: "Do Question-Wise results show Short Tricks and Step-by-Step Solutions?",
      a: "Yes! Inside the Question Paper tab, click any question row to open the popup modal and view both a 30-Sec Short Method / Formula and a Clear Step-by-Step Solution verified against the official NTA key, with side-by-side or single-tab viewing."
    },
    {
      q: "What is in the AP & TG EAPCET Colleges Directory & Seat Pathways Guide?",
      a: "You can browse AP EAPCET (APSCHE) and TG EAPCET (TGCHE) engineering colleges with EAPCET codes, official college websites, district/branch filters, 70% Cat-A Convener vs 30% Cat-B Management (JEE Main / EAPCET / IPE %) splits, Boys/Girls reservation cutoffs, and all 6 admission pathways (Convener, Cat-B/NRI, Spot, Sliding, ECET, and Minority/Univ tracks)."
    },
    {
      q: "Are the Official JEE Main Qualifying Cutoffs (2019–2026) shown in the result?",
      a: "Yes! Every scorecard report displays the verified official NTA category-wise qualifying cutoff percentiles from 2019 to 2026 (CRL, GEN-EWS, OBC-NCL, SC, ST, and PwD/PwBD) — including 2026 CRL (93.4123549), GEN-EWS (82.4164528), OBC-NCL (80.9232583), SC (63.9172792), ST (52.0174712), and PwBD (0.0023186) — right below your marks summary."
    },
    {
      q: "What is the difference between Qualifying Cutoff and JoSAA Cutoff?",
      a: "The NTA Qualifying Cutoff percentile only determines eligibility to register for JEE (Advanced). Actual seat allotment into IITs, NITs, IIITs, and GFTIs via JoSAA depends on your CRL / Category Rank, Home State vs Other State quota, Gender pool, and program-wise closing ranks."
    }
  ];

  const faqMeta = [
    { icon: '🎯', accent: '#2563eb' },
    { icon: '⚖️', accent: '#d97706' },
    { icon: '🔒', accent: '#16a34a' },
    { icon: '🌟', accent: '#ea580c' },
    { icon: '🔍', accent: '#0284c7' },
    { icon: '👁️', accent: '#7c3aed' },
    { icon: '🏛️', accent: '#4338ca' },
    { icon: '🎓', accent: '#db2777' },
    { icon: '💡', accent: '#0ea5e9' },
    { icon: '🗺️', accent: '#059669' },
    { icon: '📈', accent: '#6366f1' },
    { icon: '🏆', accent: '#f43f5e' }
  ];

  const halfCount = Math.ceil(faqs.length / 2);

  return (
    <section style={{ width: '100%', padding: '14px 4% 48px 4%', display: 'flex', justifyContent: 'center', boxSizing: 'border-box' }}>
      <div style={{ width: '100%', maxWidth: '1200px', boxSizing: 'border-box' }}>
      <style>{`
        .faq-cols-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          align-items: start;
        }
        .faq-col-stack {
          display: flex;
          flex-direction: column;
        }
        @media (max-width: 860px) {
          .faq-cols-grid {
            grid-template-columns: 1fr;
            gap: 0;
          }
        }
        .faq-item {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          margin-bottom: 10px;
          overflow: hidden;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.04);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .faq-item:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(59, 130, 246, 0.08);
          border-color: #cbd5e1;
        }
        .faq-item.active {
          border-color: #3b82f6;
          box-shadow: 0 10px 25px rgba(59, 130, 246, 0.12);
        }
        .faq-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 18px;
          cursor: pointer;
          user-select: none;
          gap: 12px;
          box-sizing: border-box;
        }
        @media (min-width: 861px) {
          .faq-header {
            min-height: 76px;
          }
        }
        .faq-title {
          font-size: 14.5px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .faq-icon-btn {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          flex-shrink: 0;
          transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.25s ease, color 0.25s ease;
        }
        .faq-icon-btn.open {
          transform: rotate(180deg);
        }
        .faq-collapse-body {
          display: grid;
          grid-template-rows: 0fr;
          transition: grid-template-rows 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .faq-collapse-body.open {
          grid-template-rows: 1fr;
        }
        .faq-collapse-inner {
          overflow: hidden;
          min-height: 0;
        }
        .faq-answer {
          padding: 12px 18px 16px 44px;
          font-size: 13.5px;
          line-height: 1.6;
          color: #475569;
          border-top: 1px solid #f1f5f9;
          transition: opacity 0.35s ease, transform 0.35s ease;
          opacity: 0;
          transform: translateY(-6px);
        }
        .faq-collapse-body.open .faq-answer {
          opacity: 1;
          transform: translateY(0);
        }
        @media (max-width: 640px) {
          .faq-title { font-size: 13.5px; }
          .faq-answer { font-size: 12.5px; padding: 10px 16px 14px 16px; }
          .faq-header { padding: 13px 15px; }
        }
      `}</style>
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '25px', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.4px', margin: 0 }}>
          Frequently Asked Questions (FAQs)
        </h2>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
          Quick answers about JEE Main scores, Qualifying Cutoffs, Question Solutions, JoSAA &amp; AP/TG EAPCET Colleges
        </p>
      </div>
      <div className="faq-cols-grid">
        {[faqs.slice(0, halfCount), faqs.slice(halfCount)].map((colItems, colIdx) => (
          <div key={colIdx} className="faq-col-stack">
            {colItems.map((faq, localIdx) => {
              const idx = colIdx === 0 ? localIdx : localIdx + halfCount;
              const isOpen = openIdx === idx;
              const meta = faqMeta[idx] || { icon: '❓', accent: '#2563eb' };
              return (
                <div
                  key={idx}
                  className={`faq-item ${isOpen ? 'active' : ''}`}
                  style={{ borderLeft: `4px solid ${meta.accent}` }}
                >
                  <div
                    className="faq-header"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  >
                    <div className="faq-title" style={{ color: isOpen ? '#1d4ed8' : '#1e293b' }}>
                      <span style={{ fontSize: '16px', flexShrink: 0 }}>{meta.icon}</span>
                      <span>{faq.q}</span>
                    </div>
                    <div
                      className={`faq-icon-btn ${isOpen ? 'open' : ''}`}
                      style={{
                        backgroundColor: isOpen ? '#2563eb' : '#f1f5f9',
                        color: isOpen ? '#ffffff' : '#64748b'
                      }}
                    >
                      ▼
                    </div>
                  </div>
                  <div className={`faq-collapse-body ${isOpen ? 'open' : ''}`}>
                    <div className="faq-collapse-inner">
                      <div className="faq-answer">
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      </div>
    </section>
  );
};

const renderExamIcon = (exam, isActive) => {
  const iconColor = isActive ? '#ffffff' : '#64748b';
  switch (exam) {
    case 'JEE Main':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1"/>
          <path d="M4.5 12a7.5 7.5 0 0 1 15 0c0-1.5-3.5-3.5-7.5-1.5s-7.5 1.5-7.5 1.5z" fill="#f97316"/>
          <path d="M4.5 12a7.5 7.5 0 0 0 15 0c0 1.5-3.5 3.5-7.5 1.5s-7.5-1.5-7.5-1.5z" fill="#16a34a"/>
          <circle cx="12" cy="12" r="3.2" fill="#ffffff"/>
          <path d="M10.5 12l1.2 1.2 2.3-2.3" stroke="#0f172a" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    case 'JEE Advanced':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>
      );
    case 'BITSAT':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" fill="#6b21a8" stroke="#f59e0b" strokeWidth="1.2"/>
          <circle cx="12" cy="12" r="7" fill="#ffffff"/>
          <path d="M12 7v5m-2-3l2-2 2 2m-2.5 5h3m-1.5 0v2.5" stroke="#b91c1c" strokeWidth="1.4" strokeLinecap="round"/>
        </svg>
      );
    case 'TG EAPCET':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" fill="#15803d" stroke="#facc15" strokeWidth="1.2"/>
          <circle cx="12" cy="7.5" fill="#ffffff"/>
          <path d="M8 14.5V11a4 4 0 0 1 8 0v3.5M10 14.5v-3a2 2 0 0 1 4 0v3" stroke="#15803d" strokeWidth="1.2" strokeLinecap="round"/>
          <circle cx="12" cy="9" r="1" fill="#dc2626"/>
        </svg>
      );
    case 'AP EAPCET':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" fill="#047857" stroke="#fbbf24" strokeWidth="1.2"/>
          <circle cx="12" cy="7.5" fill="#f0fdf4"/>
          <circle cx="12" cy="12" r="4.5" fill="#ffffff" stroke="#047857" strokeWidth="1"/>
          <path d="M12 8v2m-2-1h4m-3 3h2v3h-2z" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round"/>
        </svg>
      );
    case 'IPE-2027':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
          <path d="M15 2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7l-5-5z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4"/>
          <path d="M14 2v4a1 1 0 0 0 1 1h4" stroke="#d97706" strokeWidth="1.4"/>
          <line x1="8" y1="11" x2="16" y2="11" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round"/>
          <line x1="8" y1="15" x2="13" y2="15" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round"/>
          <circle cx="15.5" cy="17.5" r="2.5" fill="#dc2626"/>
        </svg>
      );
    case 'Photo & Sign':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    default:
      return <span style={{ fontSize: '16px', flexShrink: 0 }}>📄</span>;
  }
};

// 📅 Last Updated Date: Automatically stamped at build time (when website code is deployed)
const autoBuildDate = import.meta.env.VITE_BUILD_DATE || "14-Dec-2026";

function App() {
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [showMobileNumber, setShowMobileNumber] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [captchaText, setCaptchaText] = useState('');
  const [userCaptchaInput, setUserCaptchaInput] = useState('');

  const [responseUrl, setResponseUrl] = useState('');
  const [scoreData, setScoreData] = useState(null);
  const [reportTab, setReportTab] = useState('scorecard');
  const [qViewerSubject, setQViewerSubject] = useState('All');
  const [qViewerStatus, setQViewerStatus] = useState('All');
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(null);
  const [viewerTheme, setViewerTheme] = useState('dark');
  const [evaluatorLoading, setEvaluatorLoading] = useState(false);

  const openFullPageReport = (data) => {
    setReportTab('scorecard');
    setQViewerSubject('All');
    setQViewerStatus('All');
    setSelectedQuestionIdx(null);
    setScoreData(data);
    window.scrollTo(0, 0);
    if (!window.history.state?.jeeReportOpen) {
      window.history.pushState({ jeeReportOpen: true }, '');
    }
  };

  const closeFullPageReport = () => {
    setSelectedQuestionIdx(null);
    setScoreData(null);
    window.scrollTo(0, 0);
    if (window.history.state?.jeeReportOpen) {
      window.history.back();
    }
  };

  const [showJosaaDirectory, setShowJosaaDirectory] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#josaa-institutes'
  );
  const [showEapcetDirectory, setShowEapcetDirectory] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#eamcet-colleges'
  );
  const [eapcetPreset, setEapcetPreset] = useState(null);
  const isAnyDirectoryOpen = showJosaaDirectory || showEapcetDirectory;

  const openHashDirectory = (hashName, setActive, stateKey) => {
    setActive(true);
    window.scrollTo(0, 0);
    if (window.location.hash !== hashName) {
      window.history.pushState({ [stateKey]: true }, '', hashName);
    }
  };

  const closeHashDirectory = (hashName, setActive, stateKey) => {
    setActive(false);
    window.scrollTo(0, 0);
    if (window.location.hash === hashName) {
      if (window.history.state?.[stateKey]) {
        window.history.back();
      } else {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  };

  const openJosaaDirectory = () => openHashDirectory('#josaa-institutes', setShowJosaaDirectory, 'josaaDirectoryOpen');
  const closeJosaaDirectory = () => closeHashDirectory('#josaa-institutes', setShowJosaaDirectory, 'josaaDirectoryOpen');
  const openEapcetDirectory = (preset = null) => {
    setEapcetPreset(preset);
    openHashDirectory('#eamcet-colleges', setShowEapcetDirectory, 'eapcetDirectoryOpen');
  };
  const closeEapcetDirectory = () => closeHashDirectory('#eamcet-colleges', setShowEapcetDirectory, 'eapcetDirectoryOpen');

  useEffect(() => {
    const syncDirectoryHash = () => {
      setShowJosaaDirectory(window.location.hash === '#josaa-institutes');
      setShowEapcetDirectory(window.location.hash === '#eamcet-colleges');
    };
    const handlePopState = () => {
      if (scoreData) {
        setSelectedQuestionIdx(null);
        setScoreData(null);
        window.scrollTo(0, 0);
      }
      syncDirectoryHash();
    };
    const handleHashChange = () => {
      syncDirectoryHash();
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [scoreData]);
  const [evaluatorError, setEvaluatorError] = useState('');
  const [isKeyAvailable, setIsKeyAvailable] = useState(false);

  const [showUrlError, setShowUrlError] = useState(false);
  const [showServerBusyModal, setShowServerBusyModal] = useState(false);
  const localEvalCache = useRef(new Map());
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showHowToGetUrlModal, setShowHowToGetUrlModal] = useState(false);
  const responseInputRef = useRef(null);
  
  const [showNotAvailableModal, setShowNotAvailableModal] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const BASELINE_COUNT = 391;
  const [visitorCount, setVisitorCount] = useState(() => {
    const saved = localStorage.getItem('portal_visitor_count');
    const parsed = saved ? parseInt(saved, 10) : 0;
    return (parsed >= BASELINE_COUNT && parsed < 1000000) ? parsed : BASELINE_COUNT;
  });

  // 🔑 Check NTA Answer Key Availability Status Dynamically (Supabase first, backend fallback)
  useEffect(() => {
    let isMounted = true;

    const checkKeyStatus = async () => {
      try {
        const { data, error } = await supabase
          .from('portal_settings')
          .select('is_enabled')
          .eq('setting_key', 'is_key_available')
          .maybeSingle();

        if (!error && data && typeof data.is_enabled === 'boolean' && isMounted) {
          setIsKeyAvailable(data.is_enabled);
          return;
        }
      } catch (err) {
        console.log('[Key Status] Supabase check fallback:', err);
      }

      try {
        const res = await fetch('https://student-portal-backend-vo2b.onrender.com/api/check-key-status');
        const data = await res.json();
        if (data && typeof data.available === 'boolean' && isMounted) {
          setIsKeyAvailable(data.available);
        }
      } catch (err) {
        console.log('[Key Status] Backend unreachable or key not uploaded yet:', err);
      }
    };

    checkKeyStatus();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const syncVisitor = async () => {
      let deviceId = localStorage.getItem('portal_device_uid');
      if (!deviceId) {
        deviceId = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem('portal_device_uid', deviceId);
      }
      const alreadyCounted = localStorage.getItem('portal_device_counted') === '1';

      // 1. Try Render backend with 3.5s timeout (Backend increments only once per unique device)
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
          `https://student-portal-backend-vo2b.onrender.com/api/visitor-count?deviceId=${encodeURIComponent(deviceId)}&counted=${alreadyCounted ? '1' : '0'}`,
          { signal: controller.signal }
        );
        clearTimeout(tid);

        if (res.ok) {
          const data = await res.json();
          if (data && data.count && isMounted) {
            localStorage.setItem('portal_device_counted', '1');
            setVisitorCount(prev => {
              const next = Math.max(prev || 0, data.count, BASELINE_COUNT);
              localStorage.setItem('portal_visitor_count', next.toString());
              return next;
            });
            return;
          }
        }
      } catch (e) {
        // Backend sleeping/restarting, fetch directly from Cloud KV
      }

      // 2. Direct Cloud KV Fallback (Increments only if this device was never counted)
      try {
        const kvRes = await fetch('https://keyvalue.immanuel.co/api/KeyVal/GetValue/cehdzg7o/visitor_count');
        const kvText = await kvRes.text();
        const rawVal = kvText ? kvText.replace(/["']/g, '') : '';
        const cloudCount = parseInt(rawVal, 10);
        const baseVal = !isNaN(cloudCount) ? Math.max(cloudCount, BASELINE_COUNT) : BASELINE_COUNT;
        if (isMounted) {
          const next = alreadyCounted ? baseVal : (baseVal + 1);
          localStorage.setItem('portal_device_counted', '1');
          setVisitorCount(prev => {
            const finalVal = Math.max(prev || 0, next, BASELINE_COUNT);
            localStorage.setItem('portal_visitor_count', finalVal.toString());
            return finalVal;
          });
          if (!alreadyCounted || (!isNaN(cloudCount) && cloudCount < BASELINE_COUNT)) {
            fetch(`https://keyvalue.immanuel.co/api/KeyVal/UpdateValue/cehdzg7o/visitor_count/${next}`, { method: 'POST' }).catch(() => {});
          }
          return;
        }
      } catch (e) {}

      // 3. Offline fallback (Increment only once per device)
      if (isMounted) {
        localStorage.setItem('portal_device_counted', '1');
        setVisitorCount(prev => {
          const base = Math.max(prev || 0, BASELINE_COUNT);
          const next = alreadyCounted ? base : base + 1;
          localStorage.setItem('portal_visitor_count', next.toString());
          return next;
        });
      }
    };

    syncVisitor();
    return () => { isMounted = false; };
  }, []);

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('examUser');
    try {
      return savedUser ? JSON.parse(savedUser) : null;
    } catch (e) {
      return null;
    }
  });

  // Photo & Signature State & Availability Check
  const [photoSrc, setPhotoSrc] = useState('');
  const [signSrc, setSignSrc] = useState('');
  const [photoAvailable, setPhotoAvailable] = useState(true);
  const [signAvailable, setSignAvailable] = useState(true);
  const [avatarImgError, setAvatarImgError] = useState(false);
  const [isMobileScorecard, setIsMobileScorecard] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobileScorecard(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getStudentInitials = (name) => {
    if (!name) return 'ST';
    const clean = name.trim().replace(/[^a-zA-Z\s]/g, '');
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase() || 'ST';
  };

  useEffect(() => {
    if (user?.admissionNumber) {
      setPhotoAvailable(true);
      setSignAvailable(true);
      setAvatarImgError(false);
      const backendBase = 'https://student-portal-backend-vo2b.onrender.com';
      const pUrl = user?.photoUrl || user?.photo || (backendBase + '/photos/' + user.admissionNumber + '_Photo.jpg');
      const sUrl = user?.signatureUrl || user?.signUrl || user?.sign || (backendBase + '/Signatures/' + user.admissionNumber + '_Sign.jpg');
      setPhotoSrc(pUrl.startsWith('http') ? pUrl : (backendBase + pUrl));
      setSignSrc(sUrl.startsWith('http') ? sUrl : (backendBase + sUrl));
    } else {
      setPhotoSrc('');
      setSignSrc('');
      setPhotoAvailable(false);
      setSignAvailable(false);
      setAvatarImgError(false);
    }
  }, [user]);

  useEffect(() => {
    if (!document.getElementById('html-to-image-script')) {
      const script = document.createElement('script');
      script.id = 'html-to-image-script';
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js';
      script.crossOrigin = 'anonymous';
      document.body.appendChild(script);
    }
    if (!document.getElementById('html2canvas-script')) {
      const script2 = document.createElement('script');
      script2.id = 'html2canvas-script';
      script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
      script2.crossOrigin = 'anonymous';
      document.body.appendChild(script2);
    }
  }, []);

  const handleDownloadJPG = async () => {
    const element = document.getElementById('scorecard-download-canvas') || document.getElementById('scorecard-modal-content');
    if (!element) return;

    setDownloading(true);

    try {
      if (!window.htmlToImage) {
        await new Promise((resolve) => {
          let count = 0;
          const check = setInterval(() => {
            count++;
            if (window.htmlToImage) {
              clearInterval(check);
              resolve();
            } else if (count > 40) {
              clearInterval(check);
              resolve();
            }
          }, 100);
        });
      }

      if (document.fonts) {
        await document.fonts.ready;
      }

      const fullWidth = 980;
      const fullHeight = element.scrollHeight;

      let imgData;
      if (window.htmlToImage) {
        imgData = await window.htmlToImage.toJpeg(element, {
          quality: 0.98,
          pixelRatio: 2,
          width: fullWidth,
          height: fullHeight,
          canvasWidth: fullWidth,
          canvasHeight: fullHeight,
          backgroundColor: '#071022',
          filter: (node) => node.id !== 'modal-action-buttons',
        });
      } else if (window.html2canvas) {
        const actionBtns = document.getElementById('modal-action-buttons');
        if (actionBtns) actionBtns.style.visibility = 'hidden';

        const canvas = await window.html2canvas(element, {
          scale: 2,
          width: fullWidth,
          height: fullHeight,
          windowWidth: fullWidth,
          windowHeight: fullHeight,
          backgroundColor: '#071022',
          useCORS: true,
          allowTaint: true,
          logging: false,
          scrollY: 0,
          scrollX: 0
        });

        if (actionBtns) actionBtns.style.visibility = 'visible';
        imgData = canvas.toDataURL('image/jpeg', 0.95);
      } else {
        throw new Error("Image generation library not available");
      }

      const link = document.createElement('a');
      const studentName = (scoreData?.studentInfo?.name || 'Student')
        .trim()
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, ' ')
        .trim() || 'Student';
      link.download = `JEE_Score_${studentName}.jpg`;
      link.href = imgData;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("JPG Download Error:", err);
      alert("Download failed. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const handleUrlChange = (e) => {
    const inputUrl = e.target.value;
    setResponseUrl(inputUrl);
    if (inputUrl.trim().length > 15 && (!inputUrl.startsWith("https://cdn3.digialm.com") || !inputUrl.includes("touchstone/AssessmentQPHTMLMode1") || !inputUrl.endsWith(".html"))) {
      setShowUrlError(true);
      setResponseUrl('');
    }
  };

  const handlePasteLink = async () => {
    if (!isKeyAvailable) {
      setEvaluatorError('NTA Answer Key is not live yet. Click "Try Sample Response Sheet" to preview!');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      const trimmed = (text || '').trim();
      if (!trimmed) {
        responseInputRef.current?.focus();
        return;
      }
      setEvaluatorError('');
      handleUrlChange({ target: { value: trimmed } });
    } catch {
      responseInputRef.current?.focus();
      setEvaluatorError('Clipboard access blocked — please press Ctrl+V inside the box.');
    }
  };

  const handleOpenSampleReport = () => {
    setEvaluatorError('');
    openFullPageReport(SAMPLE_SCORECARD_DATA);
  };

  const handleEvaluate = async () => {
    if (!isKeyAvailable) {
      setEvaluatorError("Official NTA Answer Key is not available yet. Please check back soon!");
      return;
    }
    setEvaluatorError('');
    if (!responseUrl.trim()) {
      setEvaluatorError("Please paste the official Response Sheet URL to proceed!");
      return;
    }
    if (!responseUrl.startsWith("https://cdn3.digialm.com") || !responseUrl.includes("touchstone/AssessmentQPHTMLMode1") || !responseUrl.endsWith(".html")) {
      setShowUrlError(true);
      setResponseUrl('');
      return;
    }

    const cleanInputUrl = responseUrl.trim();

    // 0-second instant local cache check (Same device / session)
    if (localEvalCache.current.has(cleanInputUrl)) {
      openFullPageReport(localEvalCache.current.get(cleanInputUrl));
      return;
    }

    setEvaluatorLoading(true); 
    setScoreData(null);

    const abortController = new AbortController();
    const timeoutTimer = setTimeout(() => abortController.abort(), 90000);

    try {
      const response = await fetch(`https://student-portal-backend-vo2b.onrender.com/api/evaluate-sheet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanInputUrl }),
        signal: abortController.signal
      });
      clearTimeout(timeoutTimer);

      if (!response.ok) {
        setShowServerBusyModal(true);
        return;
      }

      const data = await response.json(); 
      
      if (data.success) {
        // Cache locally for 0s instant output on repeated checks
        localEvalCache.current.set(cleanInputUrl, data);

        // Show scorecard immediately without waiting for Supabase analytics upsert
        openFullPageReport(data);

        const getCounts = (sub) => {
          const pos = (sub?.secAPositive || 0) + (sub?.secBPositive || 0);
          const neg = Math.abs(sub?.secANegative || 0) + Math.abs(sub?.secBNegative || 0);
          const c = sub?.correct ?? (pos / 4);
          const w = sub?.wrong ?? neg;
          const u = Math.max(0, 25 - (c + w));
          return { c, w, u };
        };
        
        const m = getCounts(data.subjects?.Mathematics);
        const p = getCounts(data.subjects?.Physics);
        const ch = getCounts(data.subjects?.Chemistry);

        supabase
          .from('jee_results')
          .upsert({
            url: cleanInputUrl,
            candidate_name: data.studentInfo?.name || 'Unknown',
            app_no: data.studentInfo?.appNo || 'Unknown',
            exam_date: data.studentInfo?.examDate || 'Unknown',
            shift: data.studentInfo?.examShift || 'Unknown',
            math_marks: data.subjects?.Mathematics?.totalMarks || 0,
            phy_marks: data.subjects?.Physics?.totalMarks || 0,
            chem_marks: data.subjects?.Chemistry?.totalMarks || 0,
            total_marks: data.totalMarks || 0,
            math_c: m.c, math_w: m.w, math_u: m.u,
            phy_c: p.c, phy_w: p.w, phy_u: p.u,
            chem_c: ch.c, chem_w: ch.w, chem_u: ch.u
          }, { onConflict: 'url' })
          .then(({ error: sbError }) => {
            if (sbError) console.error("Supabase Save Error:", sbError);
          })
          .catch((err) => console.error("Supabase Try-Catch Error:", err));
      } else {
        setShowServerBusyModal(true);
      }
    } catch (err) {
      clearTimeout(timeoutTimer);
      console.error("Server Error:", err);
      setShowServerBusyModal(true);
    } finally {
      setEvaluatorLoading(false);
    }
  };



  const [activeExam, setActiveExam] = useState('JEE Main');
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showYearModal, setShowYearModal] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState('');
  const [selectedDocLabel, setSelectedDocLabel] = useState('');

  const timerRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    timerRef.current = setTimeout(() => {
      handleLogout(); 
      setShowTimeoutModal(true); 
    }, 420000); 

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user]);

  const generateCaptcha = () => {
    const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaText(result);
    setUserCaptchaInput(''); 
  };

  const [tickerTextList, setTickerTextList] = useState([
    "📝 Application Form for JEE(Main)-2027 [Session-I] (B.E. / B.Tech) is Available Now!",
    "🖼️ Candidate Photo & Signature are Available Now!"  
  ]);

  const examThemes = {
    'JEE Main': 'linear-gradient(135deg, #0d47a1, #1976d2)',        
    'JEE Advanced': 'linear-gradient(135deg, #2d5a27, #4caf50)',
    'BITSAT': 'linear-gradient(135deg, #e65100, #ff8f00)',    
    'TG EAPCET': 'linear-gradient(135deg, #880e4f, #ad1457)',       
    'AP EAPCET': 'linear-gradient(135deg, #004d40, #00695c)',       
    'IPE-2027': 'linear-gradient(135deg, #be8160, #512da8)',
    'Photo & Sign': 'linear-gradient(135deg, #1d4ed8, #2563eb)'
  };

  const currentThemeColor = activeExam === 'JEE Main' ? '#0043a4' : activeExam === 'JEE Advanced' ? '#2d5a27' : activeExam === 'BITSAT' ? '#e65100' : activeExam === 'TG EAPCET' ? '#880e4f' : activeExam === 'AP EAPCET' ? '#00695c' : activeExam === 'Photo & Sign' ? '#1d4ed8' : '#512da8';

  useEffect(() => { 
    document.title = "JEE Main 2027 Score Calculator"; 
    generateCaptcha();
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    // 🛡️ Security Protection: Block Right-Click, Text Selection/Copy (outside inputs), F12, Ctrl+Shift+I/J/C, and Ctrl+U/S
    const isInputField = (target) => target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
    const handleContextMenu = (e) => e.preventDefault();
    const handleSelectStart = (e) => {
      if (!isInputField(e.target)) {
        e.preventDefault();
        return false;
      }
    };
    const handleCopyOrCut = (e) => {
      if (!isInputField(e.target)) {
        e.preventDefault();
        return false;
      }
    };
    const handleKeyDown = (e) => {
      if (
        e.key === 'F12' || 
        e.keyCode === 123 || 
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) || 
        ((e.ctrlKey || e.metaKey) && ['U', 'u', 'S', 's'].includes(e.key)) ||
        (!isInputField(e.target) && (e.ctrlKey || e.metaKey) && ['C', 'c', 'A', 'a', 'X', 'x'].includes(e.key))
      ) {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('keydown', handleKeyDown);

    // 📡 Fetch live ticker news from Supabase
    const fetchTickerNews = async () => {
      try {
        const { data, error } = await supabase
          .from('ticker_news')
          .select('news_text')
          .eq('is_active', true)
          .order('display_order', { ascending: true });
        
        if (!error && data && data.length > 0) {
          setTickerTextList(data.map(item => item.news_text));
        }
      } catch (err) {
        console.error("Ticker fetch error:", err);
      }
    };
    fetchTickerNews();

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault(); 
    setError(''); 

    if (userCaptchaInput !== captchaText) {
      setError("Invalid Captcha! Please try again.");
      generateCaptcha();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`https://student-portal-backend-vo2b.onrender.com/api/student-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admissionNumber, mobileNumber })
      });
      const data = await response.json();
      if (response.ok) { 
        setUser(data); 
        localStorage.setItem('examUser', JSON.stringify(data));
        setShowLoginModal(false);
        setShowMobileNumber(false);
      } else { 
        setError(data.error || "Invalid Credentials"); 
        generateCaptcha();
      }
    } catch (err) { 
      setError("Invalid Admission Number or Mobile Number!"); 
      generateCaptcha();
    } finally { 
      setLoading(false); 
    }
  };

  const handleLogout = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    localStorage.removeItem('examUser');
    sessionStorage.clear();
    setUser(null);
    setAdmissionNumber('');
    setMobileNumber('');
    setUserCaptchaInput('');
    setPhotoSrc('');
    setSignSrc('');
    setTimeout(() => generateCaptcha(), 100);
  };

  const handleDocClick = (docType, docLabel, session = null) => {
    setSelectedDocType(docType); 
    setSelectedDocLabel(docLabel);
    
    if (activeExam === 'JEE Main') { 
      if (session) {
        downloadDocument(docType, session);
      } else {
        setShowSessionModal(true); 
      }
    } else if (activeExam === 'IPE-2027') {
      const ipeYearOption = docType === 'form' ? '1st Year' : '2nd Year';
      downloadDocument(docType, ipeYearOption); 
    } else { 
      downloadDocument(docType, null); 
    }
  };

  const downloadDocument = async (docType, subOption = null) => {
    setShowSessionModal(false); 
    setShowYearModal(false);
  
    try {
      const examFolder = activeExam.toLowerCase().replace(/\s+/g, '-');
      let docFolder = '';
      if (activeExam !== 'IPE-2027') {
        if (docType === 'form') docFolder = '/application-forms';
        else if (docType === 'admit' || docType === 'hall') docFolder = '/admit-cards';
        else if (docType === 'score') docFolder = '/rank-cards';
        else docFolder = '/' + String(docType).toLowerCase().replace(/\s+/g, '-');
      }

      let subFolder = '';
      if (subOption) {
         subFolder = '/' + String(subOption).toLowerCase().replace(/\s+/g, '-'); 
      }

      const fileUrl = `https://student-portal-backend-vo2b.onrender.com/${examFolder}${docFolder}${subFolder}/${user?.admissionNumber}.pdf`;
      
      const response = await fetch(fileUrl);
      
      if (!response.ok) {
        setShowNotAvailableModal(true);
        return;
      }
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${user.admissionNumber}.pdf`; 
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      
    } catch (err) {
      console.error("డౌన్లోడ్ లోపం వచ్చింది:", err);
      setShowNotAvailableModal(true);
    }
  };

  // 📷 ✍️ Download Photo & Signature Handler (Names: Photo.jpg & Signature.jpg)
  const handleDownloadJpgDoc = async (type) => {
    try {
      const isPhoto = type === 'Photo';
      const initialUrl = isPhoto ? photoSrc : signSrc;
      const downloadFileName = isPhoto ? 'Photo.jpg' : 'Signature.jpg';

      let response;
      try {
        response = await fetch(initialUrl);
      } catch (e) {
        // network / CORS error
      }

      if (!response || !response.ok) {
        const fallbackUrls = isPhoto 
          ? [
              `https://student-portal-backend-vo2b.onrender.com/photos/${user?.admissionNumber}_Photo.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/photos/${user?.admissionNumber}.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/photo/${user?.admissionNumber}_Photo.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/photos/${user?.admissionNumber}_photo.jpg`
            ]
          : [
              `https://student-portal-backend-vo2b.onrender.com/photos/${user?.admissionNumber}_Sign.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/signatures/${user?.admissionNumber}_Sign.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/photos/${user?.admissionNumber}_sign.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/signatures/${user?.admissionNumber}.jpg`,
              `https://student-portal-backend-vo2b.onrender.com/signatures/${user?.admissionNumber}_sign.jpg`
            ];

        for (const url of fallbackUrls) {
          try {
            response = await fetch(url);
            if (response && response.ok) break;
          } catch (e) {}
        }
      }

      if (!response || !response.ok) {
        setShowNotAvailableModal(true);
        return;
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = downloadFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Image Download Error:", err);
      setShowNotAvailableModal(true);
    }
  };

  return (
    <div style={{ backgroundColor: scoreData ? (viewerTheme === 'light' ? '#f1f5f9' : '#071022') : '#f1f5f9', minHeight: '100vh', width: '100%', fontFamily: '"Segoe UI", Roboto, sans-serif', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>

      <style>{`
        body, #root, .modern-card, section { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; }
        input, textarea { -webkit-user-select: text; -moz-user-select: text; -ms-user-select: text; user-select: text; }
        .modern-card { background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; box-shadow: 0 12px 30px -8px rgba(0, 0, 0, 0.08), 0 4px 12px -2px rgba(0, 0, 0, 0.04); overflow: hidden; transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .modern-card:hover { box-shadow: 0 16px 32px -8px rgba(0, 0, 0, 0.10); }
        .modern-input { width: 100%; padding: 13px 16px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 15px; color: #1e293b; background-color: #f8fafc; outline: none; transition: all 0.2s ease; box-sizing: border-box; }
        .modern-input:focus { border-color: #2563eb !important; background-color: #ffffff !important; box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15) !important; }
        .modern-input:disabled { background-color: #f1f5f9 !important; border-color: #cbd5e1 !important; color: #94a3b8 !important; cursor: not-allowed !important; }
        input[type="password"]::-ms-reveal, input[type="password"]::-ms-clear { display: none; }
        .eye-toggle-btn { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: transparent; border: none; padding: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: #64748b; border-radius: 6px; transition: color 0.15s ease, background-color 0.15s ease; }
        .eye-toggle-btn:hover { color: #2563eb; background-color: rgba(37, 99, 235, 0.08); }
        .btn-primary { padding: 14px; background: linear-gradient(135deg, #1d4ed8, #2563eb); color: #ffffff; border: none; border-radius: 10px; font-size: 16px; font-weight: 700; cursor: pointer; transition: all 0.2s ease; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35); }
        .btn-primary:hover:not(:disabled) { background: linear-gradient(135deg, #1e40af, #1d4ed8); transform: translateY(-1px); box-shadow: 0 6px 18px rgba(37, 99, 235, 0.45); }
        .btn-primary:disabled { opacity: 0.85; cursor: not-allowed; }
        .btn-locked { background: linear-gradient(135deg, #94a3b8, #64748b) !important; color: #f8fafc !important; cursor: not-allowed !important; box-shadow: none !important; opacity: 0.9 !important; }
        
        .evaluator-card { display: flex; flex-direction: row; width: 100%; max-width: 1200px; margin: 0 auto; }
        
        .evaluator-left { flex: 1.1; border-right: 3px solid #3b82f6; }
        .evaluator-right { flex: 1; }
        
        .evaluator-input-group { display: flex; flex-direction: column; gap: 12px; }
        .evaluator-btn { width: 100%; }
        
        .login-btn-top { position: absolute; right: 30px; top: 65%; transform: translateY(-50%); }
        
        .student-profile-banner {
          position: relative;
          overflow: hidden;
          background-color: #0b1d3a;
          color: white;
          padding: 24px 30px;
          border-radius: 18px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 25px;
          box-shadow: 0 12px 30px -8px rgba(0,0,0,0.25);
          border: 1px solid rgba(255,255,255,0.12);
        }
        .student-profile-banner::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image: radial-gradient(circle, rgba(255, 255, 255, 0.35) 1.5px, transparent 1.6px);
          background-size: 18px 18px;
          background-repeat: repeat;
          pointer-events: none;
          z-index: 1;
        }
        .student-profile-banner > * {
          position: relative;
          z-index: 2;
        }

        /* ─── Photo & Sign Clean Compact Design (Dual-Tone & No Redundant Bar) ─── */
        .card-d1 {
          background: #ffffff;
          border-radius: 20px;
          border: 1.5px solid #e2e8f0;
          padding: 20px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.04);
          position: relative;
          overflow: hidden;
        }
        .card-d1::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0; height: 4px;
        }
        .card-d1.photo::before { background: linear-gradient(90deg, #2563eb, #38bdf8); }
        .card-d1.sign::before { background: linear-gradient(90deg, #7c3aed, #c084fc); }

        .box-clean-photo {
          border: 1.5px solid #dbeafe;
          border-radius: 14px;
          background: linear-gradient(180deg, #f0f7ff 0%, #f8fafc 100%);
          height: 195px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
          box-shadow: inset 0 2px 6px rgba(37, 99, 235, 0.03);
          box-sizing: border-box;
        }

        .box-clean-sign {
          border: 1.5px solid #f3e8ff;
          border-radius: 14px;
          background: linear-gradient(180deg, #faf5ff 0%, #f8fafc 100%);
          height: 195px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 14px;
          box-shadow: inset 0 2px 6px rgba(124, 58, 237, 0.03);
          box-sizing: border-box;
        }
        .sign-plate-clean {
          background: #ffffff;
          border: 1.5px solid #f1f5f9;
          border-radius: 10px;
          padding: 14px 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.04);
          width: 88%;
          height: 120px;
          box-sizing: border-box;
        }

        @keyframes evalPulseGlow {
          0%, 100% { box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14), 0 6px 20px rgba(37, 99, 235, 0.12); }
          50% { box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.24), 0 8px 24px rgba(37, 99, 235, 0.2); }
        }
        .evaluator-input-glow:focus-within {
          animation: evalPulseGlow 2.4s ease-in-out infinite;
          border-color: #2563eb !important;
        }
        .evaluator-step-tile {
          background: rgba(255, 255, 255, 0.10);
          border: 1px solid rgba(191, 219, 254, 0.28);
          border-radius: 11px;
          padding: 10px 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          backdrop-filter: blur(8px);
          transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
        }
        .evaluator-step-tile:hover {
          transform: translateY(-2px);
          background: rgba(255, 255, 255, 0.16);
          border-color: rgba(255, 255, 255, 0.45);
        }
        @media (max-width: 768px) {
          .evaluator-card { flex-direction: column; }
          .evaluator-left { border-right: none; border-bottom: 1px solid rgba(59, 130, 246, 0.25); padding: 20px 18px !important; }
          .evaluator-right { padding: 18px 18px !important; }
          .evaluator-subtitle { white-space: normal !important; }
          .evaluator-steps-grid { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 8px !important; }
          .evaluator-actions-row { flex-direction: column; align-items: stretch !important; }
          .login-btn-top { position: relative; right: auto; top: auto; transform: none; margin: 15px auto 0 auto; display: flex; justify-content: center; width: max-content; }
        }
      `}</style>

      <div style={{ display: (scoreData || isAnyDirectoryOpen) ? 'none' : 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <header style={{ backgroundColor: '#ffffff', padding: '18px 20px', width: '100%', boxSizing: 'border-box', position: 'relative', borderBottom: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
        <div className="header-content-wrapper" style={{ width: '100%', maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ margin: 0, fontSize: '30px', fontWeight: '800', color: '#0f172a', letterSpacing: '-0.5px' }}>JEE MAIN 2027 SCORE CALCULATOR</h1>
            <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#64748b', fontWeight: '600', letterSpacing: '0.2px' }}>Don’t wait for results — know your score in seconds!</p>
          </div>

        </div>

        {!user && (
          <button 
            onClick={() => setShowLoginModal(true)} 
            className="login-btn-top"
            style={{ 
              background: 'radial-gradient(rgba(255, 255, 255, 0.25) 1.2px, transparent 1.2px), linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
              backgroundSize: '12px 12px, 100% 100%',
              color: '#ffffff', 
              padding: '9px 24px', 
              borderRadius: '9999px', 
              fontWeight: '700', 
              border: '1.5px solid rgba(255, 255, 255, 0.3)', 
              cursor: 'pointer', 
              boxShadow: '0 4px 14px rgba(29, 78, 216, 0.35)', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '8px', 
              fontSize: '14px', 
              letterSpacing: '0.2px',
              transition: 'all 0.2s ease'
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span>Candidate Login</span>
            <span style={{ fontSize: '16px', lineHeight: 1 }}>🔐</span>
          </button>
        )}
      </header>

      <div style={{ width: '100%', backgroundColor: '#0b2d5c', borderBottom: '1px solid #082145', padding: '8px 0', overflow: 'hidden', display: 'flex', alignItems: 'center', boxSizing: 'border-box', height: '46px' }}>
        <div style={{ backgroundColor: '#dc2626', color: '#ffffff', padding: '4px 16px', fontSize: '12px', fontWeight: '800', marginLeft: '20px', borderRadius: '20px', zIndex: 10, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 6px rgba(220,38,38,0.4)' }}>
          ⚡ LATEST UPDATES
        </div>
        <marquee scrollamount="3" style={{ fontSize: '13px', fontWeight: '600', color: '#e2e8f0', cursor: 'pointer', paddingLeft: '15px' }} onMouseOver={(e) => e.target.stop()} onMouseOut={(e) => e.target.start()}>
          {tickerTextList.join('   ✦   ')}
        </marquee>
      </div>

      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {!user ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'stretch', padding: '25px 4% 15px 4%', width: '100%', boxSizing: 'border-box' }}>
            
            <div className="modern-card evaluator-card" style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid #dbeafe', boxShadow: '0 14px 36px rgba(15, 23, 42, 0.08)' }}>
              {/* Left Royal-Blue Card with Wavy Network Mesh SVG Background */}
              <div
                className="evaluator-left"
                style={{
                  flex: '1.12',
                  position: 'relative',
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, #0b2470 0%, #1542b8 48%, #2563eb 100%)',
                  color: '#ffffff',
                  padding: '20px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                  textAlign: 'left'
                }}
              >
                {/* Flowing Network Wave Lines & Glowing Node Dots SVG */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 600 320"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}
                >
                  <defs>
                    <radialGradient id="evalNodeGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Layered curved wave mesh lines */}
                  <path d="M -20 235 C 120 295, 260 250, 380 165 S 520 75, 620 98" fill="none" stroke="rgba(147, 197, 253, 0.22)" strokeWidth="1.4" />
                  <path d="M -20 215 C 130 280, 275 235, 395 150 S 530 62, 620 84" fill="none" stroke="rgba(147, 197, 253, 0.16)" strokeWidth="1.2" />
                  <path d="M -20 255 C 110 310, 245 265, 365 180 S 510 90, 620 112" fill="none" stroke="rgba(96, 165, 250, 0.16)" strokeWidth="1.2" />
                  <path d="M -10 155 C 110 190, 210 218, 335 182 S 490 120, 620 186" fill="none" stroke="rgba(147, 197, 253, 0.14)" strokeWidth="1.1" />
                  <path d="M -10 175 C 120 210, 225 234, 350 196 S 500 136, 620 202" fill="none" stroke="rgba(96, 165, 250, 0.12)" strokeWidth="1" />
                  <path d="M 180 330 C 260 250, 350 195, 445 168 S 565 160, 620 235" fill="none" stroke="rgba(147, 197, 253, 0.15)" strokeWidth="1.2" />
                  {/* Diagonal network links */}
                  <line x1="340" y1="150" x2="438" y2="192" stroke="rgba(147, 197, 253, 0.18)" strokeWidth="1" />
                  <line x1="438" y1="192" x2="518" y2="156" stroke="rgba(147, 197, 253, 0.18)" strokeWidth="1" />
                  {/* Glowing node halos & bright core dots */}
                  <circle cx="340" cy="150" r="14" fill="url(#evalNodeGlow)" />
                  <circle cx="340" cy="150" r="3.8" fill="rgba(191, 219, 254, 0.72)" />
                  <circle cx="438" cy="192" r="12" fill="url(#evalNodeGlow)" />
                  <circle cx="438" cy="192" r="3.4" fill="rgba(147, 197, 253, 0.65)" />
                  <circle cx="518" cy="156" r="15" fill="url(#evalNodeGlow)" />
                  <circle cx="518" cy="156" r="4" fill="rgba(191, 219, 254, 0.72)" />
                </svg>

                <div style={{ position: 'relative', zIndex: 1, width: '100%' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#fde047', color: '#0f172a', fontSize: '10.5px', fontWeight: '800', padding: '4px 11px', borderRadius: '9999px', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '9px', boxShadow: '0 4px 12px rgba(250, 204, 21, 0.25)' }}>
                    ⚡ REAL-TIME EVALUATOR
                  </div>

                  <h3 style={{ margin: 0, fontSize: '25px', fontWeight: '800', letterSpacing: '-0.4px', lineHeight: '1.15', color: '#ffffff' }}>
                    JEE Main 2027 Score Calculator
                  </h3>

                  <p className="evaluator-subtitle" style={{ margin: '7px 0 14px 0', fontSize: '12.5px', color: '#dbeafe', lineHeight: '1.4', whiteSpace: 'nowrap' }}>
                    Check your Subject-wise &amp; Total Marks instantly based on the official NTA Answer Key.
                  </p>

                  {/* 3 Glass Step Tiles */}
                  <div
                    className="evaluator-steps-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '10px',
                      width: '100%',
                      marginBottom: '12px'
                    }}
                  >
                    <div className="evaluator-step-tile">
                      <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#ffffff', lineHeight: '1.2' }}>Copy URL</div>
                      <div style={{ fontSize: '10.5px', color: '#bfdbfe', marginTop: '2px', fontWeight: '500' }}>from NTA site</div>
                    </div>

                    <div className="evaluator-step-tile">
                      <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#ffffff', lineHeight: '1.2' }}>Paste Link</div>
                      <div style={{ fontSize: '10.5px', color: '#bfdbfe', marginTop: '2px', fontWeight: '500' }}>instant processing</div>
                    </div>

                    <div className="evaluator-step-tile">
                      <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="20" x2="18" y2="10"></line>
                          <line x1="12" y1="20" x2="12" y2="4"></line>
                          <line x1="6" y1="20" x2="6" y2="14"></line>
                        </svg>
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#ffffff', lineHeight: '1.2' }}>Get Score</div>
                      <div style={{ fontSize: '10.5px', color: '#bfdbfe', marginTop: '2px', fontWeight: '500' }}>Subject-wise breakdown</div>
                    </div>
                  </div>

                  {/* Bottom Lock Trust Pill */}
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '6px 12px', borderRadius: '9px', background: 'rgba(255, 255, 255, 0.10)', border: '1px solid rgba(191, 219, 254, 0.25)', fontSize: '11.5px', fontWeight: '600', color: '#e0f2fe', backdropFilter: 'blur(6px)' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#bfdbfe" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                    <span>Secure &amp; Privacy-First • No password required</span>
                  </div>
                </div>
              </div>

              {/* Right Clean White Card */}
              <div className="evaluator-right" style={{ flex: '0.96', padding: '18px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'center', backgroundColor: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <label style={{ fontWeight: '800', color: '#0f172a', fontSize: '15px', letterSpacing: '-0.2px' }}>
                    Enter Candidate Response Sheet URL
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHowToGetUrlModal(true)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: '4px 6px',
                      color: '#1d4ed8',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      borderRadius: '6px'
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <line x1="16" y1="13" x2="8" y2="13"></line>
                      <line x1="16" y1="17" x2="8" y2="17"></line>
                    </svg>
                    How to get URL?
                  </button>
                </div>

                {/* Glowing Blue Input Row with Inline Paste Link */}
                <div
                  className="evaluator-input-glow"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '5px 5px 5px 13px',
                    borderRadius: '11px',
                    border: isKeyAvailable ? '2px solid #3b82f6' : '2px solid #cbd5e1',
                    backgroundColor: isKeyAvailable ? '#ffffff' : '#f8fafc',
                    boxShadow: isKeyAvailable ? '0 0 0 3px rgba(59, 130, 246, 0.14)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isKeyAvailable ? '#2563eb' : '#94a3b8'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                  </svg>
                  <input
                    ref={responseInputRef}
                    type="text"
                    disabled={!isKeyAvailable || evaluatorLoading}
                    placeholder={isKeyAvailable ? "https://cdn3.digialm.com//..." : "⏳ Waiting for NTA Official Answer Key..."}
                    value={responseUrl}
                    onChange={handleUrlChange}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      fontSize: '13px',
                      color: isKeyAvailable ? '#0f172a' : '#64748b',
                      cursor: !isKeyAvailable ? 'not-allowed' : 'text',
                      padding: '6px 2px',
                      fontWeight: '500'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handlePasteLink}
                    style={{
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 11px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)'
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                      <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                    </svg>
                    Paste Link
                  </button>
                </div>

                <div style={{ marginTop: '6px', marginBottom: '11px', fontSize: '11.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span>💡</span>
                  <span>Note: Enter the complete URL from the official NTA candidate response page.</span>
                </div>

                {evaluatorError && (
                  <div style={{ marginBottom: '10px', padding: '7px 11px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '9px', color: '#dc2626', fontSize: '11.5px', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    ⚠️ {evaluatorError}
                  </div>
                )}

                {/* Calculate Score + Try Sample Response Sheet Row */}
                <div className="evaluator-actions-row" style={{ display: 'flex', alignItems: 'stretch', gap: '10px', flexWrap: 'wrap', marginBottom: '11px' }}>
                  <button
                    type="button"
                    onClick={handleEvaluate}
                    disabled={!isKeyAvailable || evaluatorLoading}
                    style={{
                      flex: '1 1 0',
                      minHeight: '42px',
                      padding: '10px 16px',
                      borderRadius: '10px',
                      border: 'none',
                      fontSize: '13.5px',
                      fontWeight: '800',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                      cursor: !isKeyAvailable || evaluatorLoading ? 'not-allowed' : 'pointer',
                      background: !isKeyAvailable
                        ? 'linear-gradient(135deg, #94a3b8, #64748b)'
                        : 'linear-gradient(135deg, #1d4ed8, #2563eb)',
                      boxShadow: !isKeyAvailable ? 'none' : '0 6px 16px rgba(37, 99, 235, 0.30)',
                      opacity: evaluatorLoading ? 0.7 : 1,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {evaluatorLoading ? (
                      "⏳ Calculating..."
                    ) : !isKeyAvailable ? (
                      "⏳ Coming Soon..."
                    ) : (
                      <>
                        <span>Calculate Score</span>
                        <span style={{ fontSize: '15px', lineHeight: 1 }}>→</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenSampleReport}
                    style={{
                      flex: '1 1 0',
                      minHeight: '42px',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      border: '1.5px solid #93c5fd',
                      background: 'linear-gradient(135deg, #eff6ff 0%, #e0e7ff 100%)',
                      color: '#1e3a8a',
                      fontSize: '12.5px',
                      fontWeight: '800',
                      boxShadow: '0 4px 12px rgba(59, 130, 246, 0.14)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <span style={{
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontSize: '9.5px',
                      fontWeight: '900',
                      padding: '3px 7px',
                      borderRadius: '999px',
                      letterSpacing: '0.5px',
                      lineHeight: 1,
                      boxShadow: '0 2px 6px rgba(220, 38, 38, 0.35)'
                    }}>
                      NEW
                    </span>
                    <span>Try Sample Response Sheet</span>
                    <span style={{ color: '#2563eb', fontWeight: '900' }}>↗</span>
                  </button>
                </div>

                {/* Live / Awaiting Official NTA Answer Key Strip */}
                {isKeyAvailable ? (
                  <div style={{ padding: '8px 12px', borderRadius: '9px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', textAlign: 'center', marginBottom: '8px' }}>
                    <span>✅</span>
                    <span>Official NTA Answer Key (Session 1) is Live • Ready for instant evaluation</span>
                  </div>
                ) : (
                  <div style={{ padding: '8px 12px', borderRadius: '9px', backgroundColor: '#fefce8', border: '1px solid #fde68a', color: '#854d0e', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', textAlign: 'center', marginBottom: '8px' }}>
                    <span>⏳</span>
                    <span>Awaiting Official NTA Answer Key (Session 1) • Check back when live</span>
                  </div>
                )}

                {/* Bottom Trust Strip */}
                <div style={{ padding: '7px 12px', borderRadius: '9px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569', fontSize: '11.5px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <SecureShieldIcon size={15} />
                  <span>100% Secure &nbsp;•&nbsp; Official NTA Format &nbsp;•&nbsp; Subject-wise Breakdown</span>
                </div>
              </div>

            </div>

            <HowToGetUrlModal
              isOpen={showHowToGetUrlModal}
              onClose={() => setShowHowToGetUrlModal(false)}
              onGotItPaste={() => {
                setShowHowToGetUrlModal(false);
                setTimeout(() => responseInputRef.current?.focus(), 60);
              }}
            />

          </div>

          <QuickGuideSection />
        </>
        ) : (
          <div style={{ maxWidth: '1020px', width: '100%', margin: '30px auto', padding: '0 20px', boxSizing: 'border-box' }}>
            <div 
              className="student-profile-banner"
              style={{ background: `linear-gradient(135deg, #0b1d3a 0%, ${currentThemeColor} 100%)` }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  border: '2px solid #ffffff',
                  boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
                  position: 'relative',
                  overflow: 'hidden',
                  flexShrink: 0,
                  backgroundColor: '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {photoSrc && !avatarImgError ? (
                    <img 
                      src={photoSrc} 
                      alt={user?.studentName || 'Student'} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={() => setAvatarImgError(true)}
                    />
                  ) : (
                    <span style={{ color: '#ffffff', fontWeight: '800', fontSize: '20px', letterSpacing: '0.5px' }}>
                      {getStudentInitials(user?.studentName)}
                    </span>
                  )}
                </div>

                <div>
                  <h2 style={{ margin: 0, fontSize: '21px', fontWeight: '800', letterSpacing: '-0.2px', color: '#ffffff' }}>
                    {user?.studentName}
                  </h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '13.5px', color: '#93c5fd', fontWeight: '600', letterSpacing: '0.2px' }}>
                    Admission ID: <span style={{ color: '#ffffff', fontWeight: '700' }}>{user.admissionNumber}</span>
                  </p>
                </div>
              </div>
              
              <button 
                onClick={handleLogout} 
                style={{ 
                  backgroundColor: '#ffffff', 
                  border: '1.5px solid #a84a58', 
                  color: '#a84a58',
                  borderRadius: '9999px', 
                  cursor: 'pointer', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '8px',
                  padding: '9px 24px', 
                  fontSize: '14px',
                  fontWeight: '700',
                  lineHeight: '1',
                  transition: 'all 0.2s ease',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#fff0f2';
                  e.currentTarget.style.borderColor = '#933c49';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#a84a58';
                  e.currentTarget.style.transform = 'none';
                }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#a84a58" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                  <polyline points="16 17 21 12 16 7"></polyline>
                  <line x1="21" y1="12" x2="9" y2="12"></line>
                </svg>
                <span>Logout</span>
              </button>
            </div>

            <div style={{ 
              width: '100%', 
              backgroundColor: '#e5e9f0', 
              padding: '6px', 
              borderRadius: '50px', 
              border: '1.5px solid #d8dfeb', 
              boxSizing: 'border-box', 
              marginBottom: '25px', 
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.06)',
              display: 'flex',
              alignItems: 'center',
              overflowX: 'auto',
              scrollbarWidth: 'none'
            }}>
              {['JEE Main', 'JEE Advanced', 'BITSAT', 'TG EAPCET', 'AP EAPCET', 'IPE-2027', 'Photo & Sign'].map((exam, idx, arr) => {
                const isActive = activeExam === exam;
                const nextIsActive = arr[idx + 1] === activeExam;
                const showDivider = idx < arr.length - 1 && !isActive && !nextIsActive;

                return (
                  <div key={exam} style={{ flex: 1, minWidth: 'max-content', display: 'flex', alignItems: 'center', position: 'relative' }}>
                    <button
                      onClick={() => setActiveExam(exam)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '11px 18px',
                        background: isActive ? examThemes[exam] : 'transparent',
                        color: isActive ? '#ffffff' : '#475569',
                        border: 'none',
                        borderRadius: '40px',
                        cursor: 'pointer',
                        fontWeight: '700',
                        fontSize: '13.5px',
                        boxShadow: isActive ? '0 6px 18px rgba(0,0,0,0.2)' : 'none',
                        transform: isActive ? 'scale(1.02)' : 'none',
                        transition: 'all 0.22s ease',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {renderExamIcon(exam, isActive)}
                      <span>{exam}</span>
                    </button>
                    {showDivider && (
                      <div style={{ position: 'absolute', right: 0, height: '22px', width: '1px', backgroundColor: '#cbd5e1' }} />
                    )}
                  </div>
                );
              })}
            </div>

            {/* 📸 ✍️ Photo & Sign Content Area */}
            {activeExam === 'Photo & Sign' ? (
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '20px',
                border: '1px solid #e2e8f0',
                padding: '28px 32px 34px 32px',
                boxSizing: 'border-box',
                width: '100%',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 4px 10px -2px rgba(0, 0, 0, 0.02)'
              }}>
                {/* ─── Top Header Section (Single Clean Title + Stacked Badge) ─── */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', marginBottom: '22px' }}>
                  <div style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                    border: '1.5px solid #bfdbfe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: '#2563eb',
                    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.12)',
                    marginTop: '2px'
                  }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '800', color: '#0f172a', letterSpacing: '-0.3px', lineHeight: '1.2' }}>
                      Photo & Signature
                    </h2>

                    {/* 🌟 Dynamic Status Badge (Directly below Title) */}
                    {photoAvailable && signAvailable ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', padding: '4px 12px', borderRadius: '20px', color: '#15803d', fontSize: '12px', fontWeight: '700', letterSpacing: '0.2px', width: 'max-content', boxShadow: '0 1px 3px rgba(34, 197, 94, 0.08)' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#22c55e', boxShadow: '0 0 6px #22c55e' }}></span>
                        <span>Both Records Active</span>
                      </div>
                    ) : photoAvailable && !signAvailable ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '4px 12px', borderRadius: '20px', color: '#1d4ed8', fontSize: '12px', fontWeight: '700', letterSpacing: '0.2px', width: 'max-content' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#3b82f6', boxShadow: '0 0 6px #3b82f6' }}></span>
                        <span>Photo Available Only</span>
                      </div>
                    ) : !photoAvailable && signAvailable ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', backgroundColor: '#faf5ff', border: '1px solid #e9d5ff', padding: '4px 12px', borderRadius: '20px', color: '#7e22ce', fontSize: '12px', fontWeight: '700', letterSpacing: '0.2px', width: 'max-content' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#a855f7', boxShadow: '0 0 6px #a855f7' }}></span>
                        <span>Signature Available Only</span>
                      </div>
                    ) : (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '4px 12px', borderRadius: '20px', color: '#dc2626', fontSize: '12px', fontWeight: '700', letterSpacing: '0.2px', width: 'max-content' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#ef4444' }}></span>
                        <span>No Records Available</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* ─── Compact Cards Grid (Photo & Signature) ─── */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 360px))', justifyContent: 'center', gap: '28px', width: '100%', boxSizing: 'border-box' }}>
                  
                  {/* ─── Card 1: Passport Size Photo (Clean Compact) ─── */}
                  <div className="card-d1 photo">
                    <div>
                      {/* Card Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                              <circle cx="9" cy="7" r="4" />
                              <polyline points="16 11 18 13 22 9" />
                            </svg>
                          </div>
                          <span style={{ fontSize: '16px', fontWeight: '700', color: '#1e293b' }}>Photo</span>
                        </div>
                        <span style={{ backgroundColor: '#e0f2fe', color: '#0284c7', border: '1px solid #bae6fd', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '6px' }}>
                          .JPG
                        </span>
                      </div>

                      {/* Photo Frame (Clean Compact, No Name Bar) */}
                      <div className="box-clean-photo">
                        {photoAvailable ? (
                          <img 
                            src={photoSrc} 
                            alt="Candidate Photo" 
                            onLoad={() => setPhotoAvailable(true)}
                            onError={() => {
                              const adm = user?.admissionNumber;
                              if (!adm) { setPhotoAvailable(false); return; }
                              if (photoSrc.includes('/photos/' + adm + '_Photo.jpg')) {
                                setPhotoSrc('https://student-portal-backend-vo2b.onrender.com/Photos/' + adm + '_Photo.jpg');
                              } else if (photoSrc.includes('/Photos/' + adm + '_Photo.jpg')) {
                                setPhotoSrc('https://student-portal-backend-vo2b.onrender.com/photos/' + adm + '.jpg');
                              } else if (photoSrc.includes('/photos/' + adm + '.jpg')) {
                                setPhotoSrc('https://student-portal-backend-vo2b.onrender.com/photos/' + adm + '_Photo.jpeg');
                              } else if (photoSrc.includes(adm + '_Photo.jpeg')) {
                                setPhotoSrc('https://student-portal-backend-vo2b.onrender.com/photos/' + adm + '_Photo.png');
                              } else {
                                setPhotoAvailable(false);
                              }
                            }}
                            style={{
                              width: '122px',
                              height: '152px',
                              objectFit: 'cover',
                              borderRadius: '9px',
                              border: '2.5px solid #ffffff',
                              boxShadow: '0 6px 18px rgba(37, 99, 235, 0.16)',
                              display: 'block'
                            }}
                          />
                        ) : (
                          <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px auto', border: '1px solid #e2e8f0' }}>
                              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            </div>
                            <div style={{ fontSize: '14px', fontWeight: '700', color: '#64748b' }}>Photo Not Available</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>No Attachment</div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Download Button (Moved Up) */}
                    <button
                      onClick={() => {
                        if (!photoAvailable) {
                          setShowNotAvailableModal(true);
                          return;
                        }
                        handleDownloadJpgDoc('Photo');
                      }}
                      disabled={!photoAvailable}
                      style={{
                        marginTop: '15px',
                        width: '100%',
                        padding: '11.5px 18px',
                        background: !photoAvailable ? '#94a3b8' : 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '30px',
                        fontSize: '13.5px',
                        fontWeight: '700',
                        cursor: !photoAvailable ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: !photoAvailable ? 'none' : '0 4px 14px rgba(37, 99, 235, 0.28)',
                        opacity: !photoAvailable ? 0.7 : 1,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      {!photoAvailable ? 'Photo Not Available' : 'Download Photo'}
                    </button>
                  </div>

                  {/* ─── Card 2: Specimen Signature (Clean Compact) ─── */}
                  <div className="card-d1 sign">
                    <div>
                      {/* Card Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#faf5ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="m18 2 4 4-12 12H6v-4L18 2z" />
                              <path d="m15 5 4 4" />
                            </svg>
                          </div>
                          <span style={{ fontSize: '16px', fontWeight: '700', color: '#1e293b' }}>Signature</span>
                        </div>
                        <span style={{ backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #e9d5ff', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '6px' }}>
                          .JPG
                        </span>
                      </div>

                      {/* Signature Frame (Clean Compact, No Specimen Bar) */}
                      <div className="box-clean-sign">
                        {signAvailable ? (
                          <div className="sign-plate-clean">
                            <img 
                              src={signSrc} 
                              alt="Candidate Signature" 
                              onLoad={() => setSignAvailable(true)}
                              onError={() => {
                                const adm = user?.admissionNumber;
                                if (!adm) { setSignAvailable(false); return; }
                                const base = 'https://student-portal-backend-vo2b.onrender.com';
                                if (signSrc.includes('/Signatures/' + adm + '_Sign.jpg')) {
                                  setSignSrc(base + '/signatures/' + adm + '_Sign.jpg');
                                } else if (signSrc.includes('/signatures/' + adm + '_Sign.jpg')) {
                                  setSignSrc(base + '/Signature/' + adm + '_Sign.jpg');
                                } else if (signSrc.includes('/Signature/' + adm + '_Sign.jpg')) {
                                  setSignSrc(base + '/photos/' + adm + '_Sign.jpg');
                                } else if (signSrc.includes('/photos/' + adm + '_Sign.jpg')) {
                                  setSignSrc(base + '/Photos/' + adm + '_Sign.jpg');
                                } else if (signSrc.includes('/Photos/' + adm + '_Sign.jpg')) {
                                  setSignSrc(base + '/Signatures/' + adm + '.jpg');
                                } else {
                                  setSignAvailable(false);
                                }
                              }}
                              style={{
                                maxWidth: '100%',
                                maxHeight: '90px',
                                objectFit: 'contain',
                                filter: 'contrast(1.15)',
                                display: 'block'
                              }}
                            />
                          </div>
                        ) : (
                          <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px auto', border: '1px solid #e2e8f0' }}>
                              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m18 2 4 4-14 14H4v-4L18 2z"/><path d="m14.5 5.5 4 4"/></svg>
                            </div>
                            <div style={{ fontSize: '14px', fontWeight: '700', color: '#64748b' }}>Signature Not Available</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>No Attachment</div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Download Button (Moved Up) */}
                    <button
                      onClick={() => {
                        if (!signAvailable) {
                          setShowNotAvailableModal(true);
                          return;
                        }
                        handleDownloadJpgDoc('Sign');
                      }}
                      disabled={!signAvailable}
                      style={{
                        marginTop: '15px',
                        width: '100%',
                        padding: '11.5px 18px',
                        background: !signAvailable ? '#94a3b8' : 'linear-gradient(135deg, #6d28d9 0%, #7c3aed 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '30px',
                        fontSize: '13.5px',
                        fontWeight: '700',
                        cursor: !signAvailable ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: !signAvailable ? 'none' : '0 4px 14px rgba(124, 58, 237, 0.28)',
                        opacity: !signAvailable ? 0.7 : 1,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      {!signAvailable ? 'Signature Not Available' : 'Download Signature'}
                    </button>
                  </div>

                </div>
              </div>
            ) : (
              <>
                <ExamConsole user={user} activeExam={activeExam} setActiveExam={setActiveExam} examThemes={examThemes} currentThemeColor={currentThemeColor} handleDocClick={handleDocClick} />
                <Modals showSessionModal={showSessionModal} setShowSessionModal={setShowSessionModal} showYearModal={showYearModal} setShowYearModal={setShowYearModal} selectedDocType={selectedDocType} selectedDocLabel={selectedDocLabel} downloadDocument={downloadDocument} />
              </>
            )}
          </div>
        )}
      </div>
      </div>

      {scoreData && (() => {
        const renderMobileScorecard = () => {
          return (
            <div 
              id="scorecard-modal-content"
              style={{
                width: '100%',
                maxWidth: '480px',
                margin: '0 auto',
                padding: '10px 8px 24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                boxSizing: 'border-box'
              }}
            >
              <style>{`
                #scorecard-modal-content, #scorecard-modal-content *,
                #scorecard-download-canvas, #scorecard-download-canvas * {
                  -webkit-user-select: none !important;
                  -moz-user-select: none !important;
                  -ms-user-select: none !important;
                  user-select: none !important;
                }
                @media (min-width: 900px) and (min-height: 680px) {
                  .tab1-expanded-shell {
                    height: 100vh !important;
                    max-height: 100vh !important;
                  }
                }
              `}</style>

              {/* Top Full-Page Action Bar (Save Scorecard + Close X) */}
              <div id="modal-action-buttons" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', width: '100%' }}>
                <button 
                  type="button"
                  onClick={handleDownloadJPG}
                  disabled={downloading}
                  style={{
                    flex: 1,
                    background: downloading ? '#1d4ed8' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                    color: '#ffffff',
                    border: '1px solid #3b82f6',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    fontWeight: '700',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.4)',
                    cursor: downloading ? 'not-allowed' : 'pointer'
                  }}
                  title="Save Scorecard"
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  {downloading ? 'Saving...' : 'Save Scorecard'}
                </button>
                <button 
                  type="button"
                  onClick={closeFullPageReport}
                  style={{
                    flex: 1,
                    backgroundColor: viewerTheme === 'light' ? '#dc2626' : '#ffffff',
                    color: viewerTheme === 'light' ? '#ffffff' : '#dc2626',
                    border: viewerTheme === 'light' ? '1px solid #b91c1c' : '1px solid #fecaca',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    fontWeight: '800',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <span>Close</span>
                  <span>✕</span>
                </button>
              </div>

              {/* Main Scorecard Card */}
              <div 
                style={{
                  width: '100%',
                  backgroundColor: viewerTheme === 'light' ? '#f1f5f9' : '#071022',
                  border: viewerTheme === 'light' ? '1px solid #93c5fd' : '1px solid #1e3a8a',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 0 35px rgba(13, 71, 161, 0.4)'
                }}
              >
                {/* Header */}
                <div style={{
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  borderBottom: viewerTheme === 'light' ? '1px solid #cbd5e1' : '1px solid #1e293b',
                  background: viewerTheme === 'light'
                    ? 'linear-gradient(90deg, #eff6ff 0%, #dbeafe 50%, #eff6ff 100%)'
                    : 'linear-gradient(90deg, #071022 0%, #0d234a 50%, #071022 100%)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ background: '#ffffff', borderRadius: '50%', padding: '2px', display: 'flex', flexShrink: 0 }}>
                      <div style={{ width: '24px', height: '24px', background: 'linear-gradient(45deg, #3b82f6, #ef4444, #eab308, #22c55e)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ width: '9px', height: '9px', backgroundColor: 'white', borderRadius: '50%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: '800', color: viewerTheme === 'light' ? '#0f172a' : '#ffffff', letterSpacing: '0.3px' }}>JEE-Main Response Report</div>
                      <div style={{ color: viewerTheme === 'light' ? '#475569' : '#94a3b8', fontSize: '9.5px', fontWeight: '500' }}>Subject-Wise Performance Analysis</div>
                    </div>
                  </div>
                  <ThemeToggleButton viewerTheme={viewerTheme} setViewerTheme={setViewerTheme} compact />
                </div>

                {/* Screen-Only 2-Tab Navigation (Mobile) */}
                <ReportTabSwitcher
                  reportTab={reportTab}
                  setReportTab={setReportTab}
                  totalQsCount={
                    (scoreData.subjects?.Mathematics?.questions?.length || 0) +
                    (scoreData.subjects?.Physics?.questions?.length || 0) +
                    (scoreData.subjects?.Chemistry?.questions?.length || 0) || 75
                  }
                  isMobile
                  isLight={viewerTheme === 'light'}
                />

                {reportTab === 'questions' ? (
                  <QuestionPaperTab
                    scoreData={scoreData}
                    qViewerSubject={qViewerSubject}
                    setQViewerSubject={setQViewerSubject}
                    qViewerStatus={qViewerStatus}
                    setQViewerStatus={setQViewerStatus}
                    onSelectQuestion={(idx) => setSelectedQuestionIdx(idx)}
                    isMobile
                    viewerTheme={viewerTheme}
                  />
                ) : (
                /* Card Body */
                <div style={{ padding: '8px 6px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* Student Info: 2 columns, Name spans 2 */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                    <div style={{ gridColumn: 'span 2', backgroundColor: '#334155', borderRadius: '6px', padding: '5px 7px', border: '1px solid #475569' }}>
                      <div style={{ color: '#cbd5e1', fontSize: '8.5px', marginBottom: '2px', whiteSpace: 'nowrap' }}>Student Name:</div>
                      <div style={{ color: '#ffffff', fontSize: '11px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scoreData.studentInfo?.name || "N/A"}</div>
                    </div>
                    <div style={{ backgroundColor: '#334155', borderRadius: '6px', padding: '5px 7px', border: '1px solid #475569' }}>
                      <div style={{ color: '#cbd5e1', fontSize: '8.5px', marginBottom: '2px', whiteSpace: 'nowrap' }}>Application No:</div>
                      <div style={{ color: '#ffffff', fontSize: '10.5px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scoreData.studentInfo?.appNo || "N/A"}</div>
                    </div>
                    <div style={{ backgroundColor: '#334155', borderRadius: '6px', padding: '5px 7px', border: '1px solid #475569' }}>
                      <div style={{ color: '#cbd5e1', fontSize: '8.5px', marginBottom: '2px', whiteSpace: 'nowrap' }}>Roll Number:</div>
                      <div style={{ color: '#ffffff', fontSize: '10.5px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scoreData.studentInfo?.rollNo || "N/A"}</div>
                    </div>
                    <div style={{ backgroundColor: '#334155', borderRadius: '6px', padding: '5px 7px', border: '1px solid #475569' }}>
                      <div style={{ color: '#cbd5e1', fontSize: '8.5px', marginBottom: '2px', whiteSpace: 'nowrap' }}>Test Date:</div>
                      <div style={{ color: '#ffffff', fontSize: '10.5px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scoreData.studentInfo?.examDate || "N/A"}</div>
                    </div>
                    <div style={{ backgroundColor: '#334155', borderRadius: '6px', padding: '5px 7px', border: '1px solid #475569' }}>
                      <div style={{ color: '#cbd5e1', fontSize: '8.5px', marginBottom: '2px', whiteSpace: 'nowrap' }}>Test Time:</div>
                      <div style={{ color: '#ffffff', fontSize: '10.5px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scoreData.studentInfo?.examShift === 'Shift2' ? '3:00 PM - 6:00 PM' : '9:00 AM - 12:00 PM'}</div>
                    </div>
                  </div>

                  {/* User-Suggested Subject Score Matrix Table: Rows = Maths, Physics, Chem; Cols = Sec A, Sec B */}
                  <div style={{ backgroundColor: '#f8fafc', borderRadius: '10px', padding: '8px 6px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '86px 1fr 1fr', gap: '4px', alignItems: 'center' }}>
                      <div style={{ backgroundColor: '#e2e8f0', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', padding: '4px 3px', textAlign: 'center', fontWeight: '800', fontSize: '8.5px', lineHeight: 1.15 }}>Subject Score<br />Matrix Table</div>
                      <div style={{ backgroundColor: '#e0e7ff', color: '#4338ca', borderRadius: '6px', padding: '6px 2px', textAlign: 'center', fontWeight: '800', fontSize: '10.5px' }}>Section A</div>
                      <div style={{ backgroundColor: '#bae6fd', color: '#0369a1', borderRadius: '6px', padding: '6px 2px', textAlign: 'center', fontWeight: '800', fontSize: '10.5px' }}>Section B</div>

                      {[
                        { name: 'Mathematics', key: 'Mathematics', grad: 'linear-gradient(90deg, #1e3a8a, #3b82f6)' },
                        { name: 'Physics', key: 'Physics', grad: 'linear-gradient(90deg, #14532d, #22c55e)' },
                        { name: 'Chemistry', key: 'Chemistry', grad: 'linear-gradient(90deg, #b45309, #eab308)' }
                      ].map((s, idx) => (
                        <React.Fragment key={idx}>
                          <div style={{ background: s.grad, color: 'white', textAlign: 'center', padding: '5px 2px', borderRadius: '20px', fontWeight: 'bold', fontSize: '9.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                            {s.name}
                          </div>
                          {/* Section A */}
                          <div style={{ backgroundColor: '#eef2ff', border: '1px solid #a5b4fc', borderRadius: '6px', padding: '4px 6px', fontSize: '9px', display: 'flex', flexDirection: 'column', gap: '1.5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ color: '#4f46e5' }}>Positive (+)</span>
                              <span style={{ fontWeight: 'bold', color: '#16a34a' }}>{scoreData.subjects?.[s.key]?.secAPositive ?? 0}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ color: '#4f46e5' }}>Negative (-)</span>
                              <span style={{ fontWeight: 'bold', color: '#ef4444' }}>{scoreData.subjects?.[s.key]?.secANegative ?? 0}</span>
                            </div>
                            <div style={{ borderTop: '1px solid #a5b4fc', margin: '2px 0' }}></div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '800', color: '#312e81', fontSize: '10px' }}>
                              <span>Total</span>
                              <span>{scoreData.subjects?.[s.key]?.secATotal ?? 0}</span>
                            </div>
                          </div>
                          {/* Section B */}
                          <div style={{ backgroundColor: '#e0f2fe', border: '1px solid #7dd3fc', borderRadius: '6px', padding: '4px 6px', fontSize: '9px', display: 'flex', flexDirection: 'column', gap: '1.5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ color: '#0369a1' }}>Positive (+)</span>
                              <span style={{ fontWeight: 'bold', color: '#16a34a' }}>{scoreData.subjects?.[s.key]?.secBPositive ?? 0}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ color: '#0369a1' }}>Negative (-)</span>
                              <span style={{ fontWeight: 'bold', color: '#ef4444' }}>{scoreData.subjects?.[s.key]?.secBNegative ?? 0}</span>
                            </div>
                            <div style={{ borderTop: '1px solid #7dd3fc', margin: '2px 0' }}></div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '800', color: '#0c4a6e', fontSize: '10px' }}>
                              <span>Total</span>
                              <span>{scoreData.subjects?.[s.key]?.secBTotal ?? 0}</span>
                            </div>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Subject Wise Marks */}
                  <div style={{ backgroundColor: '#f8fafc', borderRadius: '10px', padding: '7px 6px' }}>
                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase' }}>Subject Wise Marks</div>
                    <div style={{ display: 'flex', gap: '5px', marginTop: '4px' }}>
                      <div
                        onClick={() => { setQViewerSubject('Mathematics'); setQViewerStatus('All'); setReportTab('questions'); }}
                        style={{ flex: 1, backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '7px', padding: '5px 2px', textAlign: 'center', cursor: 'pointer' }}
                      >
                        <div style={{ color: '#1e3a8a', fontSize: '9px', fontWeight: '700' }}>Mathematics</div>
                        <div style={{ fontSize: '18px', fontWeight: '900', color: '#1d4ed8', lineHeight: 1.1 }}>{scoreData.subjects?.Mathematics?.totalMarks ?? 0}</div>
                        <div style={{ fontSize: '8px', fontWeight: '700', color: '#2563eb', marginTop: '2px' }}>View 25 Qs ↗</div>
                      </div>
                      <div
                        onClick={() => { setQViewerSubject('Physics'); setQViewerStatus('All'); setReportTab('questions'); }}
                        style={{ flex: 1, backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '7px', padding: '5px 2px', textAlign: 'center', cursor: 'pointer' }}
                      >
                        <div style={{ color: '#14532d', fontSize: '9px', fontWeight: '700' }}>Physics</div>
                        <div style={{ fontSize: '18px', fontWeight: '900', color: '#15803d', lineHeight: 1.1 }}>{scoreData.subjects?.Physics?.totalMarks ?? 0}</div>
                        <div style={{ fontSize: '8px', fontWeight: '700', color: '#15803d', marginTop: '2px' }}>View 25 Qs ↗</div>
                      </div>
                      <div
                        onClick={() => { setQViewerSubject('Chemistry'); setQViewerStatus('All'); setReportTab('questions'); }}
                        style={{ flex: 1, backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '7px', padding: '5px 2px', textAlign: 'center', cursor: 'pointer' }}
                      >
                        <div style={{ color: '#78350f', fontSize: '9px', fontWeight: '700' }}>Chemistry</div>
                        <div style={{ fontSize: '18px', fontWeight: '900', color: '#b45309', lineHeight: 1.1 }}>{scoreData.subjects?.Chemistry?.totalMarks ?? 0}</div>
                        <div style={{ fontSize: '8px', fontWeight: '700', color: '#b45309', marginTop: '2px' }}>View 25 Qs ↗</div>
                      </div>
                    </div>
                  </div>

                  {/* Grand Total Card */}
                  <div style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', borderRadius: '10px', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'white', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)' }}>
                    <div>
                      <div style={{ fontSize: '10px', color: '#bfdbfe', fontWeight: '800', textTransform: 'uppercase' }}>🏆 Grand Total Score</div>
                      <div style={{ fontSize: '9px', color: '#93c5fd', fontWeight: '500' }}>Maximum Marks: 300</div>
                    </div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#ffffff' }}>
                      {scoreData.totalMarks ?? 0} <span style={{ fontSize: '12px', fontWeight: '700', color: '#93c5fd' }}>/ 300</span>
                    </div>
                  </div>

                  {/* Screen-Only CTA Banner to Tab 2 */}
                  <div
                    onClick={() => { setQViewerSubject('All'); setQViewerStatus('All'); setReportTab('questions'); }}
                    style={{
                      background: 'linear-gradient(90deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 58, 138, 0.55) 100%)',
                      border: '1px solid #2563eb',
                      borderRadius: '10px',
                      padding: '9px 11px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                      <span style={{ fontSize: '15px' }}>📖</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '11px', fontWeight: '800', color: '#ffffff' }}>Inspect Questions, Answer Key & Selected Options</div>
                        <div style={{ fontSize: '9.5px', color: '#93c5fd', fontWeight: '600' }}>Tap any question to inspect images & official key</div>
                      </div>
                    </div>
                    <span style={{ backgroundColor: '#2563eb', color: '#ffffff', fontSize: '10.5px', fontWeight: '800', padding: '6px 10px', borderRadius: '7px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      View 75 Qs →
                    </span>
                  </div>

                  <QualifyingCutoffsSection isLight={viewerTheme === 'light'} isMobile />

                  {(() => {
                    const showLegacyQidList = false;
                    return showLegacyQidList && (
                  <>
                  {/* Detailed Question Analysis Section Header */}
                  <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0 6px' }}>
                    <div style={{ flex: 1, height: '1px', background: '#cbd5e0' }}></div>
                    <div style={{ padding: '3px 10px', background: '#f0f2f5', border: '1px solid #cbd5e0', borderRadius: '12px', fontWeight: '800', fontSize: '9.5px', color: '#2d3748', textTransform: 'uppercase', letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>
                      Detailed Question Analysis
                    </div>
                    <div style={{ flex: 1, height: '1px', background: '#cbd5e0' }}></div>
                  </div>

                  {/* 3 COLUMNS SIDE-BY-SIDE: MATHEMATICS, PHYSICS, CHEMISTRY */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px', width: '100%' }}>
                    {[
                      { name: 'Mathematics', fullName: 'Mathematics', pill_col: '#3a6fc5' },
                      { name: 'Physics', fullName: 'Physics', pill_col: '#32a852' },
                      { name: 'Chemistry', fullName: 'Chemistry', pill_col: '#dca826' }
                    ].map((sub, sIdx) => {
                      const questions = scoreData.subjects?.[sub.fullName]?.questions || [];
                      const secAPos = scoreData.subjects?.[sub.fullName]?.secAPositive || 0;
                      const secBPos = scoreData.subjects?.[sub.fullName]?.secBPositive || 0;
                      const secANeg = scoreData.subjects?.[sub.fullName]?.secANegative || 0;
                      const secBNeg = scoreData.subjects?.[sub.fullName]?.secBNegative || 0;
                      
                      const cCount = scoreData.subjects?.[sub.fullName]?.correct ?? ((secAPos + secBPos) / 4);
                      const wCount = scoreData.subjects?.[sub.fullName]?.wrong ?? (Math.abs(secANeg) + Math.abs(secBNeg));
                      const uCount = Math.max(0, 25 - (cCount + wCount));
                      
                      const totalQ = 25;
                      const c_percent = Math.round((cCount / totalQ) * 100) || 0;
                      const w_percent = Math.round((wCount / totalQ) * 100) || 0;
                      const u_percent = Math.max(0, 100 - (c_percent + w_percent));

                      return (
                        <div key={sIdx} style={{ position: 'relative', minWidth: 0 }}>
                          <div style={{ position: 'absolute', top: '-8px', left: '50%', transform: 'translateX(-50%)', color: 'white', fontWeight: 'bold', padding: '2px 6px', borderRadius: '8px', fontSize: '8px', whiteSpace: 'nowrap', zIndex: 5, background: sub.pill_col }}>
                            {sub.name}
                          </div>
                          <div style={{ borderRadius: '7px', overflow: 'hidden', paddingTop: '9px', background: 'white', border: `1.5px solid ${sub.pill_col}`, display: 'flex', flexDirection: 'column' }}>
                            <div style={{ padding: '4px 2px 3px', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                              <div style={{ height: '13px', background: '#e2e8f0', borderRadius: '6px', margin: '2px 0 3px 0', display: 'flex', overflow: 'hidden', fontSize: '7.5px', fontWeight: '800', lineHeight: 1 }}>
                                <div style={{ width: `${c_percent}%`, minWidth: c_percent > 0 ? '16px' : '0', background: '#4ade80', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#064e3b' }}>{c_percent > 0 ? `${c_percent}%` : ''}</div>
                                <div style={{ width: `${w_percent}%`, minWidth: w_percent > 0 ? '16px' : '0', background: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7f1d1d' }}>{w_percent > 0 ? `${w_percent}%` : ''}</div>
                                <div style={{ width: `${u_percent}%`, minWidth: u_percent > 0 ? '16px' : '0', background: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1e293b' }}>{u_percent > 0 ? `${u_percent}%` : ''}</div>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: '8px', fontWeight: '700', color: '#475569' }}>
                                <span><b style={{ color: '#16a34a' }}>✓</b>{cCount}</span>
                                <span><b style={{ color: '#dc2626' }}>✗</b>{wCount}</span>
                                <span><b style={{ color: '#64748b' }}>○</b>{uCount}</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 2px', borderBottom: '1px solid #e2e8f0', borderTop: '1px solid #e2e8f0', fontSize: '8.5px', fontWeight: '700', color: '#475569', background: '#f8fafc' }}>
                              <span style={{ width: '22px', textAlign: 'center', flexShrink: 0 }}>Q.No</span>
                              <span style={{ flex: 1, textAlign: 'center' }}>Q.ID</span>
                              <span style={{ width: '32px', textAlign: 'center', flexShrink: 0, fontSize: '8px' }}>Status</span>
                            </div>
                            <div style={{ padding: '0 1px 3px' }}>
                              {Array.from({ length: 25 }).map((_, i) => {
                                const qNum = i + 1;
                                const rowBg = qNum <= 20 ? (qNum % 2 !== 0 ? '#f8fafc' : '#ffffff') : (qNum % 2 !== 0 ? '#f0fafe' : '#ffffff');
                                const questionData = questions[i] || {};
                                const status = questionData.status || 'Unattempted';
                                const isCorrect = status.toLowerCase() === 'correct';
                                const isWrong = status.toLowerCase() === 'wrong';
                                const icon = isCorrect ? '✓' : isWrong ? '✗' : '○';
                                const statusColor = isCorrect ? '#16a34a' : isWrong ? '#dc2626' : '#94a3b8';
                                const qId = questionData.questionId || '-';

                                return (
                                  <div key={qNum} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 1px', borderBottom: '1px solid #edf2f7', fontSize: '8.5px', background: rowBg }}>
                                    <span style={{ width: '22px', textAlign: 'center', fontWeight: '600', color: '#64748b', flexShrink: 0 }}>{qNum}.</span>
                                    <span style={{ flex: 1, textAlign: 'center', color: '#1e293b', letterSpacing: '-0.3px', whiteSpace: 'nowrap', overflow: 'hidden' }}>{qId}</span>
                                    <span style={{ width: '32px', textAlign: 'center', color: statusColor, fontWeight: 'bold', fontSize: '10px', flexShrink: 0 }}>{icon}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div style={{ marginTop: '4px', padding: '6px', background: '#edf2f7', borderRadius: '6px', textAlign: 'center', fontWeight: '700', color: '#2d3748', fontSize: '9.5px' }}>
                    <span style={{ color: '#16a34a', margin: '0 5px' }}>✓ Correct</span>
                    <span style={{ color: '#dc2626', margin: '0 5px' }}>✗ Wrong</span>
                    <span style={{ color: '#64748b', margin: '0 5px' }}>○ Unattempted</span>
                  </div>
                  </>
                  ); })()}
                </div>
                )}
              </div>
            </div>
          );
        };

        const renderDesktopScorecard = (isDownload = false) => {
          const showLegacyQidList = false;
          const isLight = !isDownload && viewerTheme === 'light';
          const totalQsCount =
            (scoreData.subjects?.Mathematics?.questions?.length || 0) +
            (scoreData.subjects?.Physics?.questions?.length || 0) +
            (scoreData.subjects?.Chemistry?.questions?.length || 0) || 75;
          return (
            <div 
              id={isDownload ? "scorecard-download-canvas" : "scorecard-modal-content"}
              className={!isDownload && reportTab === 'scorecard' ? 'tab1-expanded-shell' : undefined}
              style={{ 
                backgroundColor: isLight ? '#f1f5f9' : '#071022', 
                width: isDownload ? '980px' : '100%', 
                minWidth: isDownload ? '980px' : undefined,
                minHeight: isDownload ? undefined : '100vh',
                height: (!isDownload && reportTab === 'questions') ? '100vh' : undefined,
                maxHeight: (!isDownload && reportTab === 'questions') ? '100vh' : undefined,
                border: isDownload ? '1px solid #1e3a8a' : 'none', 
                borderRadius: isDownload ? '16px' : '0px', 
                overflow: 'hidden', 
                display: 'flex', 
                flexDirection: 'column', 
                fontFamily: '"Segoe UI", sans-serif', 
                userSelect: 'none', 
                WebkitUserSelect: 'none', 
                boxSizing: 'border-box' 
              }}
            >
              <style>{`
                #scorecard-modal-content, #scorecard-modal-content *,
                #scorecard-download-canvas, #scorecard-download-canvas * {
                  -webkit-user-select: none !important;
                  -moz-user-select: none !important;
                  -ms-user-select: none !important;
                  user-select: none !important;
                }
                @media (min-width: 900px) and (min-height: 680px) {
                  .tab1-expanded-shell {
                    min-height: 100vh !important;
                  }
                }
                .report-hdr-lcr {
                  display: grid;
                  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
                  align-items: center;
                  gap: 14px;
                }
                @media (max-width: 1120px) {
                  .report-hdr-lcr {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: space-between;
                  }
                }
              `}</style>
            
              {/* Header: Logo Left | Centered 2-Tabs Middle | Theme + Save Scorecard + Close Right */}
              <div
                className={isDownload ? undefined : 'report-hdr-lcr'}
                style={{ 
                  padding: isDownload ? '16px 25px' : '9px 24px', 
                  ...(isDownload ? { display: 'flex', flexWrap: 'nowrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } : {}),
                  borderBottom: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a8a', 
                  background: isLight
                    ? 'linear-gradient(90deg, #ffffff 0%, #eff6ff 50%, #ffffff 100%)'
                    : 'linear-gradient(90deg, #071022 0%, #0d234a 50%, #071022 100%)' 
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '11px', justifySelf: 'start', minWidth: 0 }}>
                  <div style={{ background: '#ffffff', borderRadius: '50%', padding: '3px', display: 'flex', flexShrink: 0, boxShadow: isLight ? '0 1px 4px rgba(0,0,0,0.12)' : 'none' }}>
                     <div style={{ width: isDownload ? '36px' : '32px', height: isDownload ? '36px' : '32px', background: 'linear-gradient(45deg, #3b82f6, #ef4444, #eab308, #22c55e)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                       <div style={{ width: isDownload ? '16px' : '14px', height: isDownload ? '16px' : '14px', backgroundColor: 'white', borderRadius: '50%' }}></div>
                     </div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
                      <h2 style={{ margin: 0, fontSize: isDownload ? '20px' : '16px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff', letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>JEE-Main Response Report</h2>
                      {scoreData?.isSample && !isDownload && (
                        <span style={{ backgroundColor: '#fef08a', color: '#854d0e', border: '1px solid #facc15', padding: '2px 8px', borderRadius: '9999px', fontSize: '10px', fontWeight: '800', letterSpacing: '0.4px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                          ✨ SAMPLE DEMO
                        </span>
                      )}
                    </div>
                    <div style={{ color: isLight ? '#475569' : '#94a3b8', fontSize: '11px', fontWeight: '500', marginTop: '1px' }}>Subject-Wise Performance Analysis</div>
                  </div>
                </div>

                {!isDownload && (
                  <div style={{ justifySelf: 'center' }}>
                    <ReportTabSwitcher
                      reportTab={reportTab}
                      setReportTab={setReportTab}
                      totalQsCount={totalQsCount}
                      isMobile={false}
                      inlineHeader
                      isLight={isLight}
                    />
                  </div>
                )}
                
                {!isDownload && (
                  <div id="modal-action-buttons" style={{ display: 'flex', alignItems: 'center', gap: '8px', justifySelf: 'end' }}>
                    <ThemeToggleButton viewerTheme={viewerTheme} setViewerTheme={setViewerTheme} />
                    <button 
                      type="button"
                      onClick={handleDownloadJPG} 
                      disabled={downloading}
                      style={{ 
                        backgroundColor: downloading ? '#1d4ed8' : '#2563eb', 
                        color: '#ffffff', 
                        border: '1px solid #1d4ed8', 
                        padding: '7px 13px', 
                        borderRadius: '8px', 
                        cursor: downloading ? 'not-allowed' : 'pointer', 
                        fontWeight: '700', 
                        fontSize: '12px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '5px',
                        whiteSpace: 'nowrap'
                      }} 
                      title="Save Scorecard"
                    >
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                      {downloading ? 'Saving...' : 'Save Scorecard'}
                    </button>
                    <button
                      type="button"
                      onClick={closeFullPageReport}
                      style={{
                        backgroundColor: isLight ? '#dc2626' : '#ffffff',
                        color: isLight ? '#ffffff' : '#dc2626',
                        border: isLight ? '1px solid #b91c1c' : '1px solid #fecaca',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '800',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        whiteSpace: 'nowrap'
                      }}
                      title="Close Report"
                    >
                      <span>Close</span>
                      <span>✕</span>
                    </button>
                  </div>
                )}
              </div>

              {!isDownload && reportTab === 'questions' ? (
                <div style={{ width: '100%', maxWidth: '1120px', margin: '0 auto', padding: '0 20px', boxSizing: 'border-box', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                <QuestionPaperTab
                  scoreData={scoreData}
                  qViewerSubject={qViewerSubject}
                  setQViewerSubject={setQViewerSubject}
                  qViewerStatus={qViewerStatus}
                  setQViewerStatus={setQViewerStatus}
                  onSelectQuestion={(idx) => setSelectedQuestionIdx(idx)}
                  isMobile={false}
                  viewerTheme={viewerTheme}
                />
                </div>
              ) : (
              <div style={{ padding: isDownload ? '15px 25px' : '16px 24px 24px', flex: 1, width: '100%', maxWidth: isDownload ? undefined : '1220px', margin: isDownload ? undefined : '0 auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: isDownload ? undefined : '11px' }}>
                {/* Student Info */}
                <div style={{ 
                  display: isDownload ? 'flex' : 'grid', 
                  gridTemplateColumns: isDownload ? undefined : 'repeat(auto-fit, minmax(130px, 1fr))',
                  flexWrap: isDownload ? 'nowrap' : undefined, 
                  gap: isDownload ? '8px' : '10px', 
                  marginBottom: isDownload ? '15px' : '0px',
                  flexShrink: 0,
                  width: '100%' 
                }}>
                  {[
                    { label: "Student Name:", value: scoreData.studentInfo?.name || "N/A", flex: '2' },
                    { label: "Application No:", value: scoreData.studentInfo?.appNo || "N/A", flex: '1' },
                    { label: "Roll Number:", value: scoreData.studentInfo?.rollNo || "N/A", flex: '1' },
                    { label: "Test Date:", value: scoreData.studentInfo?.examDate || "N/A", flex: '1' },
                    { label: "Test Time:", value: scoreData.studentInfo?.examShift === 'Shift2' ? '3:00 PM - 6:00 PM' : '9:00 AM - 12:00 PM', flex: '1.2' }
                  ].map((info, idx) => (
                    <div key={idx} style={{ backgroundColor: isLight ? '#ffffff' : '#475569', borderRadius: isDownload ? '8px' : '10px', padding: isDownload ? '8px 10px' : '9px 13px', flex: isDownload ? info.flex : undefined, minWidth: '0', border: isLight ? '1px solid #cbd5e1' : '1px solid #64748b', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <div style={{ color: isLight ? '#64748b' : '#cbd5e1', fontSize: isDownload ? '10px' : '10.5px', marginBottom: '2px', whiteSpace: 'nowrap', lineHeight: '1.2' }}>{info.label}</div>
                      <div style={{ color: isLight ? '#0f172a' : '#ffffff', fontSize: isDownload ? '12px' : '13px', fontWeight: '700', whiteSpace: 'nowrap', lineHeight: '1.3' }}>{info.value}</div>
                    </div>
                  ))}
                </div>

                {/* Subject Score Matrix Table */}
                <div style={{ backgroundColor: isLight ? '#ffffff' : '#f8fafc', border: isLight ? '1px solid #cbd5e1' : 'none', borderRadius: isDownload ? '12px' : '14px', padding: isDownload ? '14px 15px' : '12px 16px', marginBottom: isDownload ? '15px' : '0px', flex: isDownload ? undefined : '0 0 auto', display: 'block' }}>
                  <div style={{ overflow: 'visible' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: isDownload ? '118px 1fr 1fr 1fr' : '126px 1fr 1fr 1fr', gap: isDownload ? '9px' : '9px', alignItems: 'stretch' }}>
                      <div style={{
                        backgroundColor: '#e2e8f0',
                        border: '1px solid #cbd5e1',
                        color: '#0f172a',
                        borderRadius: '10px',
                        padding: '5px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        fontSize: isDownload ? '11.5px' : '12px',
                        fontWeight: '800',
                        lineHeight: '1.2'
                      }}>
                        Subject Score<br />Matrix Table
                      </div>
                      <div style={{ background: 'linear-gradient(90deg, #1e3a8a, #3b82f6)', color: 'white', textAlign: 'center', padding: '9px 8px', borderRadius: '25px', fontWeight: 'bold', fontSize: isDownload ? '12.5px' : '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Mathematics</div>
                      <div style={{ background: 'linear-gradient(90deg, #14532d, #22c55e)', color: 'white', textAlign: 'center', padding: '9px 8px', borderRadius: '25px', fontWeight: 'bold', fontSize: isDownload ? '12.5px' : '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Physics</div>
                      <div style={{ background: 'linear-gradient(90deg, #b45309, #eab308)', color: 'white', textAlign: 'center', padding: '9px 8px', borderRadius: '25px', fontWeight: 'bold', fontSize: isDownload ? '12.5px' : '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Chemistry</div>

                      {[
                        { sec: 'A', lblBg: '#e0e7ff', lblCol: '#4338ca', cellBg: '#eef2ff', cellBorder: '#a5b4fc', segCol: '#4f46e5', divCol: 'rgba(99, 102, 241, 0.35)', chipBg: '#312e81' },
                        { sec: 'B', lblBg: '#bae6fd', lblCol: '#0369a1', cellBg: '#e0f2fe', cellBorder: '#7dd3fc', segCol: '#0369a1', divCol: 'rgba(14, 116, 144, 0.28)', chipBg: '#0c4a6e' }
                      ].map((rowCfg) => (
                        <React.Fragment key={rowCfg.sec}>
                          <div style={{ backgroundColor: rowCfg.lblBg, borderRadius: isDownload ? '10px' : '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: rowCfg.lblCol, padding: '10px', fontSize: isDownload ? '12.5px' : '13.5px' }}>
                            Section {rowCfg.sec}
                          </div>
                          {['Mathematics', 'Physics', 'Chemistry'].map((subj) => (
                            <div key={`${rowCfg.sec}-${subj}`} style={{ backgroundColor: rowCfg.cellBg, borderRadius: isDownload ? '10px' : '11px', padding: isDownload ? '8px 9px' : '8px 11px', border: `1px solid ${rowCfg.cellBorder}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: isDownload ? '4px' : '6px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: isDownload ? '3px' : '4px', fontSize: isDownload ? '11.5px' : '12.5px', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                <span style={{ color: rowCfg.segCol }}>Positive</span>
                                <span style={{ fontWeight: '800', color: '#15803d', fontSize: isDownload ? '12.5px' : '13px' }}>{scoreData.subjects?.[subj]?.[`sec${rowCfg.sec}Positive`] ?? 0}</span>
                              </div>
                              <div style={{ width: '1px', height: isDownload ? '16px' : '18px', backgroundColor: rowCfg.divCol, flexShrink: 0 }}></div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: isDownload ? '3px' : '4px', fontSize: isDownload ? '11.5px' : '12.5px', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                <span style={{ color: rowCfg.segCol }}>Negative</span>
                                <span style={{ fontWeight: '800', color: '#dc2626', fontSize: isDownload ? '12.5px' : '13px' }}>{scoreData.subjects?.[subj]?.[`sec${rowCfg.sec}Negative`] ?? 0}</span>
                              </div>
                              <div style={{ width: '1px', height: isDownload ? '16px' : '18px', backgroundColor: rowCfg.divCol, flexShrink: 0 }}></div>
                              <div style={{ backgroundColor: rowCfg.chipBg, color: '#ffffff', borderRadius: isDownload ? '6px' : '7px', padding: isDownload ? '4px 8px' : '4px 9px', fontSize: isDownload ? '11.5px' : '12.5px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                Total: {scoreData.subjects?.[subj]?.[`sec${rowCfg.sec}Total`] ?? 0}
                              </div>
                            </div>
                          ))}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Marks and Grand Total */}
                <div style={{ display: 'flex', flexWrap: isDownload ? 'nowrap' : 'wrap', gap: isDownload ? '15px' : '12px', flex: isDownload ? undefined : '0 0 auto' }}>
                  <div style={{ backgroundColor: isLight ? '#ffffff' : '#f8fafc', border: isLight ? '1px solid #cbd5e1' : 'none', borderRadius: isDownload ? '12px' : '14px', padding: isDownload ? '12px 15px' : '11px 16px', flex: isDownload ? '1.2' : '1.25 1 300px', display: 'flex', flexDirection: 'column' }}>
                    <h3 style={{ margin: isDownload ? '0 0 6px 0' : '0 0 8px 0', fontSize: isDownload ? '15px' : '14px', color: '#0f172a', textTransform: 'uppercase' }}>Subject Wise Marks</h3>
                    <div style={{ display: 'flex', gap: '10px', flex: 1 }}>
                      <div
                        onClick={!isDownload ? () => { setQViewerSubject('Mathematics'); setQViewerStatus('All'); setReportTab('questions'); } : undefined}
                        style={{ flex: 1, backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: isDownload ? '10px' : '11px', padding: isDownload ? '10px' : '10px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', cursor: !isDownload ? 'pointer' : 'default' }}
                      >
                        <div style={{ color: '#1e3a8a', fontSize: isDownload ? '12px' : '13px', marginBottom: '2px', fontWeight: '700' }}>Maths</div>
                        <div style={{ fontSize: isDownload ? '24px' : '28px', fontWeight: '900', color: '#1d4ed8', lineHeight: 1.05 }}>{scoreData.subjects?.Mathematics?.totalMarks ?? 0}</div>
                        {!isDownload && <div style={{ fontSize: '11px', fontWeight: '700', color: '#2563eb', marginTop: '3px' }}>View 25 Qs ↗</div>}
                      </div>
                      <div
                        onClick={!isDownload ? () => { setQViewerSubject('Physics'); setQViewerStatus('All'); setReportTab('questions'); } : undefined}
                        style={{ flex: 1, backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: isDownload ? '10px' : '11px', padding: isDownload ? '10px' : '10px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', cursor: !isDownload ? 'pointer' : 'default' }}
                      >
                        <div style={{ color: '#14532d', fontSize: isDownload ? '12px' : '13px', marginBottom: '2px', fontWeight: '700' }}>Physics</div>
                        <div style={{ fontSize: isDownload ? '24px' : '28px', fontWeight: '900', color: '#15803d', lineHeight: 1.05 }}>{scoreData.subjects?.Physics?.totalMarks ?? 0}</div>
                        {!isDownload && <div style={{ fontSize: '11px', fontWeight: '700', color: '#15803d', marginTop: '3px' }}>View 25 Qs ↗</div>}
                      </div>
                      <div
                        onClick={!isDownload ? () => { setQViewerSubject('Chemistry'); setQViewerStatus('All'); setReportTab('questions'); } : undefined}
                        style={{ flex: 1, backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: isDownload ? '10px' : '11px', padding: isDownload ? '10px' : '10px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', cursor: !isDownload ? 'pointer' : 'default' }}
                      >
                        <div style={{ color: '#78350f', fontSize: isDownload ? '12px' : '13px', marginBottom: '2px', fontWeight: '700' }}>Chemistry</div>
                        <div style={{ fontSize: isDownload ? '24px' : '28px', fontWeight: '900', color: '#b45309', lineHeight: 1.05 }}>{scoreData.subjects?.Chemistry?.totalMarks ?? 0}</div>
                        {!isDownload && <div style={{ fontSize: '11px', fontWeight: '700', color: '#b45309', marginTop: '3px' }}>View 25 Qs ↗</div>}
                      </div>
                    </div>
                  </div>

                  <div style={{ backgroundColor: isLight ? '#ffffff' : '#f8fafc', border: isLight ? '1px solid #cbd5e1' : 'none', borderRadius: isDownload ? '12px' : '14px', padding: isDownload ? '12px' : '10px', flex: isDownload ? '0.8' : '0.8 1 220px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', borderRadius: isDownload ? '10px' : '11px', padding: isDownload ? '12px' : '10px 12px', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'white', border: 'none', boxShadow: '0 8px 20px rgba(37, 99, 235, 0.25)', flex: 1 }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: isDownload ? '12px' : '13px', color: '#bfdbfe', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px', fontWeight: '800' }}>🏆 Grand Total Score</div>
                        <div style={{ fontSize: isDownload ? '36px' : '38px', fontWeight: '900', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', lineHeight: '1.1' }}>
                          {scoreData.totalMarks ?? 0} <span style={{ fontSize: isDownload ? '17px' : '19px', fontWeight: '600', color: '#93c5fd', lineHeight: '1.2' }}>/ 300</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {!isDownload && (
                  <div
                    onClick={() => { setQViewerSubject('All'); setQViewerStatus('All'); setReportTab('questions'); }}
                    style={{
                      marginTop: '0px',
                      background: isLight
                        ? 'linear-gradient(90deg, #eff6ff 0%, #dbeafe 100%)'
                        : 'linear-gradient(90deg, rgba(15, 23, 42, 0.96) 0%, rgba(30, 58, 138, 0.52) 100%)',
                      border: isLight ? '1px solid #93c5fd' : '1px solid #2563eb',
                      borderRadius: '11px',
                      padding: '9px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '19px' }}>📖</span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '800', color: isLight ? '#0f172a' : '#ffffff' }}>
                          Inspect Questions, Official Answer Key & Your Selected Options
                        </div>
                        <div style={{ fontSize: '11px', color: isLight ? '#1e40af' : '#93c5fd', fontWeight: '500', marginTop: '1px' }}>
                          Click any subject above or view all {totalQsCount} questions with images & official key.
                        </div>
                      </div>
                    </div>
                    <span style={{ background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', color: '#ffffff', fontSize: '12px', fontWeight: '800', padding: '7px 15px', borderRadius: '8px', whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)' }}>
                      View All {totalQsCount} Questions →
                    </span>
                  </div>
                )}

                {!isDownload && (
                  <QualifyingCutoffsSection isLight={isLight} />
                )}

                {showLegacyQidList && (
                <>
                {/* Section title */}
                <div style={{ display: 'flex', alignItems: 'center', margin: '30px 0 20px' }}>
                  <div style={{ flex: 1, height: '2px', background: 'linear-gradient(to right, transparent, #cbd5e0)' }}></div>
                  <div style={{ padding: '10px 25px', background: '#f0f2f5', border: '1px solid #cbd5e0', borderRadius: '20px', fontWeight: 'bold', fontSize: '15px', color: '#2d3748', textTransform: 'uppercase', letterSpacing: '1px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', textAlign: 'center' }}>Detailed Question-Wise Analysis</div>
                  <div style={{ flex: 1, height: '2px', background: 'linear-gradient(to left, transparent, #cbd5e0)' }}></div>
                </div>

                {/* Question-Wise Analysis Grid: 3 columns for download/desktop, responsive auto-fit for mobile */}
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(3, 1fr)', 
                  gap: '15px', 
                  marginTop: '25px' 
                }}>
                  {[
                    { name: 'Mathematics', pill_col: '#3a6fc5', bg: '#fdfdfd' },
                    { name: 'Physics', pill_col: '#32a852', bg: '#fdfdfd' },
                    { name: 'Chemistry', pill_col: '#dca826', bg: '#fdfdfd' }
                  ].map((sub, sIdx) => {
                    const questions = scoreData.subjects?.[sub.name]?.questions || [];
                    const secAPos = scoreData.subjects?.[sub.name]?.secAPositive || 0;
                    const secBPos = scoreData.subjects?.[sub.name]?.secBPositive || 0;
                    const secANeg = scoreData.subjects?.[sub.name]?.secANegative || 0;
                    const secBNeg = scoreData.subjects?.[sub.name]?.secBNegative || 0;
                    
                    const cCount = scoreData.subjects?.[sub.name]?.correct ?? ((secAPos + secBPos) / 4);
                    const wCount = scoreData.subjects?.[sub.name]?.wrong ?? (Math.abs(secANeg) + Math.abs(secBNeg));
                    const uCount = Math.max(0, 25 - (cCount + wCount));
                    
                    const totalQ = 25;
                    const c_percent = Math.round((cCount / totalQ) * 100) || 0;
                    const w_percent = Math.round((wCount / totalQ) * 100) || 0;
                    const u_percent = Math.max(0, 100 - (c_percent + w_percent));

                    return (
                      <div key={sIdx} style={{ position: 'relative', minWidth: 0, marginBottom: '20px' }}>
                        <div style={{ position: 'absolute', top: '-14px', left: '50%', transform: 'translateX(-50%)', color: 'white', fontWeight: 'bold', padding: '4px 30px', borderRadius: '20px', zIndex: 10, fontSize: '14px', boxShadow: '0 2px 4px rgba(0,0,0,0.2)', letterSpacing: '0.5px', background: sub.pill_col }}>
                          {sub.name}
                        </div>
                        <div style={{ borderRadius: '12px', overflow: 'hidden', paddingTop: '15px', background: 'white', border: `2px solid ${sub.pill_col}`, display: 'flex', flexDirection: 'column' }}>
                          <div style={{ background: '#ffffff', padding: '15px 12px 12px', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                            <div style={{ height: '22px', background: '#e2e8f0', borderRadius: '20px', margin: '8px 0 12px 0', display: 'flex', overflow: 'hidden', fontSize: '12px', fontWeight: '800', color: 'white', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.1)' }}>
                              <div style={{ width: `${c_percent}%`, minWidth: c_percent > 0 ? '38px' : '0', background: '#4ade80', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#064e3b' }}>{c_percent > 0 ? `${c_percent}%` : ''}</div>
                              <div style={{ width: `${w_percent}%`, minWidth: w_percent > 0 ? '38px' : '0', background: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7f1d1d' }}>{w_percent > 0 ? `${w_percent}%` : ''}</div>
                              <div style={{ width: `${u_percent}%`, minWidth: u_percent > 0 ? '38px' : '0', background: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1e293b' }}>{u_percent > 0 ? `${u_percent}%` : ''}</div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '600', color: '#475569' }}>
                              <span><span style={{ color: '#16a34a' }}>Correct:</span> {cCount}</span>
                              <span><span style={{ color: '#dc2626' }}>Wrong:</span> {wCount}</span>
                              <span><span style={{ color: '#64748b' }}>Unattempted:</span> {uCount}</span>
                            </div>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 5px', borderBottom: '2px solid #e2e8f0', borderTop: '1px solid #e2e8f0', fontSize: '13px', fontWeight: '700', color: '#475569', background: '#f8fafc' }}>
                            <span style={{ width: '50px', textAlign: 'center' }}>Q.No</span>
                            <span style={{ flex: 1, textAlign: 'center' }}>Q.ID</span>
                            <span style={{ width: '50px', textAlign: 'center' }}>Status</span>
                          </div>
                          <div style={{ padding: '0 8px 8px' }}>
                            {Array.from({ length: 25 }).map((_, i) => {
                              const qNum = i + 1;
                              const rowBg = qNum <= 20 ? (qNum % 2 !== 0 ? '#f9f9fd' : 'transparent') : (qNum % 2 !== 0 ? '#f0fafe' : 'transparent');
                              const questionData = questions[i] || {};
                              const status = questionData.status || 'Unattempted';
                              const isCorrect = status.toLowerCase() === 'correct';
                              const isWrong = status.toLowerCase() === 'wrong';
                              const icon = isCorrect ? '✓' : isWrong ? '✗' : '○';
                              const statusColor = isCorrect ? '#38a169' : isWrong ? '#e53e3e' : '#718096';
                              const qId = questionData.questionId || '-';

                              return (
                                <div key={qNum} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 5px', borderBottom: '1px solid #edf2f7', fontSize: '13px', borderRadius: '4px', marginBottom: '2px', background: rowBg }}>
                                  <span style={{ width: '50px', textAlign: 'center' }}>{qNum}.</span>
                                  <span style={{ flex: 1, textAlign: 'center' }}>{qId}</span>
                                  <span style={{ width: '50px', textAlign: 'center', color: statusColor, fontWeight: 'bold', fontSize: '14px' }}>{icon}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Legend */}
                <div style={{ marginTop: '15px', padding: '12px', background: '#edf2f7', borderRadius: '8px', textAlign: 'center', fontWeight: '500', color: '#2d3748', fontSize: '13px' }}>
                  <span style={{ color: '#38a169', margin: '0 15px', fontWeight: 'bold' }}>✓ Correct</span>
                  <span style={{ color: '#e53e3e', margin: '0 15px', fontWeight: 'bold' }}>✗ Wrong</span>
                  <span style={{ color: '#718096', margin: '0 15px', fontWeight: 'bold' }}>○ Unattempted</span>
                </div>
                </>
                )}
              </div>
              )}
            </div>
          );
        };

        const activeFilteredQuestions = getFilteredSubjectQuestions(scoreData, qViewerSubject, qViewerStatus);

        const renderScorecardContent = (isDownload = false) => {
          if (!isDownload && isMobileScorecard) {
            return renderMobileScorecard();
          }
          return renderDesktopScorecard(isDownload);
        };

        return (
          <>
            {/* 1. Full-Page Result View for Screen (Mobile & Desktop) */}
            <div style={{ width: '100%', minHeight: '100vh', boxSizing: 'border-box' }}>
              {renderScorecardContent(false)}
            </div>

            {/* Method A Question Viewer Modal Popup */}
            {selectedQuestionIdx !== null && (
              <QuestionDetailModal
                filteredQuestions={activeFilteredQuestions}
                selectedIdx={selectedQuestionIdx}
                subjectName={qViewerSubject}
                onClose={() => setSelectedQuestionIdx(null)}
                onSelectIdx={(newIdx) => setSelectedQuestionIdx(newIdx)}
                viewerTheme={viewerTheme}
                setViewerTheme={setViewerTheme}
              />
            )}

            {/* 2. Dedicated High-Res 980px Export Canvas (Hidden zero-size container, never shows on screen, used strictly by handleDownloadJPG) */}
            <div style={{ position: 'fixed', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: -9999 }}>
              {renderScorecardContent(true)}
            </div>
          </>
        );
      })()}

      {showUrlError && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(6px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999999, animation: 'fadeIn 0.3s ease-out' }}>
          <div style={{ backgroundColor: '#ffffff', padding: '30px 25px', borderRadius: '24px', width: '90%', maxWidth: '380px', position: 'relative', textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.25), 0 10px 25px rgba(0,0,0,0.15), 0 0 0 1px rgba(255,255,255,0.5)' }}>
            <button 
              style={{ position: 'absolute', top: '15px', right: '15px', background: '#f8fafc', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', cursor: 'pointer', color: '#64748b', transition: 'all 0.2s ease' }} 
              onClick={() => setShowUrlError(false)}
            >
              &#10005;
            </button>
            <div style={{ width: '65px', height: '65px', backgroundColor: '#fef2f2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px auto', boxShadow: '0 0 0 6px #fff1f2' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <h3 style={{ margin: '0 0 10px 0', color: '#0f172a', fontSize: '25px', fontWeight: '800', letterSpacing: '-0.5px' }}>Invalid URL Format!</h3>
            <p style={{ color: '#475569', fontSize: '12px', lineHeight: '1.6', margin: '0 0 24px 0', fontWeight: '500' }}>
              Please paste a valid response sheet url that starts with
              <span style={{ display: 'block', margin: '12px auto 0 auto', padding: '8px 14px', backgroundColor: '#f8fafc', color: '#1d4ed8', borderRadius: '10px', fontWeight: '700', fontSize: '13px', border: '1px solid #e2e8f0', wordBreak: 'break-word' }}>
                https://cdn3.digialm.com
              </span>
            </p>
            <button 
              style={{ width: '100%', padding: '14px', background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer', fontSize: '16px', fontWeight: '700', boxShadow: '0 8px 16px rgba(37, 99, 235, 0.25)', transition: 'all 0.2s ease' }} 
              onClick={() => setShowUrlError(false)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* 🫧 Small & Minimal Full-Screen Bubble Loading Overlay */}
      {evaluatorLoading && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999999,
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <style>{`
            @keyframes miniBubbleRipple {
              0% { width: 26px; height: 26px; opacity: 0.95; transform: scale(0.6); border-color: rgba(96, 165, 250, 0.95); }
              50% { opacity: 0.6; }
              100% { width: 115px; height: 115px; opacity: 0; transform: scale(1.15); border-color: rgba(37, 99, 235, 0); }
            }
            .mini-ripple-bubble {
              position: absolute;
              border-radius: 50%;
              border: 2px solid rgba(56, 189, 248, 0.8);
              box-shadow: 0 0 16px rgba(56, 189, 248, 0.35);
              animation: miniBubbleRipple 2s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
            }
            .mb-1 { animation-delay: 0s; }
            .mb-2 { animation-delay: 0.65s; }
            .mb-3 { animation-delay: 1.3s; }
          `}</style>
          <div style={{
            position: 'relative',
            width: '120px',
            height: '120px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <div className="mini-ripple-bubble mb-1"></div>
            <div className="mini-ripple-bubble mb-2"></div>
            <div className="mini-ripple-bubble mb-3"></div>
            
            <div style={{
              position: 'absolute',
              width: '65px',
              height: '65px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(37, 99, 235, 0.3) 0%, rgba(56, 189, 248, 0.1) 70%, transparent 100%)',
              boxShadow: '0 0 20px rgba(56, 189, 248, 0.4)'
            }} />

            <div style={{
              position: 'relative',
              zIndex: 10,
              color: '#ffffff',
              fontSize: '15px',
              fontWeight: '700',
              letterSpacing: '1px',
              textShadow: '0 2px 8px rgba(0, 0, 0, 0.8), 0 0 15px rgba(56, 189, 248, 0.8)'
            }}>
              Loading...
            </div>
          </div>

          <div style={{
            marginTop: '14px',
            color: '#ffffff',
            fontSize: '14px',
            fontWeight: '600',
            letterSpacing: '0.3px',
            lineHeight: '1.55',
            textAlign: 'center',
            padding: '0 20px',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.85), 0 0 14px rgba(56, 189, 248, 0.55)'
          }}>
            🔒 Please do not refresh this page or go back.<br />
            Evaluating your Response sheet...
          </div>
        </div>
      )}

      {/* ⚠️ Server Busy Error Modal Popup */}
      {showServerBusyModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.7)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999999,
          animation: 'fadeIn 0.25s ease-out'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            padding: '28px 24px',
            borderRadius: '20px',
            width: '90%',
            maxWidth: '360px',
            position: 'relative',
            textAlign: 'center',
            boxShadow: '0 25px 60px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.6)'
          }}>
            <button 
              style={{
                position: 'absolute',
                top: '14px',
                right: '14px',
                background: '#f8fafc',
                border: 'none',
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '15px',
                cursor: 'pointer',
                color: '#64748b'
              }} 
              onClick={() => setShowServerBusyModal(false)}
            >
              &#10005;
            </button>
            <div style={{
              width: '56px',
              height: '56px',
              backgroundColor: '#fef2f2',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 0 0 6px #fff1f2'
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <h3 style={{
              margin: '0 0 16px 0',
              color: '#0f172a',
              fontSize: '19px',
              fontWeight: '800',
              letterSpacing: '-0.3px'
            }}>
              Server busy. Please try again.
            </h3>
            <button 
              style={{
                width: '100%',
                padding: '12px',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: '700',
                boxShadow: '0 6px 16px rgba(37, 99, 235, 0.25)',
                transition: 'all 0.2s ease'
              }} 
              onClick={() => setShowServerBusyModal(false)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {showLoginModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)', zIndex: 999999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', boxSizing: 'border-box' }}>
          
          <div className="modern-card" style={{ maxWidth: '460px', width: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
            
            <button 
              onClick={() => { setShowLoginModal(false); setShowMobileNumber(false); }}
              style={{ position: 'absolute', top: '15px', right: '15px', background: 'white', color: '#0f172a', border: 'none', width: '32px', height: '32px', borderRadius: '50%', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(0,0,0,0.15)' }}
            >
              ✕
            </button>

            <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e293b)', color: '#ffffff', padding: '24px 28px', textAlign: 'left', borderBottom: '3px solid #2563eb' }}>
              <div style={{ display: 'inline-block', backgroundColor: 'rgba(37, 99, 235, 0.25)', color: '#93c5fd', fontSize: '11px', fontWeight: '800', padding: '4px 10px', borderRadius: '20px', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>
                🔒 Student Portal
              </div>
              <h3 style={{ margin: 0, fontSize: '22px', fontWeight: '800', letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Candidate Login
              </h3>
              <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#cbd5e1' }}>Access applications, admit cards & rank cards</p>
            </div>

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', padding: '28px 30px', boxSizing: 'border-box' }}>
              
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '700', color: '#1e293b', fontSize: '13px' }}>
                  🆔 Admission Number:
                </label>
                <input 
                  type="text" 
                  className="modern-input"
                  value={admissionNumber} 
                  onChange={(e) => setAdmissionNumber(e.target.value)} 
                  required 
                  placeholder="Enter 9-Digit ID"
                  maxLength={9} 
                />
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '700', color: '#1e293b', fontSize: '13px' }}>
                  📱 Registered Mobile Number:
                </label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showMobileNumber ? "text" : "password"}
                    className="modern-input"
                    style={{ paddingRight: '44px' }}
                    value={mobileNumber} 
                    onChange={(e) => setMobileNumber(e.target.value)} 
                    required 
                    placeholder="Enter 10-Digit Mobile Number" 
                  />
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowMobileNumber(prev => !prev)}
                    aria-label={showMobileNumber ? "Hide mobile number" : "Show mobile number"}
                    title={showMobileNumber ? "Hide" : "Show"}
                  >
                    {showMobileNumber ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '700', color: '#1e293b', fontSize: '13px' }}>
                  🔐 Enter Security Pin:
                </label>
                <input 
                  type="text" 
                  className="modern-input"
                  value={userCaptchaInput} 
                  onChange={(e) => setUserCaptchaInput(e.target.value)} 
                  required 
                  placeholder="Type the 6-character PIN shown below" 
                  maxLength={6} 
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '22px', gap: '14px', background: '#f8fafc', padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '13px', color: '#475569', fontWeight: '700' }}>Security PIN:</span>
                <div style={{ background: 'linear-gradient(45deg, #e2e8f0, #cbd5e1)', color: '#1e3a8a', padding: '6px 14px', borderRadius: '8px', fontWeight: '800', fontSize: '19px', letterSpacing: '4px', textDecoration: 'line-through', userSelect: 'none', fontStyle: 'italic', display: 'flex', flex: 1, justifyContent: 'center' }}>
                  {captchaText}
                </div>
                <button type="button" onClick={generateCaptcha} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', padding: '8px' }} title="Refresh Security PIN">
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path fill="#2563eb" d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
                  </svg>
                </button>
              </div>

              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
            {error && <p style={{ color: '#dc2626', margin: '0 0 20px 0', textAlign: 'center', fontWeight: '700', fontSize: '13px' }}>❌ {error}</p>}
          </div>
        </div>
      )}

      {!showLoginModal && !user && (
        <>
          <div style={{ display: (scoreData || isAnyDirectoryOpen) ? 'none' : 'block', width: '100%' }}>
            <AnalysisDashboard />
            <JosaaMainBanner onOpenDirectory={openJosaaDirectory} />
            <EapcetMainBanner onOpenDirectory={openEapcetDirectory} />
            <FaqAccordion />
          </div>
          {showJosaaDirectory && !scoreData && (
            <JosaaDirectoryPage onBack={closeJosaaDirectory} />
          )}
          {showEapcetDirectory && !scoreData && (
            <EapcetDirectoryPage onBack={closeEapcetDirectory} initialPreset={eapcetPreset} />
          )}
        </>
      )}
      
      {showNotAvailableModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(6px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999999, animation: 'fadeIn 0.3s ease-out' }}>
          <div style={{ backgroundColor: '#ffffff', padding: '30px 25px 25px 25px', borderRadius: '16px', width: '90%', maxWidth: '320px', position: 'relative', textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.25), 0 10px 25px rgba(0,0,0,0.15)' }}>
            
            <button 
              style={{ position: 'absolute', top: '10px', right: '10px', background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b', transition: 'all 0.2s ease', padding: '5px' }} 
              onClick={() => setShowNotAvailableModal(false)}
            >
              &#10005;
            </button>
            
            <div style={{ width: '60px', height: '60px', backgroundColor: '#ef4444', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 15px auto', color: 'white', fontSize: '32px', fontWeight: 'bold' }}>
              ✕
            </div>
            
            <h3 style={{ margin: '0 0 8px 0', color: '#1e293b', fontSize: '22px', fontWeight: '800' }}>Not Available</h3>
            <p style={{ color: '#64748b', fontSize: '14px', lineHeight: '1.5', margin: '0', fontWeight: '500' }}>
              Please try again later.
            </p>
          </div>
        </div>
      )}
      
      <footer style={{ 
        width: '100%', 
        backgroundColor: '#05080f', 
        position: 'relative',
        color: '#ffffff', 
        fontFamily: '"Segoe UI", sans-serif', 
        padding: '12px 20px', 
        boxSizing: 'border-box',
        display: (scoreData || isAnyDirectoryOpen) ? 'none' : undefined
      }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '2px', background: 'linear-gradient(90deg, transparent, #38bdf8, #818cf8, transparent)' }}></div>

        <div style={{ 
          maxWidth: '1200px', 
          margin: '0 auto', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '16px' 
        }}>
          {/* Left: Last Updated Date */}
          <div style={{ 
            fontSize: '13.5px', 
            color: '#94a3b8', 
            letterSpacing: '0.4px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span>Last Updated:</span>
            <span style={{ color: '#e2e8f0', fontWeight: '600' }}>{autoBuildDate}</span>
          </div>

          {/* Center: Copyright */}
          <div style={{ 
            fontSize: '14px', 
            color: '#cbd5e1', 
            letterSpacing: '0.5px',
            textAlign: 'center'
          }}>
            Copyright © 2026 KIT. All rights reserved | Designed for fast & accurate student score evaluation.
          </div>

          {/* Right: No. of Visitors Digital Counter */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px', 
            fontSize: '13.5px', 
            color: '#94a3b8' 
          }}>
            <span style={{ color: '#e2e8f0', fontWeight: '600' }}>No. of Visitors:</span>
            <div style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '3px', 
              backgroundColor: '#1d4ed8', 
              padding: '3px 4px', 
              borderRadius: '6px', 
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.4), 0 2px 6px rgba(0,0,0,0.3)' 
            }}>
              {String(visitorCount).padStart(6, '0').split('').map((digit, idx) => (
                <span 
                  key={idx} 
                  style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    width: '18px', 
                    height: '24px', 
                    backgroundColor: '#60a5fa', 
                    color: '#ffffff', 
                    fontWeight: '800', 
                    fontSize: '15px', 
                    borderRadius: '3px', 
                    boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
                    fontFamily: '"Courier New", Courier, monospace, sans-serif'
                  }}
                >
                  {digit}
                </span>
              ))}
            </div>
          </div>
        </div>

        {showTimeoutModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999 }}>
            <div style={{ backgroundColor: '#fff', padding: '30px 40px', borderRadius: '16px', textAlign: 'center', width: '420px', maxWidth: '90%', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
              <h2 style={{ color: '#0f172a', margin: '0 0 10px 0', fontSize: '24px', fontWeight: '800' }}>Session Timeout</h2>
              <p style={{ color: '#475569', marginBottom: '25px', fontSize: '15px', fontWeight: '500' }}>Your session has expired. Please login again.</p>
              <button onClick={() => { localStorage.clear(); sessionStorage.clear(); window.location.replace(window.location.origin); }} style={{ backgroundColor: '#ef4444', color: '#fff', border: 'none', padding: '12px 0', borderRadius: '8px', fontSize: '16px', fontWeight: '700', cursor: 'pointer', width: '100%', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)' }}>
                Close
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}

export default App;
