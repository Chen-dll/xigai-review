import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  Layers,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  StickyNote,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  OTHER_MAJOR_BANKS,
  OTHER_MAJOR_QUESTION_MAP,
  OTHER_MAJOR_SECTIONS,
  OtherMajorBankId,
  OtherMajorQuestion,
  getOtherMajorBankQuestions,
  isOtherMajorAnswerCorrect,
} from '../data/otherMajorXigaiData';
import { useOtherMajorStore } from '../hooks/useOtherMajorStore';

export type OtherMajorSubTab = 'home' | 'examConfig' | 'wrong' | 'stats';

interface ActiveStudySession {
  id: string;
  title: string;
  subtitle: string;
  mode: 'practice' | 'recite' | 'exam';
  questions: OtherMajorQuestion[];
  durationMinutes: number; // 0 = 不限时
  returnTab: OtherMajorSubTab;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface OtherMajorXigaiHubProps {
  initialSubTab?: OtherMajorSubTab;
}

export const OtherMajorXigaiHub: React.FC<OtherMajorXigaiHubProps> = ({
  initialSubTab = 'home',
}) => {
  const {
    omState,
    recordAnswer,
    recordExamAttempt,
    toggleFavorite,
    removeWrong,
    saveNote,
    clearBankProgress,
  } = useOtherMajorStore();

  const [bank, setBank] = useState<OtherMajorBankId>('core');
  const [subTab, setSubTab] = useState<OtherMajorSubTab>(initialSubTab);
  const [searchQuery, setSearchQuery] = useState('');

  // 正在进行的做题 / 背题 / 模考会话（null 时显示对应列表页）
  const [session, setSession] = useState<ActiveStudySession | null>(null);
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [confirmedMulti, setConfirmedMulti] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [onlyWrongReview, setOnlyWrongReview] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [showNoteEditor, setShowNoteEditor] = useState(false);

  // 模拟考试配置项（还原原站全部选项）
  const [examCount, setExamCount] = useState<20 | 30 | 50 | 'all'>(30);
  const [examMinutes, setExamMinutes] = useState<15 | 30 | 60 | 0>(30);
  const [examScope, setExamScope] = useState<'all' | 'unanswered' | 'wrong'>('all');

  // 错题/收藏/笔记子筛选
  const [notebookKind, setNotebookKind] = useState<'wrong' | 'fav' | 'note'>('wrong');

  useEffect(() => {
    setSubTab(initialSubTab);
    setSession(null);
  }, [initialSubTab]);

  // 倒计时器（仅限时模拟考试启用）
  useEffect(() => {
    if (!session || session.mode !== 'exam' || session.durationMinutes <= 0 || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, submitted]);

  const bankQuestions = useMemo(() => getOtherMajorBankQuestions(bank), [bank]);
  const bankSections = OTHER_MAJOR_SECTIONS[bank];
  const bankPrefix = `om-${bank}-`;

  // 当前子库统计数据
  const bankMetrics = useMemo(() => {
    let answered = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;
    let mastered = 0;
    for (const q of bankQuestions) {
      const st = omState.stats[q.id];
      if (st && st.attempts > 0) {
        answered += 1;
        totalAttempts += st.attempts;
        totalCorrect += st.correct;
        if (st.streak >= 2) mastered += 1;
      }
    }
    const wrongCount = omState.wrongIds.filter((id) => id.startsWith(bankPrefix)).length;
    const favCount = omState.favoriteIds.filter((id) => id.startsWith(bankPrefix)).length;
    const noteCount = Object.keys(omState.notes).filter((id) => id.startsWith(bankPrefix)).length;
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
    return { answered, mastered, wrongCount, favCount, noteCount, accuracy };
  }, [bankQuestions, omState, bankPrefix]);

  // 全局搜索结果
  const searchResults = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    if (!kw) return [];
    return bankQuestions
      .filter(
        (q) =>
          q.stem.toLowerCase().includes(kw) ||
          q.topic.toLowerCase().includes(kw) ||
          q.explain.toLowerCase().includes(kw) ||
          q.secTitle.toLowerCase().includes(kw)
      )
      .slice(0, 40);
  }, [bankQuestions, searchQuery]);

