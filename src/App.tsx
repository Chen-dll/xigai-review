import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  Flame,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Mic,
  Target,
  Upload,
  Users,
} from 'lucide-react';
import { ALL_PAPERS, generateRandomExam } from './data';
import { MERGED_DEDUP_STATS } from './data/mergedXigaiData';
import { OTHER_MAJOR_ALL_QUESTIONS } from './data/otherMajorXigaiData';
import { PEER_QUESTIONS } from './data/peerXigaiData';
import { Dashboard } from './components/Dashboard';
import { ExamWorkspace } from './components/ExamWorkspace';
import { KnowledgeHub, KnowledgeTab } from './components/KnowledgeHub';
import { MergedSubTab, MergedXigaiHub } from './components/MergedXigaiHub';
import { OtherMajorSubTab, OtherMajorXigaiHub } from './components/OtherMajorXigaiHub';
import { PeerSubTab, PeerXigaiHub } from './components/PeerXigaiHub';
import { TeacherFocus, TeacherSubTab } from './components/TeacherFocus';
import { WrongBook } from './components/WrongBook';
import { useStudyStore } from './hooks/useStudyStore';
import { ExamPaper } from './types/exam';

type PageTab = 'dashboard' | 'teacher' | 'exam' | 'knowledge' | 'wrong' | 'ext';
type ExtZone = 'merged' | 'peer' | 'otherMajor';

