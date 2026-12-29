import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  ListOrdered,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Shuffle,
  Star,
  Target,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  PEER_CHAPTERS,
  PEER_POINT_MAP,
  PEER_POINTS,
  PEER_QUESTION_MAP,
  PEER_QUESTIONS,
  PeerQuestion,
  PeerQuestionType,
  isPeerAnswerCorrect,
} from '../data/peerXigaiData';
import { usePeerStore } from '../hooks/usePeerStore';

export type PeerSubTab = 'practice' | 'sequential' | 'points' | 'wrong' | 'favorites';

type TypeFilter = 'all' | 'single' | 'multi' | 'judge' | 'single_judge';

interface PracticeSession {
  id: string;
  title: string;
  subtitle: string;
  mode: 'drill' | 'quiz20' | 'exam90';
  questions: PeerQuestion[];
  durationMinutes: number;
  returnToTab?: PeerSubTab;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatPeerAns(q: PeerQuestion, ans: string[]) {
  if (q.type === 'judge') {
    return ans[0] === 'T' ? '正确（√）' : '错误（×）';
  }
  return ans.join('');
}

function typeLabel(t: PeerQuestionType) {
  if (t === 'single') return '单选题';
  if (t === 'multi') return '多选题';
  return '判断题';
}

interface PeerXigaiHubProps {
  initialSubTab?: PeerSubTab;
}

export const PeerXigaiHub: React.FC<PeerXigaiHubProps> = ({ initialSubTab = 'practice' }) => {
  const {
    peerState,
    recordQuestionResult,
    recordQuizAttempt,
    saveSeqAnswer,
    setSeqCursor,
    resetSeqProgress,
    toggleFavorite,
    removeWrong,
  } = usePeerStore();

  const [subTab, setSubTab] = useState<PeerSubTab>(initialSubTab);
  const [showProgressModal, setShowProgressModal] = useState(false);

  // 刷题筛选配置
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [preferUnpracticed, setPreferUnpracticed] = useState(true);

  // 当前刷题/测验会话
  const [session, setSession] = useState<PracticeSession>(() => {
    const initQs = shuffle(PEER_QUESTIONS).slice(0, 20);
    return {
      id: 'init-drill',
      title: '习概综合练习（随机 20 题）',
      subtitle: '仅练同学整理教材标记内容 · 优先推送未练题',
      mode: 'drill',
      questions: initQs,
      durationMinutes: 0,
    };
  });
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [confirmedMulti, setConfirmedMulti] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [onlyWrongReview, setOnlyWrongReview] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // 全库顺刷状态
  const [seqMultiConfirmed, setSeqMultiConfirmed] = useState<Record<string, boolean>>({});
  const [seqRangeStart, setSeqRangeStart] = useState(0);

  // 考点速查状态
  const [pointChapterFilter, setPointChapterFilter] = useState<number | 'all'>('all');
  const [pointQuery, setPointQuery] = useState('');
  const [maskPointSummary, setMaskPointSummary] = useState(false);
  const [revealedPointIds, setRevealedPointIds] = useState<Record<number, boolean>>({});

  // 错题本 / 收藏夹筛选
  const [wrongChapterFilter, setWrongChapterFilter] = useState<number | 'all'>('all');
  const [wrongTypeFilter, setWrongTypeFilter] = useState<TypeFilter>('all');
  const [favChapterFilter, setFavChapterFilter] = useState<number | 'all'>('all');
  const [favTypeFilter, setFavTypeFilter] = useState<TypeFilter>('all');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setRevealedPointIds({});
  }, [maskPointSummary]);

  // 测验/模考倒计时
  const isTimedMode = session.mode === 'quiz20' || session.mode === 'exam90';
  useEffect(() => {
    if (subTab !== 'practice' || !isTimedMode || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [subTab, isTimedMode, submitted]);

  const filterQuestions = (
    source: PeerQuestion[],
    ch: number | 'all',
    tf: TypeFilter
  ): PeerQuestion[] => {
    return source.filter((q) => {
      if (ch !== 'all' && q.chapterIndex !== ch) return false;
      if (tf === 'single' && q.type !== 'single') return false;
      if (tf === 'multi' && q.type !== 'multi') return false;
      if (tf === 'judge' && q.type !== 'judge') return false;
      if (tf === 'single_judge' && q.type === 'multi') return false;
      return true;
    });
  };

  const launchSession = (nextSession: PracticeSession) => {
    setSession(nextSession);
    setCurIdx(0);
    setAnswers({});
    setConfirmedMulti({});
    setSubmitted(false);
    setOnlyWrongReview(false);
    setElapsedSeconds(0);
    setSubTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** 按筛选条件组题（每组最多 20 题） */
  const handleComposeDrill = (
    ch: number | 'all' = chapterFilter,
    tf: TypeFilter = typeFilter,
    useRandom = preferUnpracticed
  ) => {
    const pool = filterQuestions(PEER_QUESTIONS, ch, tf);
    if (pool.length === 0) {
      alert('当前筛选条件下暂无题目，请切换章节或题型。');
      return;
    }
    let picked: PeerQuestion[];
    if (useRandom) {
      const unpracticed = shuffle(pool.filter((q) => !peerState.practicedIds.includes(q.id)));
      const practiced = shuffle(pool.filter((q) => peerState.practicedIds.includes(q.id)));
      picked = [...unpracticed, ...practiced].slice(0, 20);
    } else {
      picked = pool.slice(0, 20);
    }
    const chName = ch === 'all' ? '全书 15 章' : PEER_CHAPTERS[ch].shortLabel;
    launchSession({
      id: `drill-${Date.now()}`,
      title: `同学题库分类练习 · ${chName}（${picked.length} 题）`,
      subtitle: useRandom ? '随机组题（优先推送未练题）· 即选即看解析' : '按原题号顺序练习 · 即选即看解析',
      mode: 'drill',
      questions: picked,
      durationMinutes: 0,
    });
  };

  /** 还原同学原站：20 题模拟小测（每题 1 分，多选全对得分） */
  const handleStartQuiz20 = () => {
    const pool = filterQuestions(PEER_QUESTIONS, chapterFilter, typeFilter);
    const source = pool.length >= 5 ? pool : PEER_QUESTIONS;
    const picked = shuffle(source).slice(0, Math.min(20, source.length));
    launchSession({
      id: `quiz20-${Date.now()}`,
      title: `同学题库随堂测验（${picked.length} 题）`,
      subtitle: '交卷后统一判分 · 每题 1 分 · 多选题须全部选对',
      mode: 'quiz20',
      questions: picked,
      durationMinutes: 20,
    });
  };

  /** 严格按真实闭卷结构（40单+10多+40判=90题/100分/95分钟）从同学 185 题库独立抽卷 */
  const handleStartExam90 = () => {
    const singles = shuffle(PEER_QUESTIONS.filter((q) => q.type === 'single')).slice(0, 40);
    const multis = shuffle(PEER_QUESTIONS.filter((q) => q.type === 'multi')).slice(0, 10);
    const judges = shuffle(PEER_QUESTIONS.filter((q) => q.type === 'judge')).slice(0, 40);
    launchSession({
      id: `exam90-${Date.now()}`,
      title: '同学题库 · 90 题全真闭卷模考（100 分）',
      subtitle: '从同学 185 题库独立抽取：单选 40×1 + 多选 10×2 + 判断 40×1 = 100 分 · 95 分钟',
      mode: 'exam90',
      questions: [...singles, ...multis, ...judges],
      durationMinutes: 95,
    });
  };

  /** 练此考点联动 */
  const handlePracticePoint = (pointId: number) => {
    const pt = PEER_POINT_MAP[pointId];
    const qs = PEER_QUESTIONS.filter((q) => q.pointId === pointId);
    if (!pt || qs.length === 0) return;
    launchSession({
      id: `pt-${pointId}-${Date.now()}`,
      title: `考点专项练习 · #${pt.id} ${pt.title}`,
      subtitle: `${PEER_CHAPTERS[pt.chapterIndex].shortLabel} · 教材 P${pt.page} · 共 ${qs.length} 题`,
      mode: 'drill',
      questions: qs,
      durationMinutes: 0,
      returnToTab: 'points',
    });
  };

  // 当前题目状态计算
  const currentQ = session.questions[curIdx] ?? session.questions[0];
  const currentUserAns = currentQ ? answers[currentQ.id] ?? [] : [];
  const isDrillRevealed =
    session.mode === 'drill' &&
    currentQ &&
    (currentQ.type === 'multi'
      ? Boolean(confirmedMulti[currentQ.id])
      : currentUserAns.length > 0);
  const showSolution = submitted || isDrillRevealed;

  const answeredCount = useMemo(
    () => session.questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length,
    [session.questions, answers]
  );

  const handleSelectOption = (q: PeerQuestion, optKey: string) => {
    if (submitted) return;
    if (session.mode === 'drill' && q.type !== 'multi' && (answers[q.id]?.length ?? 0) > 0) return;
    if (session.mode === 'drill' && q.type === 'multi' && confirmedMulti[q.id]) return;

    setAnswers((prev) => {
      const cur = prev[q.id] ?? [];
      const next =
        q.type === 'multi'
          ? cur.includes(optKey)
            ? cur.filter((k) => k !== optKey)
            : [...cur, optKey].sort()
          : [optKey];
      if (session.mode === 'drill' && q.type !== 'multi') {
        recordQuestionResult(q.id, isPeerAnswerCorrect(q, next));
      }
      return { ...prev, [q.id]: next };
    });
  };

  const handleConfirmDrillMulti = (q: PeerQuestion) => {
    const cur = answers[q.id] ?? [];
    if (cur.length === 0) return;
    setConfirmedMulti((prev) => ({ ...prev, [q.id]: true }));
    recordQuestionResult(q.id, isPeerAnswerCorrect(q, cur));
  };

  const calcScore = (qs: PeerQuestion[], ansMap: Record<string, string[]>, mode: PracticeSession['mode']) => {
    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let singleScore = 0;
    let multiScore = 0;
    let judgeScore = 0;

    for (const q of qs) {
      const weight = mode === 'exam90' && q.type === 'multi' ? 2 : 1;
      maxScore += weight;
      if (isPeerAnswerCorrect(q, ansMap[q.id])) {
        correctCount += 1;
        score += weight;
        if (q.type === 'single') singleScore += weight;
        else if (q.type === 'multi') multiScore += weight;
        else judgeScore += weight;
      }
    }
    return { score, maxScore, correctCount, totalCount: qs.length, singleScore, multiScore, judgeScore };
  };

  const handleSubmitTimedQuiz = () => {
    const unanswered = session.questions.length - answeredCount;
    if (unanswered > 0) {
      const ok = window.confirm(`还有 ${unanswered} 题未作答，确认立即交卷判分吗？`);
      if (!ok) return;
    }
    setSubmitted(true);
    const stat = calcScore(session.questions, answers, session.mode);
    const results = session.questions.map((q) => ({
      qid: q.id,
      correct: isPeerAnswerCorrect(q, answers[q.id]),
    }));
    recordQuizAttempt(
      {
        id: `pq-${Date.now()}`,
        title: session.title,
        score: stat.score,
        maxScore: stat.maxScore,
        correctCount: stat.correctCount,
        totalCount: stat.totalCount,
        timestamp: Date.now(),
      },
      results
    );
  };

  const quizResult = useMemo(() => {
    if (!submitted) return null;
    return calcScore(session.questions, answers, session.mode);
  }, [submitted, session, answers]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ================= 全库顺刷逻辑 (1-185) =================
  const seqQ = PEER_QUESTIONS[peerState.seqCursor] ?? PEER_QUESTIONS[0];
  const seqUserAns = peerState.seqAnswers[seqQ.id] ?? [];
  const isSeqRevealed =
    seqQ.type === 'multi'
      ? Boolean(seqMultiConfirmed[seqQ.id]) ||
        (seqUserAns.length > 0 && peerState.practicedIds.includes(seqQ.id))
      : seqUserAns.length > 0;

  // 若用户在全库顺刷选了多选，先用本地临时草稿，点确认后再写入 seqAnswers
  const [seqMultiDraft, setSeqMultiDraft] = useState<Record<string, string[]>>({});
  const activeSeqAns = seqQ.type === 'multi' && !isSeqRevealed ? seqMultiDraft[seqQ.id] ?? [] : seqUserAns;

  const handleSeqSelect = (q: PeerQuestion, optKey: string) => {
    if (isSeqRevealed) return;
    if (q.type === 'multi') {
      setSeqMultiDraft((prev) => {
        const cur = prev[q.id] ?? [];
        const next = cur.includes(optKey) ? cur.filter((k) => k !== optKey) : [...cur, optKey].sort();
        return { ...prev, [q.id]: next };
      });
    } else {
      const next = [optKey];
      saveSeqAnswer(q.id, next, isPeerAnswerCorrect(q, next));
    }
  };

  const handleSeqConfirmMulti = (q: PeerQuestion) => {
    const draft = seqMultiDraft[q.id] ?? [];
    if (draft.length === 0) return;
    setSeqMultiConfirmed((prev) => ({ ...prev, [q.id]: true }));
    saveSeqAnswer(q.id, draft, isPeerAnswerCorrect(q, draft));
  };

  const seqAnsweredCount = Object.keys(peerState.seqAnswers).length;
  const firstUnansweredSeqIdx = useMemo(
    () => PEER_QUESTIONS.findIndex((q) => !peerState.seqAnswers[q.id]),
    [peerState.seqAnswers]
  );

  const jumpSeqTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(PEER_QUESTIONS.length - 1, idx));
    setSeqCursor(clamped);
    setSeqRangeStart(Math.floor(clamped / 20) * 20);
  };

  // ================= 考点速查过滤 =================
  const filteredPoints = useMemo(() => {
    const kw = pointQuery.trim().toLowerCase();
    return PEER_POINTS.filter((pt) => {
      if (pointChapterFilter !== 'all' && pt.chapterIndex !== pointChapterFilter) return false;
      if (!kw) return true;
      return (
        pt.title.toLowerCase().includes(kw) ||
        pt.summary.toLowerCase().includes(kw) ||
        pt.detail.toLowerCase().includes(kw) ||
        pt.page.toLowerCase().includes(kw) ||
        PEER_CHAPTERS[pt.chapterIndex].fullTitle.toLowerCase().includes(kw)
      );
    });
  }, [pointChapterFilter, pointQuery]);

  // 统计每个考点对应题数
  const pointQuestionCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const q of PEER_QUESTIONS) {
      map[q.pointId] = (map[q.pointId] ?? 0) + 1;
    }
    return map;
  }, []);

  // 错题本 / 收藏夹列表
  const wrongList = useMemo(() => {
    const qs = peerState.wrongIds
      .map((id) => PEER_QUESTION_MAP[id])
      .filter((q): q is PeerQuestion => Boolean(q));
    return filterQuestions(qs, wrongChapterFilter, wrongTypeFilter);
  }, [peerState.wrongIds, wrongChapterFilter, wrongTypeFilter]);

  const favList = useMemo(() => {
    const qs = peerState.favoriteIds
      .map((id) => PEER_QUESTION_MAP[id])
      .filter((q): q is PeerQuestion => Boolean(q));
    return filterQuestions(qs, favChapterFilter, favTypeFilter);
  }, [peerState.favoriteIds, favChapterFilter, favTypeFilter]);

  // 各章已练进度
  const chapterProgress = useMemo(() => {
    const practicedSet = new Set(peerState.practicedIds);
    return PEER_CHAPTERS.map((ch) => {
      const chQs = PEER_QUESTIONS.filter((q) => q.chapterIndex === ch.index);
      const done = chQs.filter((q) => practicedSet.has(q.id)).length;
      return { chapter: ch, done, total: chQs.length };
    });
  }, [peerState.practicedIds]);

  const practicedPct = Math.round((peerState.practicedIds.length / PEER_QUESTIONS.length) * 100);

  return (
    <div className="space-y-5">
      {/* 独立专区顶部识别横幅（翠绿色主题，与本站朱红/藏青体系清晰隔离） */}
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#F2FBF7] via-[#F7FCF9] to-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white shadow-2xs sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>独立专区 · 同学整理 185 题（与本站完全隔离）</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#1F2329] sm:text-2xl">
              同学整理 · 习概期末研习专区（185 题 · 79 组标记考点）
            </h1>
            <p className="text-xs leading-relaxed text-[#4B5563] sm:text-sm">
              完整收录同学整理的 <strong>导论至第十四章</strong> 教材标记内容：
              <strong>单选 79 题 + 多选 27 题 + 判断 79 题 = 185 题</strong> 与 <strong>79 组标记考点</strong>。
              本专区的已练进度、错题本、收藏夹、全库顺刷与模拟测验全部<strong>独立存储</strong>，绝不污染你原本的老师重点与 4 套全真卷进度。
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 rounded-xl border border-emerald-200/80 bg-white/95 p-3.5 shadow-xs lg:w-72">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>同学题库练习进度</span>
              <span className="font-mono font-bold text-emerald-700">
                {peerState.practicedIds.length} / {PEER_QUESTIONS.length}（{practicedPct}%）
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${practicedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-[#57534E]">
                错题 <strong className="text-red-600">{peerState.wrongIds.length}</strong> · 收藏{' '}
                <strong className="text-amber-600">{peerState.favoriteIds.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowProgressModal(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                分章进度
              </button>
            </div>
          </div>
        </div>

        {/* 5 个独立功能子导航 */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-emerald-100 pt-3.5">
          {[
            { id: 'practice' as PeerSubTab, label: '刷题 & 模考', icon: <Play className="h-3.5 w-3.5" /> },
            {
              id: 'sequential' as PeerSubTab,
              label: `全库顺刷 (${seqAnsweredCount}/185)`,
              icon: <ListOrdered className="h-3.5 w-3.5" />,
            },
            {
              id: 'points' as PeerSubTab,
              label: `考点速查 (${PEER_POINTS.length}组)`,
              icon: <BookMarked className="h-3.5 w-3.5" />,
            },
            {
              id: 'wrong' as PeerSubTab,
              label: `错题本 (${peerState.wrongIds.length})`,
              icon: <Target className="h-3.5 w-3.5" />,
            },
            {
              id: 'favorites' as PeerSubTab,
              label: `收藏夹 (${peerState.favoriteIds.length})`,
              icon: <Star className="h-3.5 w-3.5" />,
            },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white text-emerald-950 ring-1 ring-emerald-200 hover:bg-emerald-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 1. 刷题 & 模考视图 ==================== */}
      {subTab === 'practice' && (
        <div className="space-y-4">
          {/* 顶部筛选 + 组题 / 20题小测 / 90题全真模考控制栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={chapterFilter}
                onChange={(e) =>
                  setChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部章节（15章 · 185题）</option>
                {PEER_CHAPTERS.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.fullTitle}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部题型（185题）</option>
                <option value="single">仅单选题（79题）</option>
                <option value="multi">仅多选题（27题）</option>
                <option value="judge">仅判断题（79题）</option>
                <option value="single_judge">单选 + 判断（158题）</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#57534E]">
                <input
                  type="checkbox"
                  checked={preferUnpracticed}
                  onChange={(e) => setPreferUnpracticed(e.target.checked)}
                  className="accent-emerald-700"
                />
                随机优先未练
              </label>

              <button
                type="button"
                onClick={() => handleComposeDrill(chapterFilter, typeFilter, preferUnpracticed)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Shuffle className="h-3.5 w-3.5" />
                重新组题 (20题)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartQuiz20}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                20题随堂测验
              </button>
              <button
                type="button"
                onClick={handleStartExam90}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#152B47]"
              >
                <Clock className="h-3.5 w-3.5" />
                90题全真模考 (100分)
              </button>
            </div>
          </div>

          {/* 当前会话信息栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-200/80 bg-[#F9FDFB] px-4 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#1F2329]">{session.title}</span>
                {session.returnToTab && (
                  <button
                    type="button"
                    onClick={() => setSubTab(session.returnToTab!)}
                    className="cursor-pointer rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-200"
                  >
                    ← 返回原列表
                  </button>
                )}
              </div>
              <p className="text-xs text-[#57534E]">{session.subtitle}</p>
            </div>

            <div className="flex items-center gap-2.5">
              {isTimedMode && !submitted && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 font-mono text-xs font-bold text-emerald-900">
                  <Clock className="h-3.5 w-3.5" />
                  剩余 {formatClock(Math.max(0, session.durationMinutes * 60 - elapsedSeconds))}
                </div>
              )}
              {isTimedMode && !submitted && (
                <button
                  type="button"
                  onClick={handleSubmitTimedQuiz}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  交卷判分
                </button>
              )}
            </div>
          </div>

          {/* 交卷成绩汇总面板 */}
          {submitted && quizResult && (
            <div className="rounded-2xl border border-emerald-300 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-emerald-700">同学题库测验已完成</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-emerald-700">
                      {quizResult.score}
                    </span>
                    <span className="text-sm text-[#78716C]">/ {quizResult.maxScore} 分</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      答对 {quizResult.correctCount} / {quizResult.totalCount} 题（
                      {Math.round((quizResult.correctCount / quizResult.totalCount) * 100)}%）
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 font-semibold text-red-700">
                    <input
                      type="checkbox"
                      checked={onlyWrongReview}
                      onChange={(e) => setOnlyWrongReview(e.target.checked)}
                      className="accent-red-600"
                    />
                    仅看错题（{quizResult.totalCount - quizResult.correctCount}题）
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      session.mode === 'exam90' ? handleStartExam90() : handleStartQuiz20()
                    }
                    className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    再考一套
                  </button>
                </div>
              </div>
              {session.mode === 'exam90' && (
                <div className="mt-3 flex flex-wrap gap-3 border-t border-[#F2ECE3] pt-3 text-xs text-[#57534E]">
                  <span>单选题得分：<strong>{quizResult.singleScore}</strong> / 40</span>
                  <span>多选题得分：<strong>{quizResult.multiScore}</strong> / 20</span>
                  <span>判断题得分：<strong>{quizResult.judgeScore}</strong> / 40</span>
                </div>
              )}
            </div>
          )}

          {/* 主答题区 + 右侧答题卡 */}
          {currentQ && (
            <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
              {/* 题目主卡 */}
              <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2ECE3] pb-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                      {typeLabel(currentQ.type)}
                      {session.mode === 'exam90' && currentQ.type === 'multi' ? ' · 2分' : ''}
                    </span>
                    <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 font-medium text-[#57534E]">
                      {PEER_CHAPTERS[currentQ.chapterIndex].shortLabel} · P{currentQ.page}
                    </span>
                    <span className="font-mono text-[#78716C]">
                      原题 #{currentQ.num} · {curIdx + 1} / {session.questions.length}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(currentQ.id)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      peerState.favoriteIds.includes(currentQ.id)
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#FAF8F5] text-[#57534E] hover:bg-amber-50'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        peerState.favoriteIds.includes(currentQ.id) ? 'fill-amber-500 text-amber-500' : ''
                      }`}
                    />
                    {peerState.favoriteIds.includes(currentQ.id) ? '已收藏' : '收藏'}
                  </button>
                </div>

                <h2 className="mt-4 text-base font-bold leading-relaxed text-[#1F2329] sm:text-lg">
                  {curIdx + 1}. {currentQ.stem}
                </h2>

                <div className="mt-4 space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const selected = currentUserAns.includes(opt.key);
                    const isCorrectOpt = currentQ.answer.includes(opt.key);
                    let cls =
                      'border-[#E5DDD2] bg-white text-[#1F2329] hover:border-emerald-400 hover:bg-emerald-50/40';
                    if (showSolution) {
                      if (isCorrectOpt) {
                        cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                      } else if (selected && !isCorrectOpt) {
                        cls = 'border-red-400 bg-red-50 text-red-900';
                      } else {
                        cls = 'border-[#EFEAE2] bg-[#FAF8F5] text-[#78716C]';
                      }
                    } else if (selected) {
                      cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-500';
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectOption(currentQ, opt.key)}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${cls}`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                            selected
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-[#D6CCC2] bg-[#FAF8F5] text-[#57534E]'
                          }`}
                        >
                          {opt.key === 'T' ? '√' : opt.key === 'F' ? '×' : opt.key}
                        </span>
                        <span className="leading-relaxed">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 多选题练习模式提交确认按钮 */}
                {session.mode === 'drill' && currentQ.type === 'multi' && !showSolution && (
                  <div className="mt-4">
                    <button
                      type="button"
                      disabled={currentUserAns.length === 0}
                      onClick={() => handleConfirmDrillMulti(currentQ)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      确认提交多选答案
                    </button>
                  </div>
                )}

                {/* 解析与关联标记考点 */}
                {showSolution && (
                  <div
                    className={`mt-5 space-y-2 rounded-xl border p-4 text-xs leading-relaxed sm:text-sm ${
                      isPeerAnswerCorrect(currentQ, currentUserAns)
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                        : 'border-red-200 bg-red-50/70 text-red-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 font-bold">
                      {isPeerAnswerCorrect(currentQ, currentUserAns) ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          回答正确
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <XCircle className="h-4 w-4" />
                          回答错误
                        </span>
                      )}
                      <span>标准答案：{formatPeerAns(currentQ, currentQ.answer)}</span>
                      {currentUserAns.length > 0 && (
                        <span className="font-normal text-[#57534E]">
                          （你的作答：{formatPeerAns(currentQ, currentUserAns)}）
                        </span>
                      )}
                    </div>
                    <p>
                      <strong>解析（P{currentQ.page}）：</strong>
                      {currentQ.explanation}
                    </p>
                    {PEER_POINT_MAP[currentQ.pointId] && (
                      <div className="rounded-lg bg-white/80 px-3 py-2 text-xs text-[#374151]">
                        <strong className="text-emerald-800">
                          关联标记考点 #{currentQ.pointId} · {PEER_POINT_MAP[currentQ.pointId].title}：
                        </strong>
                        {PEER_POINT_MAP[currentQ.pointId].summary}
                      </div>
                    )}
                  </div>
                )}

                {/* 上一题 / 下一题 */}
                <div className="mt-5 flex items-center justify-between border-t border-[#F2ECE3] pt-4">
                  <button
                    type="button"
                    disabled={curIdx === 0}
                    onClick={() => setCurIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#D6CCC2] bg-white px-3.5 py-2 text-xs font-semibold text-[#44403C] hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一题
                  </button>
                  <span className="font-mono text-xs text-[#78716C]">
                    {curIdx + 1} / {session.questions.length}
                  </span>
                  <button
                    type="button"
                    disabled={curIdx >= session.questions.length - 1}
                    onClick={() => setCurIdx((i) => Math.min(session.questions.length - 1, i + 1))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    下一题
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 右侧本组答题卡 */}
              <aside className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between text-xs text-[#57534E]">
                  <span className="font-bold text-[#1F2329]">本组答题卡</span>
                  <span>
                    已答 <strong>{answeredCount}</strong> / {session.questions.length}
                  </span>
                </div>
                <div className="grid max-h-[420px] grid-cols-5 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-5">
                  {session.questions.map((q, idx) => {
                    const ans = answers[q.id] ?? [];
                    const hasAns = ans.length > 0;
                    const qRevealed =
                      submitted ||
                      (session.mode === 'drill' &&
                        (q.type === 'multi' ? Boolean(confirmedMulti[q.id]) : hasAns));
                    const isRight = qRevealed && isPeerAnswerCorrect(q, ans);
                    if (submitted && onlyWrongReview && isRight) return null;

                    let cls = 'border-[#E5DDD2] bg-[#FAF8F5] text-[#57534E] hover:border-emerald-500';
                    if (qRevealed) {
                      cls = isRight
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                        : 'border-red-300 bg-red-50 text-red-700 font-bold';
                    } else if (hasAns) {
                      cls = 'border-emerald-700 bg-emerald-700 text-white font-bold';
                    }

                    return (
                      <button
                        key={`${q.id}-${idx}`}
                        type="button"
                        onClick={() => setCurIdx(idx)}
                        className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border text-xs transition ${cls} ${
                          idx === curIdx ? 'ring-2 ring-emerald-700 ring-offset-1' : ''
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. 全库顺刷 (1-185 题) ==================== */}
      {subTab === 'sequential' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => jumpSeqTo(firstUnansweredSeqIdx >= 0 ? firstUnansweredSeqIdx : 0)}
                className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                {firstUnansweredSeqIdx >= 0
                  ? `跳到首道未答 · 第 ${firstUnansweredSeqIdx + 1} 题`
                  : '已全部刷完 · 回到第 1 题'}
              </button>

              <select
                value={seqRangeStart}
                onChange={(e) => {
                  const start = Number(e.target.value);
                  setSeqRangeStart(start);
                  setSeqCursor(start);
                }}
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                {[0, 20, 40, 60, 80, 100, 120, 140, 160, 180].map((start) => (
                  <option key={start} value={start}>
                    第 {start + 1}–{Math.min(start + 20, PEER_QUESTIONS.length)} 题
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('确定清空「全库顺刷 1–185」的作答记录并从第 1 题重刷吗？')) {
                  resetSeqProgress();
                  setSeqMultiConfirmed({});
                  setSeqMultiDraft({});
                  setSeqRangeStart(0);
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D6CCC2] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534E] hover:bg-[#FAF8F5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              从头重刷
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
            <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2ECE3] pb-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                    {typeLabel(seqQ.type)}
                  </span>
                  <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 font-medium text-[#57534E]">
                    {PEER_CHAPTERS[seqQ.chapterIndex].shortLabel} · P{seqQ.page}
                  </span>
                  <span className="font-mono text-[#78716C]">
                    全库第 {seqQ.num} / {PEER_QUESTIONS.length} 题
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavorite(seqQ.id)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    peerState.favoriteIds.includes(seqQ.id)
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-[#FAF8F5] text-[#57534E] hover:bg-amber-50'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      peerState.favoriteIds.includes(seqQ.id) ? 'fill-amber-500 text-amber-500' : ''
                    }`}
                  />
                  {peerState.favoriteIds.includes(seqQ.id) ? '已收藏' : '收藏'}
                </button>
              </div>

              <h2 className="mt-4 text-base font-bold leading-relaxed text-[#1F2329] sm:text-lg">
                #{seqQ.num}. {seqQ.stem}
              </h2>

              <div className="mt-4 space-y-2.5">
                {seqQ.options.map((opt) => {
                  const selected = activeSeqAns.includes(opt.key);
                  const isCorrectOpt = seqQ.answer.includes(opt.key);
                  let cls =
                    'border-[#E5DDD2] bg-white text-[#1F2329] hover:border-emerald-400 hover:bg-emerald-50/40';
                  if (isSeqRevealed) {
                    if (isCorrectOpt) {
                      cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                    } else if (selected && !isCorrectOpt) {
                      cls = 'border-red-400 bg-red-50 text-red-900';
                    } else {
                      cls = 'border-[#EFEAE2] bg-[#FAF8F5] text-[#78716C]';
                    }
                  } else if (selected) {
                    cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-500';
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSeqSelect(seqQ, opt.key)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${cls}`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          selected
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-[#D6CCC2] bg-[#FAF8F5] text-[#57534E]'
                        }`}
                      >
                        {opt.key === 'T' ? '√' : opt.key === 'F' ? '×' : opt.key}
                      </span>
                      <span className="leading-relaxed">{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {seqQ.type === 'multi' && !isSeqRevealed && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={activeSeqAns.length === 0}
                    onClick={() => handleSeqConfirmMulti(seqQ)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    确认提交多选答案
                  </button>
                </div>
              )}

              {isSeqRevealed && (
                <div
                  className={`mt-5 space-y-2 rounded-xl border p-4 text-xs leading-relaxed sm:text-sm ${
                    isPeerAnswerCorrect(seqQ, seqUserAns)
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                      : 'border-red-200 bg-red-50/70 text-red-950'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    {isPeerAnswerCorrect(seqQ, seqUserAns) ? (
                      <span className="text-emerald-700">✓ 回答正确</span>
                    ) : (
                      <span className="text-red-700">✗ 回答错误</span>
                    )}
                    <span>标准答案：{formatPeerAns(seqQ, seqQ.answer)}</span>
                  </div>
                  <p>
                    <strong>解析（P{seqQ.page}）：</strong>
                    {seqQ.explanation}
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-[#F2ECE3] pt-4">
                <button
                  type="button"
                  disabled={peerState.seqCursor === 0}
                  onClick={() => jumpSeqTo(peerState.seqCursor - 1)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#D6CCC2] bg-white px-3.5 py-2 text-xs font-semibold text-[#44403C] hover:bg-[#FAF8F5] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一题
                </button>
                <span className="font-mono text-xs text-[#78716C]">
                  #{peerState.seqCursor + 1} / {PEER_QUESTIONS.length}
                </span>
                <button
                  type="button"
                  disabled={peerState.seqCursor >= PEER_QUESTIONS.length - 1}
                  onClick={() => jumpSeqTo(peerState.seqCursor + 1)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
                >
                  下一题
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 当前 20 题区间进度卡 */}
            <aside className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between text-xs text-[#57534E]">
                <span className="font-bold text-[#1F2329]">
                  第 {seqRangeStart + 1}–{Math.min(seqRangeStart + 20, PEER_QUESTIONS.length)} 题
                </span>
                <span>总进度 {seqAnsweredCount}/185</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PEER_QUESTIONS.slice(seqRangeStart, seqRangeStart + 20).map((q, offset) => {
                  const idx = seqRangeStart + offset;
                  const ans = peerState.seqAnswers[q.id];
                  let cls = 'border-[#E5DDD2] bg-[#FAF8F5] text-[#57534E] hover:border-emerald-500';
                  if (ans && ans.length > 0) {
                    cls = isPeerAnswerCorrect(q, ans)
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                      : 'border-red-300 bg-red-50 text-red-700 font-bold';
                  }
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setSeqCursor(idx)}
                      className={`flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs transition ${cls} ${
                        idx === peerState.seqCursor ? 'ring-2 ring-emerald-700 ring-offset-1' : ''
                      }`}
                    >
                      {q.num}
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ==================== 3. 考点速查 (79 组标记考点) ==================== */}
      {subTab === 'points' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A8A29E]" />
                <input
                  type="text"
                  value={pointQuery}
                  onChange={(e) => setPointQuery(e.target.value)}
                  placeholder="搜索考点标题、结论、教材页码（如 P24）..."
                  className="w-full rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] py-1.5 pl-9 pr-3 text-xs text-[#1F2329] outline-none focus:border-emerald-600"
                />
              </div>

              <select
                value={pointChapterFilter}
                onChange={(e) =>
                  setPointChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部章节（79 组考点）</option>
                {PEER_CHAPTERS.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.fullTitle}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setMaskPointSummary((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                maskPointSummary
                  ? 'bg-emerald-700 text-white'
                  : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              {maskPointSummary ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {maskPointSummary ? '退出遮盖背诵' : '遮盖结论自测'}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredPoints.map((pt) => {
              const hidden = maskPointSummary && !revealedPointIds[pt.id];
              const qCount = pointQuestionCounts[pt.id] ?? 0;
              return (
                <article
                  key={pt.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs transition hover:border-emerald-300"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-emerald-700 px-2 py-0.5 font-mono font-bold text-white">
                          P{pt.page}
                        </span>
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">
                          #{pt.id} · {PEER_CHAPTERS[pt.chapterIndex].shortLabel}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-2.5 text-sm font-bold text-[#1F2329] sm:text-base">{pt.title}</h3>

                    <div
                      onClick={() => {
                        if (maskPointSummary) {
                          setRevealedPointIds((prev) => ({ ...prev, [pt.id]: !prev[pt.id] }));
                        }
                      }}
                      className={`mt-2 rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed sm:text-sm ${
                        hidden
                          ? 'cursor-pointer border-dashed border-emerald-400 bg-emerald-50/70 text-emerald-700'
                          : 'border-emerald-100 bg-emerald-50/50 text-emerald-950'
                      }`}
                    >
                      {hidden ? '点击揭晓核心结论...' : pt.summary}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{pt.detail}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#F2ECE3] pt-2.5">
                    <span className="text-[11px] text-[#78716C]">
                      {PEER_CHAPTERS[pt.chapterIndex].title}
                    </span>
                    {qCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handlePracticePoint(pt.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Play className="h-3 w-3" />
                        练此考点 ({qCount}题)
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 4. 独立错题本 ==================== */}
      {subTab === 'wrong' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={wrongChapterFilter}
                onChange={(e) =>
                  setWrongChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
              >
                <option value="all">全部章节</option>
                {PEER_CHAPTERS.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
              <select
                value={wrongTypeFilter}
                onChange={(e) => setWrongTypeFilter(e.target.value as TypeFilter)}
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
              >
                <option value="all">全部题型</option>
                <option value="single">单选题</option>
                <option value="multi">多选题</option>
                <option value="judge">判断题</option>
              </select>
            </div>
            <button
              type="button"
              disabled={wrongList.length === 0}
              onClick={() =>
                launchSession({
                  id: `peer-wrong-${Date.now()}`,
                  title: `同学库错题重练（${wrongList.length} 题）`,
                  subtitle: '答对后自动移出同学库错题本',
                  mode: 'drill',
                  questions: wrongList,
                  durationMinutes: 0,
                  returnToTab: 'wrong',
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              重练当前错题 ({wrongList.length}题)
            </button>
          </div>

          {wrongList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6CCC2] bg-white p-10 text-center text-sm text-[#78716C]">
              同学题库错题本暂无记录，刷题做错会自动收录到这里（重练答对即自动移出）。
            </div>
          ) : (
            <div className="space-y-3">
              {wrongList.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-red-200/70 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-red-50 px-2 py-0.5 font-bold text-red-700">
                        {typeLabel(q.type)}
                      </span>
                      <span className="text-[#78716C]">
                        #{q.num} · {PEER_CHAPTERS[q.chapterIndex].shortLabel} · P{q.page}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeWrong(q.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FAF8F5] px-2 py-1 text-xs text-[#57534E] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      移出
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#1F2329]">{q.stem}</p>
                  <div className="mt-2 space-y-1 text-xs text-[#57534E]">
                    {q.options.map((o) => (
                      <div
                        key={o.key}
                        className={q.answer.includes(o.key) ? 'font-bold text-emerald-700' : ''}
                      >
                        {o.key === 'T' ? '√' : o.key === 'F' ? '×' : `${o.key}.`} {o.text}
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 rounded-lg bg-[#FAF8F5] p-2.5 text-xs leading-relaxed text-[#44403C]">
                    <strong className="text-emerald-800">
                      答案 {formatPeerAns(q, q.answer)}：
                    </strong>
                    {q.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== 5. 独立收藏夹 ==================== */}
      {subTab === 'favorites' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={favChapterFilter}
                onChange={(e) =>
                  setFavChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
              >
                <option value="all">全部章节</option>
                {PEER_CHAPTERS.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
              <select
                value={favTypeFilter}
                onChange={(e) => setFavTypeFilter(e.target.value as TypeFilter)}
                className="rounded-lg border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
              >
                <option value="all">全部题型</option>
                <option value="single">单选题</option>
                <option value="multi">多选题</option>
                <option value="judge">判断题</option>
              </select>
            </div>
            <button
              type="button"
              disabled={favList.length === 0}
              onClick={() =>
                launchSession({
                  id: `peer-fav-${Date.now()}`,
                  title: `同学库收藏夹专项重刷（${favList.length} 题）`,
                  subtitle: '集中攻克已收藏题目',
                  mode: 'drill',
                  questions: favList,
                  durationMinutes: 0,
                  returnToTab: 'favorites',
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              组题重刷收藏 ({favList.length}题)
            </button>
          </div>

          {favList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6CCC2] bg-white p-10 text-center text-sm text-[#78716C]">
              收藏夹暂无题目，刷题时点击右上角「收藏」即可保存重点难题。
            </div>
          ) : (
            <div className="space-y-3">
              {favList.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                        {typeLabel(q.type)}
                      </span>
                      <span className="text-[#78716C]">
                        #{q.num} · {PEER_CHAPTERS[q.chapterIndex].shortLabel} · P{q.page}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(q.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      取消收藏
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#1F2329]">{q.stem}</p>
                  <p className="mt-2 rounded-lg bg-[#FAF8F5] p-2.5 text-xs leading-relaxed text-[#44403C]">
                    <strong className="text-emerald-800">
                      答案 {formatPeerAns(q, q.answer)}：
                    </strong>
                    {q.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 分章进度弹窗 */}
      {showProgressModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setShowProgressModal(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEAE2] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1F2329]">同学题库 · 分章练习进度</h3>
                <p className="text-xs text-[#78716C]">
                  总计已练 {peerState.practicedIds.length} / {PEER_QUESTIONS.length} 题
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProgressModal(false)}
                className="cursor-pointer rounded-lg p-1 text-[#78716C] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {chapterProgress.map(({ chapter, done, total }) => {
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <div key={chapter.index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1F2329]">{chapter.fullTitle}</span>
                      <span className="font-mono text-[#57534E]">
                        {done} / {total}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {peerState.quizHistory.length > 0 && (
              <div className="mt-4 border-t border-[#EFEAE2] pt-3">
                <div className="mb-2 text-xs font-bold text-[#1F2329]">最近同学库测验记录</div>
                <div className="space-y-1.5 text-xs">
                  {peerState.quizHistory.slice(0, 5).map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-[#57534E]">
                      <span className="truncate pr-2">{h.title}</span>
                      <span className="shrink-0 font-mono font-bold text-emerald-700">
                        {h.score}/{h.maxScore}分
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
