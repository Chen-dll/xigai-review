import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  Filter,
  Flame,
  Layers,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  MERGED_CHAPTERS,
  MERGED_DEDUP_STATS,
  MERGED_QUESTION_MAP,
  MERGED_QUESTIONS,
  MERGED_SOURCE_LABELS,
  MergedQuestion,
  MergedQuestionType,
  MergedSourceKey,
  isMergedAnswerCorrect,
} from '../data/mergedXigaiData';
import { useMergedStore } from '../hooks/useMergedStore';

export type MergedSubTab = 'browse' | 'exam' | 'wrong' | 'report';

type SourceFilter = 'all' | 'multiHit' | MergedSourceKey;

interface MergedSession {
  id: string;
  title: string;
  subtitle: string;
  mode: 'practice' | 'recite' | 'exam90';
  questions: MergedQuestion[];
  durationMinutes: number;
  returnTab: MergedSubTab;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatAns(q: MergedQuestion, ans: string[]) {
  if (q.type === 'judge') return ans[0] === 'T' ? '正确（√）' : '错误（×）';
  return ans.join('');
}

function typeLabel(t: MergedQuestionType) {
  if (t === 'single') return '单选题';
  if (t === 'multi') return '多选题';
  return '判断题';
}

function sourceBadgeClass(src: MergedSourceKey) {
  if (src === 'ours') return 'bg-red-50 text-[#991B1B] border-red-200';
  if (src === 'om_core') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
  if (src === 'peer') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

interface MergedXigaiHubProps {
  initialSubTab?: MergedSubTab;
}

export const MergedXigaiHub: React.FC<MergedXigaiHubProps> = ({ initialSubTab = 'browse' }) => {
  const {
    mergedState,
    recordAnswer,
    recordExamAttempt,
    toggleFavorite,
    removeWrong,
    resetProgress,
  } = useMergedStore();

  const [subTab, setSubTab] = useState<MergedSubTab>(initialSubTab);

  // 筛选条件
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | MergedQuestionType>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 90 题全真模考抽题策略
  const [examStrategy, setExamStrategy] = useState<'balanced' | 'unpracticed' | 'hotFirst'>('balanced');

  // 错题/收藏视图切换
  const [bookTab, setBookTab] = useState<'wrong' | 'fav'>('wrong');

  // 去重明细展开开关
  const [showAllDedupRows, setShowAllDedupRows] = useState(false);

  // 当前刷题 / 背题 / 90 题全真模考会话
  const [session, setSession] = useState<MergedSession | null>(null);
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [confirmedMulti, setConfirmedMulti] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [onlyWrongReview, setOnlyWrongReview] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    setSubTab(initialSubTab);
    setSession(null);
  }, [initialSubTab]);