export default function App() {
  const {
    state,
    recordAttempt,
    recordSingleWrong,
    toggleWrongMastered,
    removeWrong,
    toggleBookmark,
    toggleKnowledgeMastered,
    toggleTeacherNoteChecked,
    exportBackup,
    importBackup,
  } = useStudyStore();

  const [page, setPage] = useState<PageTab>('dashboard');
  const [activePaper, setActivePaper] = useState<ExamPaper>(ALL_PAPERS[0]);
  const [examMode, setExamMode] = useState<'exam' | 'practice'>('exam');
  const [examSessionKey, setExamSessionKey] = useState(1);
  const [teacherSubTab, setTeacherSubTab] = useState<TeacherSubTab>('pages');
  const [extZone, setExtZone] = useState<ExtZone>('merged');
  const [mergedSubTab, setMergedSubTab] = useState<MergedSubTab>('browse');
  const [peerSubTab, setPeerSubTab] = useState<PeerSubTab>('practice');
  const [otherMajorSubTab, setOtherMajorSubTab] = useState<OtherMajorSubTab>('home');
  const [knowledgeTab, setKnowledgeTab] = useState<KnowledgeTab>('chapters');
  const [focusKpId, setFocusKpId] = useState<number | null>(null);
  const [knowledgeReturnPage, setKnowledgeReturnPage] = useState<'exam' | 'wrong' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeWrongCount = Object.values(state.wrongBook).filter((w) => !w.mastered).length;

  const startPaper = (paper: ExamPaper, mode: 'exam' | 'practice') => {
    setActivePaper(paper);
    setExamMode(mode);
    setExamSessionKey((k) => k + 1);
    setKnowledgeReturnPage(null);
    setPage('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startRandom = (mode: 'exam' | 'practice') => {
    startPaper(generateRandomExam(), mode);
  };

  const goTeacher = (subTab: TeacherSubTab = 'pages') => {
    setTeacherSubTab(subTab);
    setPage('teacher');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goMerged = (subTab: MergedSubTab = 'browse') => {
    setExtZone('merged');
    setMergedSubTab(subTab);
    setPage('ext');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goPeer = (subTab: PeerSubTab = 'practice') => {
    setExtZone('peer');
    setPeerSubTab(subTab);
    setPage('ext');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goOtherMajor = (subTab: OtherMajorSubTab = 'home') => {
    setExtZone('otherMajor');
    setOtherMajorSubTab(subTab);
    setPage('ext');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToKnowledge = (kpId: number, fromPage: 'exam' | 'wrong') => {
    setFocusKpId(kpId);
    setKnowledgeTab('chapters');
    setKnowledgeReturnPage(fromPage);
    setPage('knowledge');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importBackup(String(reader.result));
        alert('习概学习进度与错题本导入成功！');
      } catch {
        alert('备份文件格式无效，请检查后重试。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const navItems: {
    id: PageTab;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
    badge?: number;
    tone?: 'red' | 'amber';
  }[] = [
    { id: 'dashboard', label: '复习总览', mobileLabel: '总览', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'teacher', label: '老师重点', mobileLabel: '重点', icon: <Mic className="h-4 w-4" />, tone: 'red' },
    { id: 'exam', label: '模拟考场', mobileLabel: '考场', icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: 'knowledge', label: '知识库', mobileLabel: '知识', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'wrong', label: '错题本', mobileLabel: '错题', icon: <Target className="h-4 w-4" />, badge: activeWrongCount },
    { id: 'ext', label: '扩展题库', mobileLabel: '扩展库', icon: <Layers className="h-4 w-4" />, tone: 'amber' },
  ];

  const handleSelectNav = (id: PageTab) => {
    if (id !== 'knowledge') {
      setKnowledgeReturnPage(null);
    }
    setPage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2329]">
      {/* 顶部固定导航（手机端精简不裁切，桌面端完整 5 栏导航） */}
      <header className="sticky top-0 z-40 border-b border-[#E7DFD3] bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3">
          <button
            onClick={() => handleSelectNav('dashboard')}
            className="flex min-w-0 shrink-0 cursor-pointer items-center gap-2 text-left sm:gap-2.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#B91C1C] text-white shadow-xs sm:h-9 sm:w-9">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-tight text-[#1F2329]">
                习概期末复习系统
              </div>
              <div className="hidden truncate text-[11px] text-[#78716C] xl:block">
                {ALL_PAPERS.length} 套90题卷 · 四大独立专区
              </div>
              <div className="truncate text-[10px] text-[#78716C] md:hidden">
                1月7日闭卷 · 科目涂 0 · 四区隔离
              </div>
            </div>
          </button>

          {/* 桌面端顶部 6 栏导航 */}
          <nav className="hidden shrink-0 items-center gap-0.5 rounded-xl bg-[#F3EEE6] p-1 md:flex xl:gap-1">
            {navItems.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectNav(item.id)}
                  className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition lg:px-3 xl:text-sm ${
                    active
                      ? item.tone === 'red'
                        ? 'bg-[#B91C1C] text-white shadow-2xs'
                        : item.tone === 'amber'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-white text-[#1F2329] shadow-2xs'
                      : item.tone === 'red'
                      ? 'text-[#991B1B] hover:bg-[#FEE2E2]/70'
                      : item.tone === 'amber'
                      ? 'text-amber-900 hover:bg-amber-100/80'
                      : 'text-[#57534E] hover:text-[#1F2329]'
                  }`}
                >
                  {item.icon}
                  <span className="whitespace-nowrap">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-[#B91C1C] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* 备份导入导出 */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={exportBackup}
              title="导出学习进度与错题本 JSON"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DDD2] bg-white px-2 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5] xl:px-2.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">导出</span>
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              title="导入备份 JSON"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DDD2] bg-white px-2 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5] xl:px-2.5"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">导入</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      </header>

      {/* 主内容容器 */}
      <main
        className={`mx-auto max-w-6xl px-3.5 py-4 sm:px-4 sm:py-8 ${
          page === 'exam' ? 'pb-24 lg:pb-8' : 'pb-24 md:pb-8'
        }`}
      >
        {page === 'dashboard' && (
          <Dashboard
            store={state}
            onStartPaper={startPaper}
            onStartRandom={startRandom}
            onGoTeacher={goTeacher}
            onGoMerged={goMerged}
            onGoPeer={goPeer}
            onGoOtherMajor={goOtherMajor}
            onGoKnowledge={(t = 'chapters') => {
              setFocusKpId(null);
              setKnowledgeReturnPage(null);
              setKnowledgeTab(t);
              setPage('knowledge');
            }}
            onGoWrongBook={() => setPage('wrong')}
          />
        )}

        {page === 'teacher' && (
          <TeacherFocus
            initialSubTab={teacherSubTab}
            checkedNoteIds={state.checkedTeacherNoteIds}
            onToggleNoteChecked={toggleTeacherNoteChecked}
            onStartPaper={startPaper}
          />
        )}

        {/* 考场容器常驻保活：切走查资料或点返回后，做题进度、当前题号与已选答案完全保留 */}
        <div className={page === 'exam' ? 'block' : 'hidden'}>
          <ExamWorkspace
            key={examSessionKey}
            paper={activePaper}
            mode={examMode}
            isActive={page === 'exam'}
            bookmarks={state.bookmarks}
            masteredKnowledgeIds={state.masteredKnowledgeIds}
            onToggleBookmark={toggleBookmark}
            onToggleKnowledgeMastered={toggleKnowledgeMastered}
            onFinishExam={recordAttempt}
            onRecordPracticeWrong={recordSingleWrong}
            onSwitchPaper={startPaper}
            onSwitchRandom={startRandom}
            onExit={() => setPage('dashboard')}
            onJumpToKnowledge={(kpId) => jumpToKnowledge(kpId, 'exam')}
          />
        </div>

        {page === 'knowledge' && (
          <KnowledgeHub
            initialTab={knowledgeTab}
            focusKnowledgeId={focusKpId}
            masteredIds={state.masteredKnowledgeIds}
            returnLabel={
              knowledgeReturnPage === 'exam'
                ? '返回继续刷题'
                : knowledgeReturnPage === 'wrong'
                ? '返回错题本'
                : null
            }
            onReturn={
              knowledgeReturnPage
                ? () => {
                    const target = knowledgeReturnPage;
                    setKnowledgeReturnPage(null);
                    setPage(target);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                : undefined
            }
            onToggleMastered={toggleKnowledgeMastered}
            onGoTeacher={goTeacher}
          />
        )}

        {page === 'wrong' && (
          <WrongBook
            store={state}
            onStartWrongPractice={(paper) => startPaper(paper, 'practice')}
            onToggleMastered={toggleWrongMastered}
            onRemoveWrong={removeWrong}
            onToggleBookmark={toggleBookmark}
            onJumpToKnowledge={(kpId) => jumpToKnowledge(kpId, 'wrong')}
          />
        )}

        {/* 扩展独立题库容器：三大各自完全独立、互不混杂的扩展专区 */}
        <div className={page === 'ext' ? 'space-y-4 block' : 'hidden'}>
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#E7DFD3] bg-white p-2 shadow-xs sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setExtZone('merged')}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition ${
                extZone === 'merged'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-amber-950 hover:bg-amber-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold sm:text-sm">三库融合去重</div>
                  <div className={`text-[10px] ${extZone === 'merged' ? 'text-amber-100' : 'text-[#78716C]'}`}>
                    去重 -{MERGED_DEDUP_STATS.droppedTotal} 题 · 独立专区
                  </div>
                </div>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  extZone === 'merged' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {MERGED_DEDUP_STATS.keptTotal}题
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExtZone('peer')}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition ${
                extZone === 'peer'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-emerald-950 hover:bg-emerald-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold sm:text-sm">本专业同学库</div>
                  <div className={`text-[10px] ${extZone === 'peer' ? 'text-emerald-100' : 'text-[#78716C]'}`}>
                    79组考点 · 独立专区
                  </div>
                </div>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  extZone === 'peer' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {PEER_QUESTIONS.length}题
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExtZone('otherMajor')}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition ${
                extZone === 'otherMajor'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-indigo-950 hover:bg-indigo-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold sm:text-sm">外专业真题库</div>
                  <div className={`text-[10px] ${extZone === 'otherMajor' ? 'text-indigo-100' : 'text-[#78716C]'}`}>
                    在线真题384+补163 · 独立
                  </div>
                </div>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  extZone === 'otherMajor' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-900'
                }`}
              >
                {OTHER_MAJOR_ALL_QUESTIONS.length}题
              </span>
            </button>
          </div>

          <div className={extZone === 'merged' ? 'block' : 'hidden'}>
            <MergedXigaiHub initialSubTab={mergedSubTab} />
          </div>
          <div className={extZone === 'peer' ? 'block' : 'hidden'}>
            <PeerXigaiHub initialSubTab={peerSubTab} />
          </div>
          <div className={extZone === 'otherMajor' ? 'block' : 'hidden'}>
            <OtherMajorXigaiHub initialSubTab={otherMajorSubTab} />
          </div>
        </div>
      </main>

      {/* 手机端底部固定 6 格原生 TabBar */}
      {page !== 'exam' && (
        <nav
          aria-label="移动端主导航"
          className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-[#E7DFD3] bg-[#FFFDF9]/95 px-0.5 pt-1.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md md:hidden"
        >
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectNav(item.id)}
                className={`relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  active
                    ? item.tone === 'red'
                      ? 'bg-[#FEF2F2] text-[#B91C1C]'
                      : item.tone === 'amber'
                      ? 'bg-amber-50 text-amber-700'
                      : 'text-[#1E3A5F]'
                    : item.tone === 'red'
                    ? 'text-[#991B1B]'
                    : item.tone === 'amber'
                    ? 'text-amber-800'
                    : 'text-[#78716C]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 rounded-full bg-[#B91C1C] px-1 text-[9px] font-bold leading-4 text-white">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </span>
                <span className="leading-tight">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