  // 启动会话
  const launchSession = (next: ActiveStudySession) => {
    setSession(next);
    setCurIdx(0);
    setAnswers({});
    setConfirmedMulti({});
    setSubmitted(false);
    setOnlyWrongReview(false);
    setElapsedSeconds(0);
    setShowNoteEditor(false);
    const firstQ = next.questions[0];
    setNoteDraft(firstQ ? omState.notes[firstQ.id] ?? '' : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 切题时同步当前题笔记草稿
  const currentQ = session ? session.questions[curIdx] ?? session.questions[0] : null;
  useEffect(() => {
    if (currentQ) {
      setNoteDraft(omState.notes[currentQ.id] ?? '');
      setShowNoteEditor(false);
    }
  }, [currentQ?.id, omState.notes]);

  const handleQuickPractice = (kind: 'random20' | 'shuffleAll' | 'smart') => {
    let qs: OtherMajorQuestion[];
    let title = '';
    let subtitle = '';
    if (kind === 'random20') {
      qs = shuffle(bankQuestions).slice(0, 20);
      title = `${OTHER_MAJOR_BANKS[bank].name} · 随机 20 题`;
      subtitle = '即选即判 · 随时可切为背题模式';
    } else if (kind === 'shuffleAll') {
      qs = shuffle(bankQuestions);
      title = `${OTHER_MAJOR_BANKS[bank].name} · 全部乱序（${qs.length} 题）`;
      subtitle = '打乱章节顺序全库混刷，克服位置记忆';
    } else {
      const wrongSet = new Set(omState.wrongIds);
      const wrongs = shuffle(bankQuestions.filter((q) => wrongSet.has(q.id)));
      const unanswered = shuffle(bankQuestions.filter((q) => !wrongSet.has(q.id) && !omState.stats[q.id]));
      const rest = shuffle(
        bankQuestions.filter((q) => !wrongSet.has(q.id) && Boolean(omState.stats[q.id]))
      );
      qs = [...wrongs, ...unanswered, ...rest].slice(0, 25);
      title = `${OTHER_MAJOR_BANKS[bank].name} · 智能复习（${qs.length} 题）`;
      subtitle = '优先安排待攻克错题与未做新题';
    }
    launchSession({
      id: `om-${kind}-${Date.now()}`,
      title,
      subtitle,
      mode: 'practice',
      questions: qs,
      durationMinutes: 0,
      returnTab: 'home',
    });
  };

  const handleStartSection = (sec: number, mode: 'practice' | 'recite') => {
    const secInfo = bankSections.find((s) => s.sec === sec);
    const qs = bankQuestions.filter((q) => q.sec === sec);
    if (!secInfo || qs.length === 0) return;
    launchSession({
      id: `om-sec-${sec}-${mode}-${Date.now()}`,
      title: secInfo.title,
      subtitle:
        mode === 'recite'
          ? `背题速记模式（共 ${qs.length} 题 · 直接显示答案、考点与解析）`
          : `按章练习模式（共 ${qs.length} 题 · 做题即时判分）`,
      mode,
      questions: qs,
      durationMinutes: 0,
      returnTab: 'home',
    });
  };

  const handleStartConfiguredExam = (preset4010 = false) => {
    if (preset4010) {
      const singles = shuffle(bankQuestions.filter((q) => q.type === 'single')).slice(0, 40);
      const multis = shuffle(bankQuestions.filter((q) => q.type === 'multi')).slice(0, 10);
      const combined = [...singles, ...multis];
      launchSession({
        id: `om-exam-4010-${Date.now()}`,
        title: `${OTHER_MAJOR_BANKS[bank].name} · 40单+10多选择题模拟卷`,
        subtitle: `贴近期末选择题配比：单选 ${singles.length}×1分 + 多选 ${multis.length}×2分 = ${
          singles.length + multis.length * 2
        } 分 · 60 分钟`,
        mode: 'exam',
        questions: combined,
        durationMinutes: 60,
        returnTab: 'examConfig',
      });
      return;
    }

    const wrongSet = new Set(omState.wrongIds);
    let pool = bankQuestions;
    if (examScope === 'unanswered') {
      pool = bankQuestions.filter((q) => !omState.stats[q.id]);
    } else if (examScope === 'wrong') {
      pool = bankQuestions.filter((q) => wrongSet.has(q.id));
    }
    if (pool.length === 0) {
      alert('当前范围暂无题目，请将范围改为「全部」后再试。');
      return;
    }
    const picked = examCount === 'all' ? shuffle(pool) : shuffle(pool).slice(0, Math.min(examCount, pool.length));
    launchSession({
      id: `om-exam-${Date.now()}`,
      title: `${OTHER_MAJOR_BANKS[bank].name} · 模拟考试（${picked.length} 题）`,
      subtitle: `${examMinutes > 0 ? `限时 ${examMinutes} 分钟` : '不限时'} · 交卷统一判分，未作答按错题计入错题本`,
      mode: 'exam',
      questions: picked,
      durationMinutes: examMinutes,
      returnTab: 'examConfig',
    });
  };

  // 做题 / 交卷逻辑
  const userAns = currentQ ? answers[currentQ.id] ?? [] : [];
  const isPracticeRevealed =
    Boolean(session) &&
    Boolean(currentQ) &&
    (session!.mode === 'recite' ||
      submitted ||
      (session!.mode === 'practice' &&
        (currentQ!.type === 'multi' ? Boolean(confirmedMulti[currentQ!.id]) : userAns.length > 0)));

  const handleSelectOpt = (q: OtherMajorQuestion, key: string) => {
    if (!session || session.mode === 'recite' || submitted) return;
    if (session.mode === 'practice' && q.type === 'single' && (answers[q.id]?.length ?? 0) > 0) return;
    if (session.mode === 'practice' && q.type === 'multi' && confirmedMulti[q.id]) return;

    setAnswers((prev) => {
      const cur = prev[q.id] ?? [];
      const next =
        q.type === 'multi'
          ? cur.includes(key)
            ? cur.filter((k) => k !== key)
            : [...cur, key].sort()
          : [key];
      if (session.mode === 'practice' && q.type === 'single') {
        recordAnswer(q.id, isOtherMajorAnswerCorrect(q, next));
      }
      return { ...prev, [q.id]: next };
    });
  };

  const handleConfirmMulti = (q: OtherMajorQuestion) => {
    const cur = answers[q.id] ?? [];
    if (cur.length === 0) return;
    setConfirmedMulti((prev) => ({ ...prev, [q.id]: true }));
    recordAnswer(q.id, isOtherMajorAnswerCorrect(q, cur));
  };

  const calcExamResult = (qs: OtherMajorQuestion[], ansMap: Record<string, string[]>) => {
    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let singleCorrect = 0;
    let singleTotal = 0;
    let multiCorrect = 0;
    let multiTotal = 0;

    for (const q of qs) {
      const w = q.type === 'multi' ? 2 : 1;
      maxScore += w;
      const ok = isOtherMajorAnswerCorrect(q, ansMap[q.id]);
      if (q.type === 'single') {
        singleTotal += 1;
        if (ok) singleCorrect += 1;
      } else {
        multiTotal += 1;
        if (ok) multiCorrect += 1;
      }
      if (ok) {
        correctCount += 1;
        score += w;
      }
    }
    return {
      score,
      maxScore,
      correctCount,
      totalCount: qs.length,
      singleCorrect,
      singleTotal,
      multiCorrect,
      multiTotal,
    };
  };

  const handleSubmitExam = () => {
    if (!session) return;
    const answered = session.questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
    const unanswered = session.questions.length - answered;
    if (unanswered > 0) {
      if (!window.confirm(`还有 ${unanswered} 题未作答（未答按错题计），确认立即交卷判分吗？`)) {
        return;
      }
    }
    setSubmitted(true);
    const stat = calcExamResult(session.questions, answers);
    const results = session.questions.map((q) => ({
      qid: q.id,
      isCorrect: isOtherMajorAnswerCorrect(q, answers[q.id]),
    }));
    recordExamAttempt(
      {
        id: `om-att-${Date.now()}`,
        bank,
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

  const examStat = useMemo(() => {
    if (!session || !submitted) return null;
    return calcExamResult(session.questions, answers);
  }, [session, submitted, answers]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // 错题/收藏/笔记列表（按当前选中的核心/补充子库过滤）
  const notebookQuestions = useMemo(() => {
    let ids: string[] = [];
    if (notebookKind === 'wrong') {
      ids = omState.wrongIds.filter((id) => id.startsWith(bankPrefix));
    } else if (notebookKind === 'fav') {
      ids = omState.favoriteIds.filter((id) => id.startsWith(bankPrefix));
    } else {
      ids = Object.keys(omState.notes).filter((id) => id.startsWith(bankPrefix));
    }
    return ids
      .map((id) => OTHER_MAJOR_QUESTION_MAP[id])
      .filter((q): q is OtherMajorQuestion => Boolean(q));
  }, [notebookKind, omState, bankPrefix]);

  // 切换子题库时退出当前会话
  const handleSwitchBank = (nextBank: OtherMajorBankId) => {
    if (nextBank === bank) return;
    setBank(nextBank);
    setSession(null);
    setSearchQuery('');
  };

  return (
    <div className="space-y-5">
      {/* 靛紫色独立专区顶部横幅（与本站朱红/本专业翠绿清晰区隔） */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#F3F4FF] via-[#F7F8FF] to-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-700 px-3 py-1 text-[11px] font-bold text-white shadow-2xs sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>外专业独立专区 · 547 题在线测验真题与补充（三套库彻底隔离）</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#1F2329] sm:text-2xl">
              外专业整理 · 习概在线测验真题库（384 核心真题 + 163 补充题）
            </h1>
            <p className="text-xs leading-relaxed text-[#4B5563] sm:text-sm">
              完整收纳外专业双题库（全单选 + 多选）：<strong>核心题库 384 题</strong>为全书 18 章在线测验真题（含 64 道 4 选 4 全选，<strong>100% 带考点标签与命题解析</strong>）；<strong>补充题库 163 题</strong>覆盖 15 章强化训练。所有作答统计、错题、收藏、笔记均独立存储，绝不混入本站和本专业同学库。
            </p>
          </div>

          {/* 独立进度卡 */}
          <div className="flex w-full shrink-0 flex-col gap-2 rounded-xl border border-indigo-200/80 bg-white/95 p-3.5 shadow-xs lg:w-72">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-950">
              <span>{OTHER_MAJOR_BANKS[bank].name}进度</span>
              <span className="font-mono font-bold text-indigo-700">
                {bankMetrics.answered} / {bankQuestions.length}（
                {Math.round((bankMetrics.answered / bankQuestions.length) * 100)}%）
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${Math.round((bankMetrics.answered / bankQuestions.length) * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                正确率 <strong className="text-indigo-700">{bankMetrics.accuracy !== null ? `${bankMetrics.accuracy}%` : '--'}</strong>
              </span>
              <span>
                错题 <strong className="text-red-600">{bankMetrics.wrongCount}</strong> · 收藏{' '}
                <strong className="text-amber-600">{bankMetrics.favCount}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* 双子题库切换卡片 */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {(['core', 'alt'] as OtherMajorBankId[]).map((bid) => {
            const info = OTHER_MAJOR_BANKS[bid];
            const active = bank === bid;
            return (
              <button
                key={bid}
                type="button"
                onClick={() => handleSwitchBank(bid)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-700 text-white shadow-xs'
                    : 'border-indigo-200 bg-white text-[#1F2329] hover:bg-indigo-50/70'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold sm:text-sm">
                    <Layers className="h-4 w-4" />
                    <span>{info.name}</span>
                  </div>
                  <div className={`mt-0.5 text-[11px] ${active ? 'text-indigo-100' : 'text-[#57534E]'}`}>
                    {info.sub}
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-800'
                  }`}
                >
                  {info.count} 题
                </span>
              </button>
            );
          })}
        </div>

        {/* 4 个子导航 */}
        <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-indigo-100 pt-3.5">
          {[
            { id: 'home' as OtherMajorSubTab, label: '按章练习 & 背题', icon: <BookOpen className="h-3.5 w-3.5" /> },
            { id: 'examConfig' as OtherMajorSubTab, label: '模拟考试', icon: <FileCheck2 className="h-3.5 w-3.5" /> },
            {
              id: 'wrong' as OtherMajorSubTab,
              label: `错题/收藏/笔记 (${bankMetrics.wrongCount})`,
              icon: <Target className="h-3.5 w-3.5" />,
            },
            { id: 'stats' as OtherMajorSubTab, label: '分章统计', icon: <BarChart3 className="h-3.5 w-3.5" /> },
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
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'bg-white text-indigo-950 ring-1 ring-indigo-200 hover:bg-indigo-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 正在刷题 / 背题 / 模拟考试工作台 ==================== */}
      {session && currentQ && (
        <div className="space-y-4">
          {/* 工作台顶部栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-indigo-200 bg-white px-4 py-3 shadow-xs">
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
              {session.mode !== 'exam' && (
                <div className="flex items-center gap-0.5 rounded-lg bg-indigo-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSession({
                        ...session,
                        mode: 'practice',
                        subtitle: `按章练习模式（共 ${session.questions.length} 题 · 做题即时判分）`,
                      })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                      session.mode === 'practice'
                        ? 'bg-indigo-700 text-white'
                        : 'text-indigo-900 hover:bg-indigo-100'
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
                        subtitle: `背题速记模式（共 ${session.questions.length} 题 · 直接显示答案、考点与解析）`,
                      })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                      session.mode === 'recite'
                        ? 'bg-indigo-700 text-white'
                        : 'text-indigo-900 hover:bg-indigo-100'
                    }`}
                  >
                    背题模式
                  </button>
                </div>
              )}

              {session.mode === 'exam' && session.durationMinutes > 0 && !submitted && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-2.5 py-1 font-mono text-xs font-bold text-indigo-900">
                  <Clock className="h-3.5 w-3.5" />
                  剩余 {formatClock(Math.max(0, session.durationMinutes * 60 - elapsedSeconds))}
                </div>
              )}

              {session.mode === 'exam' && !submitted && (
                <button
                  type="button"
                  onClick={handleSubmitExam}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  交卷判分
                </button>
              )}
            </div>
          </div>

          {/* 交卷成绩汇总 */}
          {submitted && examStat && (
            <div className="rounded-2xl border border-indigo-300 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-indigo-700">外专业模拟考试已完成</div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-indigo-700">{examStat.score}</span>
                    <span className="text-sm text-[#78716C]">/ {examStat.maxScore} 分</span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                      答对 {examStat.correctCount} / {examStat.totalCount} 题（
                      {Math.round((examStat.correctCount / examStat.totalCount) * 100)}%）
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
                    onClick={() => {
                      setSession(null);
                      setSubTab('examConfig');
                    }}
                    className="cursor-pointer rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white hover:bg-indigo-800"
                  >
                    重新组卷
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 border-t border-[#F2ECE3] pt-3 text-xs text-[#57534E]">
                <span>
                  单选答对：<strong>{examStat.singleCorrect}</strong> / {examStat.singleTotal}
                </span>
                <span>
                  多选答对：<strong>{examStat.multiCorrect}</strong> / {examStat.multiTotal}（2分/题，全对得分）
                </span>
              </div>
            </div>
          )}

          {/* 答题主卡 + 右侧答题卡 */}
          <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
            <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2ECE3] pb-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`rounded-md px-2 py-0.5 font-bold ${
                      currentQ.type === 'multi'
                        ? 'bg-purple-100 text-purple-900'
                        : 'bg-indigo-100 text-indigo-900'
                    }`}
                  >
                    {currentQ.type === 'multi' ? `多选题 · ${currentQ.score}分` : `单选题 · ${currentQ.score}分`}
                  </span>
                  {currentQ.topic && isPracticeRevealed && (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
                      考点：{currentQ.topic}
                    </span>
                  )}
                  <span className="font-mono text-[#78716C]">
                    {curIdx + 1} / {session.questions.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNoteEditor((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      omState.notes[currentQ.id]
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-[#FAF8F5] text-[#57534E] hover:bg-indigo-50'
                    }`}
                  >
                    <StickyNote className="h-3.5 w-3.5" />
                    {omState.notes[currentQ.id] ? '有笔记' : '笔记'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(currentQ.id)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      omState.favoriteIds.includes(currentQ.id)
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#FAF8F5] text-[#57534E] hover:bg-amber-50'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        omState.favoriteIds.includes(currentQ.id) ? 'fill-amber-500 text-amber-500' : ''
                      }`}
                    />
                    {omState.favoriteIds.includes(currentQ.id) ? '已收藏' : '收藏'}
                  </button>
                </div>
              </div>

              <h2 className="mt-4 text-base font-bold leading-relaxed text-[#1F2329] sm:text-lg">
                {curIdx + 1}. {currentQ.stem}
              </h2>

              <div className="mt-4 space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = userAns.includes(opt.key);
                  const isCorrectOpt = currentQ.answer.includes(opt.key);
                  let cls =
                    'border-[#E5DDD2] bg-white text-[#1F2329] hover:border-indigo-400 hover:bg-indigo-50/40';
                  if (isPracticeRevealed) {
                    if (isCorrectOpt) {
                      cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                    } else if (selected && !isCorrectOpt) {
                      cls = 'border-red-400 bg-red-50 text-red-900';
                    } else {
                      cls = 'border-[#EFEAE2] bg-[#FAF8F5] text-[#78716C]';
                    }
                  } else if (selected) {
                    cls = 'border-indigo-600 bg-indigo-50 text-indigo-950 font-semibold ring-1 ring-indigo-500';
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectOpt(currentQ, opt.key)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${cls}`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          isPracticeRevealed && isCorrectOpt
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : selected
                            ? 'border-indigo-700 bg-indigo-700 text-white'
                            : 'border-[#D6CCC2] bg-[#FAF8F5] text-[#57534E]'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="leading-relaxed">{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {/* 多选确认按钮（做题模式） */}
              {session.mode === 'practice' && currentQ.type === 'multi' && !isPracticeRevealed && (
                <div className="mt-4">
                  <button
                    type="button"
                    disabled={userAns.length === 0}
                    onClick={() => handleConfirmMulti(currentQ)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    确认提交多选答案
                  </button>
                </div>
              )}

              {/* 答案与命题解析 */}
              {isPracticeRevealed && (
                <div
                  className={`mt-5 space-y-2 rounded-xl border p-4 text-xs leading-relaxed sm:text-sm ${
                    session.mode === 'recite'
                      ? 'border-indigo-200 bg-indigo-50/60 text-indigo-950'
                      : isOtherMajorAnswerCorrect(currentQ, userAns)
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                      : 'border-red-200 bg-red-50/70 text-red-950'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    {session.mode === 'recite' ? (
                      <span className="inline-flex items-center gap-1 text-indigo-700">
                        <Eye className="h-4 w-4" />
                        背题速记
                      </span>
                    ) : isOtherMajorAnswerCorrect(currentQ, userAns) ? (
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
                    <span>标准答案：{currentQ.answer.join('')}</span>
                    {session.mode !== 'recite' && userAns.length > 0 && (
                      <span className="font-normal text-[#57534E]">（你的作答：{userAns.join('')}）</span>
                    )}
                  </div>
                  {currentQ.explain ? (
                    <p>
                      <strong>解析：</strong>
                      {currentQ.explain}
                    </p>
                  ) : (
                    <p className="text-[#57534E]">
                      本题来自外专业补充题库（Max 自制版），核对上方绿色高亮正确选项即可。
                    </p>
                  )}
                </div>
              )}

              {/* 独立笔记编辑框 */}
              {showNoteEditor && (
                <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="写下你的记忆口诀或防错提醒（仅保存在外专业独立专区）..."
                    className="w-full rounded-lg border border-indigo-200 bg-white p-2 text-xs text-[#1F2329] outline-none focus:border-indigo-500"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNoteEditor(false)}
                      className="cursor-pointer rounded-lg px-2.5 py-1 text-xs text-[#57534E] hover:bg-white"
                    >
                      收起
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveNote(currentQ.id, noteDraft);
                        setShowNoteEditor(false);
                      }}
                      className="cursor-pointer rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
                    >
                      保存笔记
                    </button>
                  </div>
                </div>
              )}

              {/* 切题控制 */}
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
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-40"
                >
                  下一题
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 右侧本组答题卡 */}
            <aside className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between text-xs text-[#57534E]">
                <span className="font-bold text-[#1F2329]">答题卡</span>
                <span>
                  共 <strong>{session.questions.length}</strong> 题
                </span>
              </div>
              <div className="grid max-h-[420px] grid-cols-5 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-5">
                {session.questions.map((q, idx) => {
                  const ans = answers[q.id] ?? [];
                  const hasAns = ans.length > 0;
                  const revealed =
                    submitted ||
                    (session.mode === 'practice' &&
                      (q.type === 'multi' ? Boolean(confirmedMulti[q.id]) : hasAns));
                  const right = revealed && isOtherMajorAnswerCorrect(q, ans);
                  if (submitted && onlyWrongReview && right) return null;

                  let cls = 'border-[#E5DDD2] bg-[#FAF8F5] text-[#57534E] hover:border-indigo-500';
                  if (revealed) {
                    cls = right
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold'
                      : 'border-red-300 bg-red-50 text-red-700 font-bold';
                  } else if (hasAns) {
                    cls = 'border-indigo-700 bg-indigo-700 text-white font-bold';
                  }

                  return (
                    <button
                      key={`${q.id}-${idx}`}
                      type="button"
                      onClick={() => setCurIdx(idx)}
                      className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border text-xs transition ${cls} ${
                        idx === curIdx ? 'ring-2 ring-indigo-700 ring-offset-1' : ''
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

      {/* ==================== 1. 按章练习 & 搜索主页 ==================== */}
      {!session && subTab === 'home' && (
        <div className="space-y-4">
          {/* 全局搜索 + 4 快捷入口 */}
          <div className="space-y-3 rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A8A29E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`在${OTHER_MAJOR_BANKS[bank].name}（${bankQuestions.length}题）中搜索题干、考点或解析...`}
                className="w-full rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] py-2 pl-9 pr-3 text-xs text-[#1F2329] outline-none focus:border-indigo-600 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => handleQuickPractice('random20')}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <Shuffle className="h-3.5 w-3.5" />
                随机 20 题
              </button>
              <button
                type="button"
                onClick={() => handleQuickPractice('shuffleAll')}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
              >
                <Play className="h-3.5 w-3.5" />
                全部乱序 ({bankQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => handleQuickPractice('smart')}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                智能复习 (错题优先)
              </button>
              <button
                type="button"
                onClick={() => setSubTab('examConfig')}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E3A5F] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#152B47]"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                自由配置模拟考
              </button>
            </div>
          </div>

          {/* 搜索命中预览 */}
          {searchQuery.trim() && (
            <div className="space-y-2.5 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-900">
                  搜索结果（匹配 {searchResults.length} 题{searchResults.length === 40 ? '+' : ''}）
                </span>
                {searchResults.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      launchSession({
                        id: `om-search-${Date.now()}`,
                        title: `搜索专项练习：“${searchQuery.trim()}”（${searchResults.length} 题）`,
                        subtitle: '针对搜索命中题目集中练习',
                        mode: 'practice',
                        questions: searchResults,
                        durationMinutes: 0,
                        returnTab: 'home',
                      })
                    }
                    className="cursor-pointer rounded-lg bg-indigo-700 px-3 py-1 font-semibold text-white hover:bg-indigo-800"
                  >
                    全部练一遍 →
                  </button>
                )}
              </div>
              {searchResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#78716C]">未匹配到相关题目，请换个关键词。</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {searchResults.slice(0, 12).map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#78716C]">
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-bold text-indigo-800">
                          {q.type === 'multi' ? '多选' : '单选'}
                        </span>
                        {q.topic && <span className="font-semibold text-amber-800">{q.topic}</span>}
                        <span>答案：{q.answer.join('')}</span>
                      </div>
                      <p className="mt-1 font-semibold text-[#1F2329]">{q.stem}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 按章练习 + 背题双模式卡片列表 */}
          <div className="grid gap-3 md:grid-cols-2">
            {bankSections.map((sec) => {
              const secQs = bankQuestions.filter((q) => q.sec === sec.sec);
              const done = secQs.filter((q) => Boolean(omState.stats[q.id])).length;
              const multiCnt = secQs.filter((q) => q.type === 'multi').length;
              const singleCnt = secQs.length - multiCnt;
              const pct = Math.round((done / secQs.length) * 100);

              return (
                <div
                  key={sec.sec}
                  className="flex flex-col justify-between rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs transition hover:border-indigo-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold leading-snug text-[#1F2329]">{sec.title}</h3>
                      <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-800">
                        {sec.count} 题
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#78716C]">
                      <span>
                        单选 {singleCnt} · 多选 {multiCnt}
                      </span>
                      <span>
                        已练 {done}/{sec.count}（{pct}%）
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartSection(sec.sec, 'practice')}
                      className="cursor-pointer rounded-xl bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                    >
                      做题模式
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartSection(sec.sec, 'recite')}
                      className="cursor-pointer rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
                    >
                      背题模式（直看解析）
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 2. 独立模拟考试配置页 ==================== */}
      {!session && subTab === 'examConfig' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#1F2329]">
                {OTHER_MAJOR_BANKS[bank].name} · 模拟考试配置
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                考中不显示对错与解析，交卷统一判分；未作答按错题计入本专区独立错题本与统计。
              </p>
            </div>

            {/* 题量 */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#44403C]">题量</div>
              <div className="grid grid-cols-4 gap-2">
                {([20, 30, 50, 'all'] as const).map((cnt) => (
                  <button
                    key={String(cnt)}
                    type="button"
                    onClick={() => setExamCount(cnt)}
                    className={`cursor-pointer rounded-xl border py-2 text-xs font-semibold transition ${
                      examCount === cnt
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-[#E5DDD2] bg-[#FAF8F5] text-[#44403C] hover:border-indigo-300'
                    }`}
                  >
                    {cnt === 'all' ? `全部 (${bankQuestions.length})` : `${cnt} 题`}
                  </button>
                ))}
              </div>
            </div>

            {/* 时限 */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#44403C]">时限</div>
              <div className="grid grid-cols-4 gap-2">
                {([15, 30, 60, 0] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExamMinutes(m)}
                    className={`cursor-pointer rounded-xl border py-2 text-xs font-semibold transition ${
                      examMinutes === m
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-[#E5DDD2] bg-[#FAF8F5] text-[#44403C] hover:border-indigo-300'
                    }`}
                  >
                    {m === 0 ? '不限时' : `${m} 分钟`}
                  </button>
                ))}
              </div>
            </div>

            {/* 范围 */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#44403C]">抽题范围</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all' as const, label: `全部 (${bankQuestions.length})` },
                  {
                    id: 'unanswered' as const,
                    label: `未做 (${bankQuestions.length - bankMetrics.answered})`,
                  },
                  { id: 'wrong' as const, label: `错题 (${bankMetrics.wrongCount})` },
                ].map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setExamScope(sc.id)}
                    className={`cursor-pointer rounded-xl border py-2 text-xs font-semibold transition ${
                      examScope === sc.id
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-[#E5DDD2] bg-[#FAF8F5] text-[#44403C] hover:border-indigo-300'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleStartConfiguredExam(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800"
              >
                <Play className="h-4 w-4" />
                按配置开始考试
              </button>
              <button
                type="button"
                onClick={() => handleStartConfiguredExam(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-900 hover:bg-indigo-100"
              >
                <FileCheck2 className="h-4 w-4" />
                一键考 40单+10多 选择题真题卷（60分）
              </button>
            </div>
          </div>

          {/* 历史模拟考记录 */}
          {omState.examHistory.length > 0 && (
            <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <h3 className="mb-2.5 text-sm font-bold text-[#1F2329]">外专业模拟考历史记录</h3>
              <div className="divide-y divide-[#F2ECE3] text-xs">
                {omState.examHistory.slice(0, 8).map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-2">
                    <span className="truncate pr-3 font-medium text-[#1F2329]">{h.title}</span>
                    <span className="shrink-0 font-mono font-bold text-indigo-700">
                      {h.score}/{h.maxScore}分（{h.correctCount}/{h.totalCount}对）
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3. 独立错题 / 收藏 / 笔记 ==================== */}
      {!session && subTab === 'wrong' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'wrong' as const, label: `错题 (${bankMetrics.wrongCount})` },
                { id: 'fav' as const, label: `收藏 (${bankMetrics.favCount})` },
                { id: 'note' as const, label: `笔记 (${bankMetrics.noteCount})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNotebookKind(t.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    notebookKind === t.id
                      ? 'bg-indigo-700 text-white'
                      : 'bg-[#FAF8F5] text-[#57534E] hover:bg-indigo-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={notebookQuestions.length === 0}
              onClick={() =>
                launchSession({
                  id: `om-nb-${notebookKind}-${Date.now()}`,
                  title: `外专业库${
                    notebookKind === 'wrong' ? '错题重练' : notebookKind === 'fav' ? '收藏专项' : '笔记题目'
                  }（${notebookQuestions.length} 题）`,
                  subtitle: '集中攻克已收录题目',
                  mode: 'practice',
                  questions: notebookQuestions,
                  durationMinutes: 0,
                  returnTab: 'wrong',
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              重练列表题目 ({notebookQuestions.length})
            </button>
          </div>

          {notebookQuestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6CCC2] bg-white p-10 text-center text-sm text-[#78716C]">
              当前{OTHER_MAJOR_BANKS[bank].name}的
              {notebookKind === 'wrong' ? '错题本' : notebookKind === 'fav' ? '收藏夹' : '笔记本'}暂无记录。
            </div>
          ) : (
            <div className="space-y-3">
              {notebookQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-800">
                        {q.type === 'multi' ? '多选' : '单选'}
                      </span>
                      {q.topic && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                          {q.topic}
                        </span>
                      )}
                      <span className="text-[#78716C]">{q.secTitle}</span>
                    </div>
                    {notebookKind === 'wrong' ? (
                      <button
                        type="button"
                        onClick={() => removeWrong(q.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FAF8F5] px-2 py-1 text-xs text-[#57534E] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        移出错题
                      </button>
                    ) : notebookKind === 'fav' ? (
                      <button
                        type="button"
                        onClick={() => toggleFavorite(q.id)}
                        className="cursor-pointer rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        取消收藏
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#1F2329]">{q.stem}</p>
                  <div className="mt-2 space-y-1 text-xs text-[#57534E]">
                    {q.options.map((o) => (
                      <div
                        key={o.key}
                        className={q.answer.includes(o.key) ? 'font-bold text-emerald-700' : ''}
                      >
                        {o.key}. {o.text}
                      </div>
                    ))}
                  </div>
                  {q.explain && (
                    <p className="mt-2 rounded-lg bg-[#FAF8F5] p-2.5 text-xs leading-relaxed text-[#44403C]">
                      <strong className="text-indigo-800">答案 {q.answer.join('')}：</strong>
                      {q.explain}
                    </p>
                  )}
                  {omState.notes[q.id] && (
                    <p className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2 text-xs text-indigo-950">
                      <strong>我的笔记：</strong>
                      {omState.notes[q.id]}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. 独立分章统计 ==================== */}
      {!session && subTab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">已作答 / 总题量</div>
              <div className="mt-1 text-xl font-extrabold text-indigo-700">
                {bankMetrics.answered} / {bankQuestions.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">已掌握（连对≥2次）</div>
              <div className="mt-1 text-xl font-extrabold text-emerald-700">
                {bankMetrics.mastered} 题
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">综合正确率</div>
              <div className="mt-1 text-xl font-extrabold text-[#1F2329]">
                {bankMetrics.accuracy !== null ? `${bankMetrics.accuracy}%` : '--'}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
              <div className="text-xs text-[#78716C]">待攻克错题</div>
              <div className="mt-1 text-xl font-extrabold text-red-600">{bankMetrics.wrongCount} 题</div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1F2329]">
                {OTHER_MAJOR_BANKS[bank].name} · 各章节掌握进度
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `确认清空外专业「${OTHER_MAJOR_BANKS[bank].name}」的练习记录和错题吗？（不影响其他题库）`
                    )
                  ) {
                    clearBankProgress(bankPrefix);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D6CCC2] px-2.5 py-1 text-xs text-[#57534E] hover:bg-red-50 hover:text-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                清空本子库进度
              </button>
            </div>
            <div className="space-y-2.5">
              {bankSections.map((sec) => {
                const secQs = bankQuestions.filter((q) => q.sec === sec.sec);
                const done = secQs.filter((q) => Boolean(omState.stats[q.id])).length;
                const right = secQs.filter((q) => omState.stats[q.id]?.lastCorrect).length;
                const pct = Math.round((done / secQs.length) * 100);
                return (
                  <div key={sec.sec} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[#1F2329]">{sec.title}</span>
                      <span className="shrink-0 font-mono text-[#57534E]">
                        已答 {done}/{secQs.length} · 最近对 {right}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