  useEffect(() => {
    if (!session || session.mode !== 'exam90' || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, submitted]);

  const chapterMap = useMemo(
    () => Object.fromEntries(MERGED_CHAPTERS.map((c) => [c.id, c])),
    []
  );

  const filteredQuestions = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    return MERGED_QUESTIONS.filter((q) => {
      if (chapterFilter !== 'all' && q.chapterId !== chapterFilter) return false;
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      if (sourceFilter === 'multiHit' && q.matchedSources.length < 2) return false;
      if (
        sourceFilter !== 'all' &&
        sourceFilter !== 'multiHit' &&
        !q.matchedSources.includes(sourceFilter)
      ) {
        return false;
      }
      if (!kw) return true;
      return (
        q.stem.toLowerCase().includes(kw) ||
        q.explain.toLowerCase().includes(kw) ||
        q.topic.toLowerCase().includes(kw) ||
        q.options.some((o) => o.text.toLowerCase().includes(kw))
      );
    });
  }, [chapterFilter, typeFilter, sourceFilter, searchQuery]);

  const launchSession = (next: MergedSession) => {
    setSession(next);
    setCurIdx(0);
    setAnswers({});
    setConfirmedMulti({});
    setSubmitted(false);
    setOnlyWrongReview(false);
    setElapsedSeconds(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartFiltered = (mode: 'practice' | 'recite', limit?: number, randomOrder = false) => {
    if (filteredQuestions.length === 0) {
      alert('当前筛选条件下暂无题目，请放宽筛选条件。');
      return;
    }
    let list = filteredQuestions;
    if (randomOrder) {
      const practicedSet = new Set(mergedState.practicedIds);
      const unpracticed = shuffle(list.filter((q) => !practicedSet.has(q.id)));
      const practiced = shuffle(list.filter((q) => practicedSet.has(q.id)));
      list = [...unpracticed, ...practiced];
    }
    if (limit) list = list.slice(0, Math.min(limit, list.length));

    launchSession({
      id: `mg-${mode}-${Date.now()}`,
      title: `三库融合去重 · ${randomOrder ? '随机精选' : '按筛顺序'}（${list.length} 题）`,
      subtitle:
        mode === 'recite'
          ? '背题速记模式 · 直接显示答案、来源徽标与详细解析'
          : '即时刷题模式 · 零重复刷题，答错自动入融合错题本',
      mode,
      questions: list,
      durationMinutes: 0,
      returnTab: 'browse',
    });
  };

  const handleStartMultiHit = (mode: 'practice' | 'recite') => {
    const hot = MERGED_QUESTIONS.filter((q) => q.matchedSources.length >= 2);
    launchSession({
      id: `mg-hot-${Date.now()}`,
      title: `🔥 跨库共同命中 · 必考高频母题（${hot.length} 题）`,
      subtitle: '两套或三套题库不约而同共同押中的超级高频考点，考前必刷！',
      mode,
      questions: hot,
      durationMinutes: 0,
      returnTab: 'browse',
    });
  };

  /** 严格按 1月7日真实期末闭卷结构（40单+10多+40判 = 90题 / 100分 / 95分钟）从 1038 去重库抽卷 */
  const handleStartMergedExam90 = () => {
    const practicedSet = new Set(mergedState.practicedIds);

    const pickByType = (t: MergedQuestionType, count: number): MergedQuestion[] => {
      const pool = MERGED_QUESTIONS.filter((q) => q.type === t);
      if (examStrategy === 'unpracticed') {
        const fresh = shuffle(pool.filter((q) => !practicedSet.has(q.id)));
        const old = shuffle(pool.filter((q) => practicedSet.has(q.id)));
        return [...fresh, ...old].slice(0, count);
      }
      if (examStrategy === 'hotFirst') {
        const hot = shuffle(pool.filter((q) => q.matchedSources.length >= 2));
        const rest = shuffle(pool.filter((q) => q.matchedSources.length < 2));
        return [...hot, ...rest].slice(0, count);
      }
      // balanced：按三套来源尽量均衡抽样（本站原声 + 外专业真题 + 本专业同学 + 外专业补充）
      const buckets: MergedSourceKey[] = ['ours', 'om_core', 'peer', 'om_alt'];
      const grouped = Object.fromEntries(
        buckets.map((b) => [b, shuffle(pool.filter((q) => q.primarySource === b))])
      ) as Record<MergedSourceKey, MergedQuestion[]>;
      const picked: MergedQuestion[] = [];
      let round = 0;
      while (picked.length < count) {
        let added = false;
        for (const b of buckets) {
          if (picked.length >= count) break;
          const item = grouped[b][round];
          if (item) {
            picked.push(item);
            added = true;
          }
        }
        if (!added) break;
        round += 1;
      }
      return shuffle(picked);
    };

    const singles = pickByType('single', 40);
    const multis = pickByType('multi', 10);
    const judges = pickByType('judge', 40);

    const stratLabel =
      examStrategy === 'balanced'
        ? '三库均衡抽题'
        : examStrategy === 'unpracticed'
        ? '优先未做新题'
        : '必含跨库高频母题';

    launchSession({
      id: `mg-exam90-${Date.now()}`,
      title: `三库融合 · 90 题全真闭卷模考（${stratLabel}）`,
      subtitle: '严格 1:1 真实期末配比：单选 40×1 + 多选 10×2 + 判断 40×1 = 100 分 · 95 分钟 · 零重复',
      mode: 'exam90',
      questions: [...singles, ...multis, ...judges],
      durationMinutes: 95,
      returnTab: 'exam',
    });
  };

  // 当前题目状态
  const currentQ = session ? session.questions[curIdx] ?? session.questions[0] : null;
  const userAns = currentQ ? answers[currentQ.id] ?? [] : [];
  const isRevealed =
    Boolean(session) &&
    Boolean(currentQ) &&
    (session!.mode === 'recite' ||
      submitted ||
      (session!.mode === 'practice' &&
        (currentQ!.type === 'multi' ? Boolean(confirmedMulti[currentQ!.id]) : userAns.length > 0)));

  const handleSelectOption = (q: MergedQuestion, key: string) => {
    if (!session || session.mode === 'recite' || submitted) return;
    if (session.mode === 'practice' && q.type !== 'multi' && (answers[q.id]?.length ?? 0) > 0) return;
    if (session.mode === 'practice' && q.type === 'multi' && confirmedMulti[q.id]) return;

    setAnswers((prev) => {
      const cur = prev[q.id] ?? [];
      const next =
        q.type === 'multi'
          ? cur.includes(key)
            ? cur.filter((k) => k !== key)
            : [...cur, key].sort()
          : [key];
      if (session.mode === 'practice' && q.type !== 'multi') {
        recordAnswer(q.id, isMergedAnswerCorrect(q, next));
      }
      return { ...prev, [q.id]: next };
    });
  };

  const handleConfirmMulti = (q: MergedQuestion) => {
    const cur = answers[q.id] ?? [];
    if (cur.length === 0) return;
    setConfirmedMulti((prev) => ({ ...prev, [q.id]: true }));
    recordAnswer(q.id, isMergedAnswerCorrect(q, cur));
  };

  const gradeExam90 = (qs: MergedQuestion[], ansMap: Record<string, string[]>) => {
    let singleScore = 0;
    let multiScore = 0;
    let judgeScore = 0;
    let maxScore = 0;
    let correctCount = 0;
    for (const q of qs) {
      const w = q.type === 'multi' ? 2 : 1;
      maxScore += w;
      if (isMergedAnswerCorrect(q, ansMap[q.id])) {
        correctCount += 1;
        if (q.type === 'single') singleScore += 1;
        else if (q.type === 'multi') multiScore += 2;
        else judgeScore += 1;
      }
    }
    return {
      score: singleScore + multiScore + judgeScore,
      maxScore,
      singleScore,
      multiScore,
      judgeScore,
      correctCount,
      totalCount: qs.length,
    };
  };

  const handleSubmitExam90 = () => {
    if (!session) return;
    const answered = session.questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
    const unanswered = session.questions.length - answered;
    if (unanswered > 0) {
      if (!window.confirm(`还有 ${unanswered} 题未作答，确认立即交卷判分吗？`)) return;
    }
    setSubmitted(true);
    const g = gradeExam90(session.questions, answers);
    const results = session.questions.map((q) => ({
      qid: q.id,
      correct: isMergedAnswerCorrect(q, answers[q.id]),
    }));
    recordExamAttempt(
      {
        id: `mg-att-${Date.now()}`,
        title: session.title,
        ...g,
        timestamp: Date.now(),
      },
      results
    );
  };

  const examStat = useMemo(() => {
    if (!session || !submitted) return null;
    return gradeExam90(session.questions, answers);
  }, [session, submitted, answers]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const practicedPct = Math.round((mergedState.practicedIds.length / MERGED_QUESTIONS.length) * 100);

  const wrongQuestions = useMemo(
    () =>
      mergedState.wrongIds
        .map((id) => MERGED_QUESTION_MAP[id])
        .filter((q): q is MergedQuestion => Boolean(q)),
    [mergedState.wrongIds]
  );

  const favQuestions = useMemo(
    () =>
      mergedState.favoriteIds
        .map((id) => MERGED_QUESTION_MAP[id])
        .filter((q): q is MergedQuestion => Boolean(q)),
    [mergedState.favoriteIds]
  );

  return (
    <div className="space-y-5">
      {/* 琥珀暖橙色独立融合专区横幅 */}
      <section className="rounded-2xl border border-amber-300 bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/45 to-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1 text-[11px] font-bold text-white shadow-2xs sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>独立融合专区 · 三库合一智能去重（进度与错题完全独立）</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#1F2329] sm:text-2xl">
              三库融合 · 零重复大总库（{MERGED_DEDUP_STATS.keptTotal} 题精编 · 已去重{' '}
              {MERGED_DEDUP_STATS.droppedTotal} 题）
            </h1>
            <p className="text-xs leading-relaxed text-[#57534E] sm:text-sm">
              将 <strong>本站 380 题 + 本专业同学 185 题 + 外专业 547 题 = 原始 {MERGED_DEDUP_STATS.rawTotal} 题</strong> 做严格去重合并（保留解析最详尽的版本，反向题零误杀），最终凝练为{' '}
              <strong>
                单选 {MERGED_DEDUP_STATS.byType.single} + 多选 {MERGED_DEDUP_STATS.byType.multi} + 判断{' '}
                {MERGED_DEDUP_STATS.byType.judge} = {MERGED_DEDUP_STATS.keptTotal} 题
              </strong>
              ，并额外揪出 <strong>{MERGED_DEDUP_STATS.multiSourceHitCount} 道跨库共同命中的超级高频母题</strong>。
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 rounded-xl border border-amber-200 bg-white/95 p-3.5 shadow-xs lg:w-72">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-950">
              <span>融合大库练习进度</span>
              <span className="font-mono font-bold text-amber-700">
                {mergedState.practicedIds.length} / {MERGED_QUESTIONS.length}（{practicedPct}%）
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full rounded-full bg-amber-600 transition-all"
                style={{ width: `${practicedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                错题 <strong className="text-red-600">{mergedState.wrongIds.length}</strong> · 收藏{' '}
                <strong className="text-amber-700">{mergedState.favoriteIds.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => handleStartMultiHit('practice')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-900 hover:bg-amber-200"
              >
                <Flame className="h-3.5 w-3.5 text-amber-700" />
                刷 {MERGED_DEDUP_STATS.multiSourceHitCount} 母题
              </button>
            </div>
          </div>
        </div>

        {/* 4 个独立子导航 */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-amber-200/70 pt-3.5">
          {[
            { id: 'browse' as MergedSubTab, label: '筛选刷题 & 背题', icon: <Filter className="h-3.5 w-3.5" /> },
            { id: 'exam' as MergedSubTab, label: '90题全真融合模考', icon: <FileCheck2 className="h-3.5 w-3.5" /> },
            {
              id: 'wrong' as MergedSubTab,
              label: `独立错题/收藏 (${mergedState.wrongIds.length})`,
              icon: <Target className="h-3.5 w-3.5" />,
            },
            {
              id: 'report' as MergedSubTab,
              label: `去重报告 (-${MERGED_DEDUP_STATS.droppedTotal}题) & 统计`,
              icon: <BarChart3 className="h-3.5 w-3.5" />,
            },
          ].map((tab) => {
            const active = !session && subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSession(null);
                  setSubTab(tab.id);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-amber-950 ring-1 ring-amber-200 hover:bg-amber-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 正在进行的融合刷题 / 背题 / 90题全真模考 ==================== */}
      {session && currentQ && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-200 bg-white px-4 py-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const back = session.returnTab;
                  setSession(null);
                  setSubTab(back);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#F5F0E8] px-2.5 py-1.5 text-xs font-semibold text-[#44403C] hover:bg-[#E7DFD3]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                返回
              </button>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#1F2329]">{session.title}</div>
                <div className="text-xs text-[#78716C]">{session.subtitle}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {session.mode !== 'exam90' && (
                <div className="flex items-center gap-0.5 rounded-lg bg-amber-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSession({
                        ...session,
                        mode: 'practice',
                        subtitle: '即时刷题模式 · 零重复刷题，答错自动入融合错题本',
                      })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                      session.mode === 'practice'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    做题模式
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSession({
                        ...session,
                        mode: 'recite',
                        subtitle: '背题速记模式 · 直接显示答案、来源徽标与详细解析',
                      })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                      session.mode === 'recite'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    背题模式
                  </button>
                </div>
              )}

              {session.mode === 'exam90' && !submitted && (
                <>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-mono text-xs font-bold text-amber-950">
                    <Clock className="h-3.5 w-3.5" />
                    剩余 {formatClock(Math.max(0, session.durationMinutes * 60 - elapsedSeconds))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSubmitExam90}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    交卷判分
                  </button>
                </>
              )}
            </div>
          </div>

          {submitted && examStat && (
            <div className="rounded-2xl border border-amber-300 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-amber-700">三库融合 90 题全真模考已完成</div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-amber-700">{examStat.score}</span>
                    <span className="text-sm text-[#78716C]">/ {examStat.maxScore} 分</span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      答对 {examStat.correctCount} / {examStat.totalCount} 题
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
                    仅看错题（{examStat.totalCount - examStat.correctCount}题）
                  </label>
                  <button
                    type="button"
                    onClick={handleStartMergedExam90}
                    className="cursor-pointer rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    再抽一套 90 题
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 border-t border-[#F2ECE3] pt-3 text-xs text-[#57534E]">
                <span>单选得分：<strong>{examStat.singleScore}</strong> / 40</span>
                <span>多选得分：<strong>{examStat.multiScore}</strong> / 20</span>
                <span>判断得分：<strong>{examStat.judgeScore}</strong> / 40</span>
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
            <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2ECE3] pb-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-950">
                    {typeLabel(currentQ.type)}
                    {session.mode === 'exam90' && currentQ.type === 'multi' ? ' · 2分' : ''}
                  </span>
                  <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 font-medium text-[#57534E]">
                    {chapterMap[currentQ.chapterId]?.code ?? currentQ.chapterId}
                  </span>
                  {isRevealed && (
                    <span
                      className={`rounded-md border px-2 py-0.5 font-semibold ${sourceBadgeClass(
                        currentQ.primarySource
                      )}`}
                    >
                      {MERGED_SOURCE_LABELS[currentQ.primarySource]}
                    </span>
                  )}
                  {currentQ.matchedSources.length >= 2 && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-red-600 px-2 py-0.5 font-bold text-white">
                      <Flame className="h-3 w-3" />
                      {currentQ.matchedSources.length}库共中
                    </span>
                  )}
                  <span className="font-mono text-[#78716C]">
                    {curIdx + 1} / {session.questions.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorite(currentQ.id)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    mergedState.favoriteIds.includes(currentQ.id)
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-[#FAF8F5] text-[#57534E] hover:bg-amber-50'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      mergedState.favoriteIds.includes(currentQ.id)
                        ? 'fill-amber-500 text-amber-500'
                        : ''
                    }`}
                  />
                  {mergedState.favoriteIds.includes(currentQ.id) ? '已收藏' : '收藏'}
                </button>
              </div>

              <h2 className="mt-4 text-base font-bold leading-relaxed text-[#1F2329] sm:text-lg">
                {curIdx + 1}. {currentQ.stem}
              </h2>

              <div className="mt-4 space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = userAns.includes(opt.key);
                  const isCorrectOpt = currentQ.answer.includes(opt.key);
                  let cls =
                    'border-[#E5DDD2] bg-white text-[#1F2329] hover:border-amber-400 hover:bg-amber-50/40';
                  if (isRevealed) {
                    if (isCorrectOpt) {
                      cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                    } else if (selected && !isCorrectOpt) {
                      cls = 'border-red-400 bg-red-50 text-red-900';
                    } else {
                      cls = 'border-[#EFEAE2] bg-[#FAF8F5] text-[#78716C]';
                    }
                  } else if (selected) {
                    cls = 'border-amber-600 bg-amber-50 text-amber-950 font-semibold ring-1 ring-amber-500';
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
                          isRevealed && isCorrectOpt
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : selected
                            ? 'border-amber-600 bg-amber-600 text-white'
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

              {session.mode === 'practice' && currentQ.type === 'multi' && !isRevealed && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={userAns.length === 0}
                    onClick={() => handleConfirmMulti(currentQ)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    确认提交多选答案
                  </button>
                </div>
              )}

              {isRevealed && (
                <div
                  className={`mt-5 space-y-2 rounded-xl border p-4 text-xs leading-relaxed sm:text-sm ${
                    session.mode === 'recite'
                      ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                      : isMergedAnswerCorrect(currentQ, userAns)
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                      : 'border-red-200 bg-red-50/70 text-red-950'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    {session.mode === 'recite' ? (
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <Eye className="h-4 w-4" />
                        背题速记
                      </span>
                    ) : isMergedAnswerCorrect(currentQ, userAns) ? (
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
                    <span>标准答案：{formatAns(currentQ, currentQ.answer)}</span>
                    {currentQ.topic && (
                      <span className="rounded bg-white/80 px-2 py-0.5 text-xs text-amber-900">
                        考点：{currentQ.topic}
                      </span>
                    )}
                  </div>
                  {currentQ.explain ? (
                    <p>
                      <strong>解析：</strong>
                      {currentQ.explain}
                    </p>
                  ) : (
                    <p className="text-[#57534E]">核对上方绿色高亮正确选项即可（来源：{currentQ.sourceRef}）。</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-[#57534E]">
                    <span>收录来源：</span>
                    {currentQ.matchedSources.map((s) => (
                      <span key={s} className={`rounded border px-1.5 py-0.5 font-semibold ${sourceBadgeClass(s)}`}>
                        {MERGED_SOURCE_LABELS[s]}
                      </span>
                    ))}
                    {currentQ.mergedDuplicateCount > 0 && (
                      <span className="text-amber-800">（已自动合并 {currentQ.mergedDuplicateCount} 道重复题）</span>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-[#F2ECE3] pt-4">
                <button
                  type="button"
                  disabled={curIdx === 0}
                  onClick={() => setCurIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#D6CCC2] bg-white px-3.5 py-2 text-xs font-semibold text-[#44403C] hover:bg-[#FAF8F5] disabled:opacity-40"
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
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
                >
                  下一题
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <aside className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between text-xs text-[#57534E]">
                <span className="font-bold text-[#1F2329]">答题卡</span>
                <span>共 <strong>{session.questions.length}</strong> 题</span>
              </div>
              <div className="grid max-h-[420px] grid-cols-5 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-5">
                {session.questions.map((q, idx) => {
                  const ans = answers[q.id] ?? [];
                  const hasAns = ans.length > 0;
                  const rev =
                    submitted ||
                    (session.mode === 'practice' &&
                      (q.type === 'multi' ? Boolean(confirmedMulti[q.id]) : hasAns));
                  const ok = rev && isMergedAnswerCorrect(q, ans);
                  if (submitted && onlyWrongReview && ok) return null;

                  let cls = 'border-[#E5DDD2] bg-[#FAF8F5] text-[#57534E] hover:border-amber-500';
                  if (rev) {
                    cls = ok
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                      : 'border-red-300 bg-red-50 text-red-700 font-bold';
                  } else if (hasAns) {
                    cls = 'border-amber-600 bg-amber-600 text-white font-bold';
                  }

                  return (
                    <button
                      key={`${q.id}-${idx}`}
                      type="button"
                      onClick={() => setCurIdx(idx)}
                      className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border text-xs transition ${cls} ${
                        idx === curIdx ? 'ring-2 ring-amber-600 ring-offset-1' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ==================== 1. 筛选刷题 & 按章总览 ==================== */}
      {!session && subTab === 'browse' && (
        <div className="space-y-4">
          {/* 多维度筛选 + 快捷启动 */}
          <div className="space-y-3 rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A8A29E]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`搜索 ${MERGED_QUESTIONS.length} 题题干/解析...`}
                  className="w-full rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] py-1.5 pl-9 pr-3 text-xs text-[#1F2329] outline-none focus:border-amber-600"
                />
              </div>

              <select
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                className="rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部章节（{MERGED_QUESTIONS.length} 题）</option>
                {MERGED_CHAPTERS.map((c) => {
                  const cnt = MERGED_QUESTIONS.filter((q) => q.chapterId === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title.slice(0, 14)} ({cnt})
                    </option>
                  );
                })}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | MergedQuestionType)}
                className="rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部题型（{MERGED_QUESTIONS.length} 题）</option>
                <option value="single">仅单选题（{MERGED_DEDUP_STATS.byType.single} 题）</option>
                <option value="multi">仅多选题（{MERGED_DEDUP_STATS.byType.multi} 题）</option>
                <option value="judge">仅判断题（{MERGED_DEDUP_STATS.byType.judge} 题）</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                className="rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1F2329]"
              >
                <option value="all">全部融合来源</option>
                <option value="multiHit">
                  🔥 跨库共同命中母题（{MERGED_DEDUP_STATS.multiSourceHitCount} 题）
                </option>
                <option value="ours">含本站原声</option>
                <option value="om_core">含外专业在线真题</option>
                <option value="peer">含本专业同学库</option>
                <option value="om_alt">含外专业补充题</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2ECE3] pt-3">
              <span className="text-xs text-[#57534E]">
                当前筛选命中 <strong className="font-mono text-amber-700">{filteredQuestions.length}</strong>{' '}
                道零重复题
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleStartFiltered('practice', 20, true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  随机刷 20 题
                </button>
                <button
                  type="button"
                  onClick={() => handleStartFiltered('practice', undefined, false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  <Play className="h-3.5 w-3.5" />
                  顺序刷全部 ({filteredQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleStartFiltered('recite', undefined, false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#D6CCC2] bg-white px-3 py-1.5 text-xs font-semibold text-[#44403C] hover:bg-[#FAF8F5]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  背题模式
                </button>
                <button
                  type="button"
                  onClick={() => handleStartMultiHit('practice')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  <Flame className="h-3.5 w-3.5" />
                  专攻 {MERGED_DEDUP_STATS.multiSourceHitCount} 道跨库母题
                </button>
              </div>
            </div>
          </div>

          {/* 20 章按章融合卡片 */}
          <div className="grid gap-3 md:grid-cols-2">
            {MERGED_CHAPTERS.map((ch) => {
              const chQs = MERGED_QUESTIONS.filter((q) => q.chapterId === ch.id);
              if (chQs.length === 0) return null;
              const practicedSet = new Set(mergedState.practicedIds);
              const done = chQs.filter((q) => practicedSet.has(q.id)).length;
              const hotCnt = chQs.filter((q) => q.matchedSources.length >= 2).length;
              const pct = Math.round((done / chQs.length) * 100);
              const sCnt = chQs.filter((q) => q.type === 'single').length;
              const mCnt = chQs.filter((q) => q.type === 'multi').length;
              const jCnt = chQs.filter((q) => q.type === 'judge').length;

              return (
                <div
                  key={ch.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs transition hover:border-amber-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-amber-700">{ch.code}</span>
                        <h3 className="text-sm font-bold text-[#1F2329]">{ch.title}</h3>
                      </div>
                      <span className="shrink-0 rounded-md bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-900">
                        {chQs.length} 题
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#78716C]">
                      <span>
                        单 {sCnt} · 多 {mCnt} · 判 {jCnt}
                        {hotCnt > 0 ? ` · 🔥共中 ${hotCnt}` : ''}
                      </span>
                      <span>
                        已练 {done}/{chQs.length}（{pct}%）
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                      <div
                        className="h-full rounded-full bg-amber-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        launchSession({
                          id: `mg-ch-${ch.id}-p-${Date.now()}`,
                          title: `三库融合 · ${ch.code} ${ch.title}`,
                          subtitle: `本章零重复精选 ${chQs.length} 题 · 做题即时判分`,
                          mode: 'practice',
                          questions: chQs,
                          durationMinutes: 0,
                          returnTab: 'browse',
                        })
                      }
                      className="cursor-pointer rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      本章刷题
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchSession({
                          id: `mg-ch-${ch.id}-r-${Date.now()}`,
                          title: `三库融合 · ${ch.code} ${ch.title}`,
                          subtitle: `本章零重复精选 ${chQs.length} 题 · 背题模式直看解析`,
                          mode: 'recite',
                          questions: chQs,
                          durationMinutes: 0,
                          returnTab: 'browse',
                        })
                      }
                      className="cursor-pointer rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      本章背题
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 2. 90 题三库融合全真闭卷模考 ==================== */}
      {!session && subTab === 'exam' && (
        <div className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-[#1F2329]">
                三库融合 · 90 题全真闭卷模拟考试（100 分 / 95 分钟）
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                从去重后的 <strong>{MERGED_QUESTIONS.length} 道零重复总题库</strong>中严格按真实期末闭卷结构抽卷：
                <strong>单选 40×1分 + 多选 10×2分（全对得分）+ 判断 40×1分 = 100 分</strong>。考中隐藏来源与解析，交卷统一判分并自动将错题记入融合独立错题本。
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                {
                  id: 'balanced' as const,
                  title: '三库均衡融合（推荐）',
                  desc: '按本站原声、外专业真题、本专业同学库均衡抽题，全面检验抗变式能力',
                },
                {
                  id: 'hotFirst' as const,
                  title: '必含跨库高频母题',
                  desc: `优先编入全部 ${MERGED_DEDUP_STATS.multiSourceHitCount} 道跨库共中母题，其余从总库随机补齐 90 题`,
                },
                {
                  id: 'unpracticed' as const,
                  title: '优先未做新题扫盲',
                  desc: '优先从你尚未练过的题目里抽取 90 题，绝不浪费刷题时间',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExamStrategy(opt.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                    examStrategy === opt.id
                      ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-500'
                      : 'border-[#E5DDD2] bg-[#FAF8F5] hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F2329]">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    <span>{opt.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#57534E]">{opt.desc}</p>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleStartMergedExam90}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-amber-700"
            >
              <Play className="h-4 w-4" />
              立即开始 90 题融合全真模考（95 分钟 / 100 分）
            </button>
          </div>

          {mergedState.examHistory.length > 0 && (
            <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <h3 className="mb-2.5 text-sm font-bold text-[#1F2329]">融合模考历史成绩</h3>
              <div className="divide-y divide-[#F2ECE3] text-xs">
                {mergedState.examHistory.slice(0, 8).map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-medium text-[#1F2329]">{h.title}</span>
                    <span className="font-mono font-bold text-amber-700">
                      {h.score}/{h.maxScore}分（单{h.singleScore} 多{h.multiScore} 判{h.judgeScore}）
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3. 独立错题本 & 收藏夹 ==================== */}
      {!session && subTab === 'wrong' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBookTab('wrong')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  bookTab === 'wrong' ? 'bg-amber-600 text-white' : 'bg-[#FAF8F5] text-[#57534E]'
                }`}
              >
                融合错题本 ({wrongQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setBookTab('fav')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  bookTab === 'fav' ? 'bg-amber-600 text-white' : 'bg-[#FAF8F5] text-[#57534E]'
                }`}
              >
                融合收藏夹 ({favQuestions.length})
              </button>
            </div>

            <button
              type="button"
              disabled={(bookTab === 'wrong' ? wrongQuestions : favQuestions).length === 0}
              onClick={() => {
                const list = bookTab === 'wrong' ? wrongQuestions : favQuestions;
                launchSession({
                  id: `mg-${bookTab}-${Date.now()}`,
                  title:
                    bookTab === 'wrong'
                      ? `融合库错题重练（${list.length} 题）`
                      : `融合库收藏专项（${list.length} 题）`,
                  subtitle: bookTab === 'wrong' ? '答对自动移出错题本' : '集中攻克已收藏题目',
                  mode: 'practice',
                  questions: list,
                  durationMinutes: 0,
                  returnTab: 'wrong',
                });
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              一键重练 ({(bookTab === 'wrong' ? wrongQuestions : favQuestions).length})
            </button>
          </div>

          {(bookTab === 'wrong' ? wrongQuestions : favQuestions).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6CCC2] bg-white p-10 text-center text-sm text-[#78716C]">
              融合专区的{bookTab === 'wrong' ? '错题本' : '收藏夹'}暂无记录。
            </div>
          ) : (
            <div className="space-y-3">
              {(bookTab === 'wrong' ? wrongQuestions : favQuestions).map((q) => (
                <div key={q.id} className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                        {typeLabel(q.type)}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-semibold ${sourceBadgeClass(
                          q.primarySource
                        )}`}
                      >
                        {MERGED_SOURCE_LABELS[q.primarySource]}
                      </span>
                      <span className="text-[#78716C]">{chapterMap[q.chapterId]?.code}</span>
                    </div>
                    {bookTab === 'wrong' ? (
                      <button
                        type="button"
                        onClick={() => removeWrong(q.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FAF8F5] px-2 py-1 text-xs text-[#57534E] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        移出
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleFavorite(q.id)}
                        className="cursor-pointer rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900"
                      >
                        取消收藏
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#1F2329]">{q.stem}</p>
                  <p className="mt-2 rounded-lg bg-[#FAF8F5] p-2.5 text-xs leading-relaxed text-[#44403C]">
                    <strong className="text-amber-800">答案 {formatAns(q, q.answer)}：</strong>
                    {q.explain || '对照正确答案巩固记忆。'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. 去重明细报告 & 构成统计 ==================== */}
      {!session && subTab === 'report' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">三库原始总量</div>
              <div className="mt-1 text-xl font-extrabold text-[#1F2329]">
                {MERGED_DEDUP_STATS.rawTotal} 题
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">智能去重剔除</div>
              <div className="mt-1 text-xl font-extrabold text-red-600">
                - {MERGED_DEDUP_STATS.droppedTotal} 题
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">零重复精编保留</div>
              <div className="mt-1 text-xl font-extrabold text-amber-700">
                {MERGED_DEDUP_STATS.keptTotal} 题
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">跨库共同命中母题</div>
              <div className="mt-1 text-xl font-extrabold text-[#B91C1C]">
                {MERGED_DEDUP_STATS.multiSourceHitCount} 题
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#1F2329]">
                <Layers className="h-4 w-4 text-amber-600" />
                各来源留存构成（优先保留解析最全版本）
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('确认清空融合专区的练习记录与错题本吗？（不影响其他三库）')) {
                    resetProgress();
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D6CCC2] px-2.5 py-1 text-xs text-[#57534E] hover:bg-red-50 hover:text-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                清空融合库进度
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(['ours', 'om_core', 'peer', 'om_alt'] as MergedSourceKey[]).map((src) => {
                const raw = MERGED_DEDUP_STATS.rawBySource[src];
                const kept = MERGED_DEDUP_STATS.byPrimarySource[src];
                return (
                  <div key={src} className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs">
                    <span className={`inline-block rounded border px-2 py-0.5 font-bold ${sourceBadgeClass(src)}`}>
                      {MERGED_SOURCE_LABELS[src]}
                    </span>
                    <div className="mt-2 font-mono text-sm font-extrabold text-[#1F2329]">
                      保留 {kept} <span className="text-xs font-normal text-[#78716C]">/ 原 {raw} 题</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#78716C]">
                      折叠重复 {raw - kept} 题
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 透明去重对照表 */}
          <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1F2329]">
                智能去重合并透明清单（共剔除 {MERGED_DEDUP_STATS.samples.length} 道重复/高度雷同题）
              </h3>
              <button
                type="button"
                onClick={() => setShowAllDedupRows((v) => !v)}
                className="cursor-pointer rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                {showAllDedupRows
                  ? '收起清单 ▲'
                  : `展开全部 ${MERGED_DEDUP_STATS.samples.length} 条去重对照 ▼`}
              </button>
            </div>
            <div className="space-y-2">
              {(showAllDedupRows
                ? MERGED_DEDUP_STATS.samples
                : MERGED_DEDUP_STATS.samples.slice(0, 8)
              ).map((pair, idx) => (
                <div
                  key={`${pair.keptId}-${idx}`}
                  className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-mono font-bold text-[#78716C]">#{idx + 1}</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                      保留 · {MERGED_SOURCE_LABELS[pair.keptSource]}
                    </span>
                    <span className="rounded bg-red-100 px-1.5 py-0.5 font-bold text-red-700">
                      剔除 · {MERGED_SOURCE_LABELS[pair.droppedSource]}
                    </span>
                    <span className="text-[#78716C]">{pair.reason}</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#1F2329]">保留：{pair.keptStem}</p>
                  <p className="mt-0.5 text-[#78716C] line-through">剔除：{pair.droppedStem}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
