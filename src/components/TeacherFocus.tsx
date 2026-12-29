import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Mic,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ALL_PAPERS, QUESTION_MAP } from '../data';
import { AUDIO_SPRINT_DATA, QUALIFIER_TABLES } from '../data/knowledgeBase';
import { TEACHER_PAGE_NOTES } from '../data/teacherNotes';
import { ExamPaper, TeacherPageNote } from '../types/exam';
import { HighlightClozeText, HighlightTipText } from './HighlightText';

export type TeacherSubTab = 'pages' | 'sprint' | 'traps';

interface TeacherFocusProps {
  initialSubTab?: TeacherSubTab;
  checkedNoteIds: string[];
  onToggleNoteChecked: (noteId: string) => void;
  onStartPaper: (paper: ExamPaper, mode: 'exam' | 'practice') => void;
}

export const TeacherFocus: React.FC<TeacherFocusProps> = ({
  initialSubTab = 'pages',
  checkedNoteIds,
  onToggleNoteChecked,
  onStartPaper,
}) => {
  const [subTab, setSubTab] = useState<TeacherSubTab>(initialSubTab);
  const [partFilter, setPartFilter] = useState<'all' | 'core' | 'later' | 'extra2026' | 'unchecked'>('all');
  const [query, setQuery] = useState('');
  const [clozeMode, setClozeMode] = useState(false);
  const [revealedCardIds, setRevealedCardIds] = useState<Record<string, boolean>>({});
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});
  const [maskSprint, setMaskSprint] = useState(false);
  const [revealedSprint, setRevealedSprint] = useState<Record<string, boolean>>({});
  const [maskTraps, setMaskTraps] = useState(false);
  const [revealedTraps, setRevealedTraps] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setRevealedCardIds({});
  }, [clozeMode]);

  const audioPaperA = useMemo(
    () => ALL_PAPERS.find((p) => p.id === 'audio-focus-a') ?? ALL_PAPERS[0],
    []
  );
  const teacherFullPaper = useMemo(
    () => ALL_PAPERS.find((p) => p.id === 'teacher-full') ?? ALL_PAPERS[0],
    []
  );

  const coreCount = useMemo(
    () => TEACHER_PAGE_NOTES.filter((n) => n.part === 'core').length,
    []
  );
  const laterCount = useMemo(
    () => TEACHER_PAGE_NOTES.filter((n) => n.part === 'later').length,
    []
  );
  const extraCount = useMemo(
    () => TEACHER_PAGE_NOTES.filter((n) => n.part === 'extra2026').length,
    []
  );
  const checkedCount = checkedNoteIds.length;
  const progressPct = Math.round((checkedCount / TEACHER_PAGE_NOTES.length) * 100);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEACHER_PAGE_NOTES.filter((n) => {
      if (partFilter === 'core' && n.part !== 'core') return false;
      if (partFilter === 'later' && n.part !== 'later') return false;
      if (partFilter === 'extra2026' && n.part !== 'extra2026') return false;
      if (partFilter === 'unchecked' && checkedNoteIds.includes(n.id)) return false;
      if (!q) return true;
      return (
        n.page.toLowerCase().includes(q) ||
        n.chapterCode.toLowerCase().includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.examTip.toLowerCase().includes(q) ||
        n.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [partFilter, query, checkedNoteIds]);

  const audioTrapTable = useMemo(
    () => QUALIFIER_TABLES.find((t) => t.id === 'q-audio-traps') ?? QUALIFIER_TABLES[0],
    []
  );

  const toggleSprintKey = (key: string) => {
    if (!maskSprint) return;
    setRevealedSprint((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderPartBadge = (part: TeacherPageNote['part']) => {
    if (part === 'extra2026') {
      return (
        <span className="rounded-md bg-purple-100 px-2 py-0.5 font-bold text-purple-900">
          2026必考补充
        </span>
      );
    }
    if (part === 'later') {
      return (
        <span className="rounded-md bg-[#F5F0E8] px-2 py-0.5 font-medium text-[#57534E]">
          后面几章红笔勾画
        </span>
      );
    }
    return (
      <span className="rounded-md bg-red-50 px-2 py-0.5 font-medium text-[#991B1B]">
        核心重仓(五位一体/四个全面)
      </span>
    );
  };

  const renderPageNoteCard = (note: TeacherPageNote) => {
    const isChecked = checkedNoteIds.includes(note.id);
    const isCardRevealed = Boolean(revealedCardIds[note.id]);
    const relQs = note.relatedQuestionIds
      .map((qid) => QUESTION_MAP[qid])
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
    const isExpanded = Boolean(expandedNoteIds[note.id]);

    return (
      <article
        key={note.id}
        className={`rounded-2xl border bg-white p-4 shadow-xs transition sm:p-5 ${
          isChecked
            ? 'border-emerald-200 bg-emerald-50/15'
            : note.part === 'extra2026'
            ? 'border-purple-300 bg-purple-50/15'
            : note.part === 'core'
            ? 'border-[#E6C7C2]'
            : 'border-[#E7DFD3]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="max-w-full break-words rounded-md bg-[#B91C1C] px-2 py-0.5 font-mono font-bold text-white">
                {note.page}
              </span>
              <span className="rounded-md bg-[#1E3A5F]/10 px-2 py-0.5 font-semibold text-[#1E3A5F]">
                #{note.order} · {note.chapterCode}
              </span>
              {renderPartBadge(note.part)}
              {note.multiTag && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                  ★ {note.multiTag}
                </span>
              )}
            </div>
            <h3 className="text-base font-bold leading-snug text-[#1F2329]">{note.title}</h3>
          </div>

          <button
            onClick={() => onToggleNoteChecked(note.id)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isChecked
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-[#FAF8F5] text-[#57534E] hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isChecked ? '已背会' : '标记已背'}
          </button>
        </div>

        {/* 教材原文精讲（支持一键挖空） */}
        <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3.5 text-[15px] leading-7 text-[#292524] sm:text-sm">
          <HighlightClozeText
            text={note.content}
            keywords={note.keywords}
            clozeMode={clozeMode}
            forceReveal={isCardRevealed}
          />
        </div>

        {/* 阅读模式展示关键词胶囊；挖空模式展示单卡一键揭晓条 */}
        {clozeMode ? (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#DFB4AD] bg-[#FFF8F6] px-3 py-2 text-xs">
            <span className="text-[#7F1D1D]">
              轻点上方虚线遮罩逐词揭晓（共 {note.keywords.length} 处重点）
            </span>
            <button
              onClick={() =>
                setRevealedCardIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
              }
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                isCardRevealed
                  ? 'bg-[#1F2329] text-white'
                  : 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
              }`}
            >
              {isCardRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {isCardRevealed ? '重新遮盖本卡' : '揭晓本卡全部'}
            </button>
          </div>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {note.keywords.map((kw) => (
              <span
                key={kw}
                className="rounded-md border border-[#F5C2C2] bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold leading-relaxed text-[#991B1B]"
              >
                {kw}
              </span>
            ))}
          </div>
        )}

        {/* 老师原声提醒 / 命题陷阱 */}
        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-950">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            <strong className="text-amber-900">老师提醒：</strong>
            <HighlightTipText text={note.examTip} />
          </span>
        </div>

        {/* 精准白名单关联试题直览（独立状态展开，不跳页） */}
        {relQs.length > 0 && (
          <div className="mt-2.5 border-t border-[#F2ECE3] pt-2.5">
            <button
              type="button"
              onClick={() =>
                setExpandedNoteIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
              }
              className="cursor-pointer text-xs font-semibold text-[#1E3A5F] hover:underline"
            >
              {isExpanded
                ? '收起本条对应精准考题 ▲'
                : `刷本条对应精准考题（共 ${relQs.length} 题）▼`}
            </button>
            {isExpanded && (
              <div className="mt-2.5 space-y-2.5">
                {relQs.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#EFEAE2] bg-[#FFFDFB] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold leading-relaxed text-[#1F2329]">
                      <span className="rounded bg-[#1E3A5F]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
                        {q.type === 'single' ? '单选' : q.type === 'multi' ? '多选' : '判断'}
                      </span>
                      <span>{q.stem}</span>
                    </div>
                    {q.type !== 'judge' && (
                      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const isAns = q.answer.includes(opt.key);
                          return (
                            <div
                              key={opt.key}
                              className={`rounded-lg border px-2.5 py-1.5 leading-relaxed ${
                                isAns
                                  ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900'
                                  : 'border-[#EFEAE2] bg-[#FAF8F5] text-[#57534E]'
                              }`}
                            >
                              <span className="mr-1 font-bold">{opt.key}.</span>
                              {opt.text}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#F5F0E8] pt-1.5">
                      <span className="font-bold text-emerald-700">
                        答案：
                        {q.type === 'judge'
                          ? q.answer[0] === 'T'
                            ? '正确（√ · 涂A）'
                            : '错误（× · 涂B）'
                          : q.answer.join('')}
                      </span>
                      <span className="rounded bg-[#F5F0E8] px-1.5 py-0.5 text-[11px] text-[#78716C]">
                        {q.sourceLabel}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#57534E]">
                      <strong>解析：</strong>
                      {q.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* 顶部老师专栏英雄横幅 */}
      <section className="rounded-2xl border border-[#DFB4AD] bg-gradient-to-br from-[#FFF9F7] via-[#FEF4F2] to-[#FCECE8] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#B91C1C] px-3 py-1 text-xs font-bold text-white shadow-2xs">
              <Mic className="h-3.5 w-3.5" />
              4 段完整原声录音（108 分钟）× 16 张课本红笔勾画 × 2023 版电子教材逐页核实
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#1F2329] sm:text-2xl">
              习概老师期末划重点专属一栏（导论→第十七章 + 2026 补充全闭环）
            </h1>
            <p className="text-sm font-medium leading-relaxed text-[#7F1D1D]">
              {AUDIO_SPRINT_DATA.weightAlert}
            </p>
            <p className="text-xs leading-relaxed text-[#57534E]">
              📖 2023 版教材 PDF 与印刷页码 1:1 精确对齐，已将老师课堂口头简略念过的每一页完整原句逐字核实补齐，并完整收录二十届五中全会与 2026 全国党建工作会议最新必考补充。
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                onClick={() => onStartPaper(teacherFullPaper, 'practice')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#991B1B] sm:text-sm"
              >
                <Flame className="h-4 w-4" />
                全考点扫雷专项卷（{teacherFullPaper.questions.length} 题 · 背题模式）
              </button>
              <button
                onClick={() => onStartPaper(audioPaperA, 'exam')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#B91C1C]/35 bg-white px-4 py-2 text-xs font-semibold text-[#991B1B] transition hover:bg-[#FEF2F2] sm:text-sm"
              >
                <ClipboardList className="h-4 w-4" />
                原声押题 A 卷模考（90 题 / 100 分）
              </button>
            </div>
          </div>

          {/* 进度 + 机读卡铁律紧凑卡 */}
          <div className="w-full shrink-0 space-y-3 rounded-xl border border-[#E6C7C2] bg-white/95 p-4 shadow-xs lg:w-80">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
                <span>老师逐页重点背诵进度</span>
                <span className="font-mono font-bold text-[#B91C1C]">
                  {checkedCount} / {TEACHER_PAGE_NOTES.length}（{progressPct}%）
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3E8E5]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#B91C1C] to-emerald-600 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            <div className="border-t border-[#F3EAE7] pt-2.5 text-[11px] leading-relaxed text-[#44403C]">
              <div className="mb-1 font-bold text-[#991B1B]">📌 1月7日机读卡铁律（防 0 分）：</div>
              <p>• 2B 铅笔 + 橡皮；科目栏首位涂<strong>「0（习概）」</strong>；</p>
              <p>• 学号左对齐顶格涂；题号<strong>竖排（1→30）</strong>切勿横涂；</p>
              <p>• 判断<strong>正确涂 A、错误涂 B</strong>；多选含 <strong>4 选 4 全选题</strong>！</p>
            </div>
          </div>
        </div>
      </section>

      {/* 内部 3 子栏切换 + 工具栏 */}
      <div className="flex flex-col gap-3.5 rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSubTab('pages')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                subTab === 'pages'
                  ? 'bg-[#B91C1C] text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-[#57534E] hover:bg-[#EFEAE2]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              教材逐页勾画（P1→P357 · {TEACHER_PAGE_NOTES.length}条）
            </button>
            <button
              onClick={() => setSubTab('sprint')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                subTab === 'sprint'
                  ? 'bg-[#1E3A5F] text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-[#57534E] hover:bg-[#EFEAE2]'
              }`}
            >
              <Flame className="h-4 w-4" />
              三大专题速记（数字框架 / 时间轴 / 2026与主线）
            </button>
            <button
              onClick={() => setSubTab('traps')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                subTab === 'traps'
                  ? 'bg-[#1F2329] text-white shadow-xs'
                  : 'bg-[#FAF8F5] text-[#57534E] hover:bg-[#EFEAE2]'
              }`}
            >
              <Zap className="h-4 w-4" />
              一字千金陷阱速杀表
            </button>
          </div>

          {subTab === 'pages' && (
            <button
              onClick={() => setClozeMode((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                clozeMode
                  ? 'bg-[#B91C1C] text-white'
                  : 'border border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
              }`}
            >
              {clozeMode ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {clozeMode ? '挖空背诵中（点击遮罩揭晓）' : '开启挖空背诵'}
            </button>
          )}

          {subTab === 'sprint' && (
            <button
              onClick={() => {
                setMaskSprint((v) => !v);
                setRevealedSprint({});
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                maskSprint
                  ? 'bg-[#B91C1C] text-white'
                  : 'border border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {maskSprint ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {maskSprint ? '已开启专题自测（点击揭晓）' : '遮盖答案自测'}
            </button>
          )}

          {subTab === 'traps' && (
            <button
              onClick={() => {
                setMaskTraps((v) => !v);
                setRevealedTraps({});
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                maskTraps
                  ? 'bg-[#B91C1C] text-white'
                  : 'border border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {maskTraps ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {maskTraps ? '已遮盖答案（点击行揭晓）' : '遮盖右侧答案自测'}
            </button>
          )}
        </div>

        {/* 逐页勾画区的筛选与搜索 */}
        {subTab === 'pages' && (
          <div className="space-y-2.5 border-t border-[#F2ECE3] pt-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜页码或关键词（如 P4、两个结合、五个中国特色、12月4日、二十届五中全会…）"
                className="w-full rounded-xl border border-[#E5DDD2] bg-[#FAF8F5] py-2 pl-10 pr-4 text-sm text-[#1F2329] outline-none transition focus:border-[#B91C1C] focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setPartFilter('all')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  partFilter === 'all'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-[#F5F0E8] text-[#57534E] hover:bg-[#E7DFD3]'
                }`}
              >
                全书顺序（{TEACHER_PAGE_NOTES.length} 条）
              </button>
              <button
                onClick={() => setPartFilter('core')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  partFilter === 'core'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-red-50 text-[#991B1B] hover:bg-red-100'
                }`}
              >
                🔥 核心重仓·导论至十二章（{coreCount} 条）
              </button>
              <button
                onClick={() => setPartFilter('later')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  partFilter === 'later'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-[#F5F0E8] text-[#57534E] hover:bg-[#E7DFD3]'
                }`}
              >
                📸 后面几章勾画·十三至十七章（{laterCount} 条）
              </button>
              <button
                onClick={() => setPartFilter('extra2026')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  partFilter === 'extra2026'
                    ? 'bg-purple-700 text-white'
                    : 'bg-purple-50 text-purple-900 hover:bg-purple-100'
                }`}
              >
                🆕 2026重磅补充（{extraCount} 条）
              </button>
              <button
                onClick={() => setPartFilter('unchecked')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  partFilter === 'unchecked'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                仅看未背（{TEACHER_PAGE_NOTES.length - checkedCount} 条）
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 子区 1：按教材页码逐页勾画清单 */}
      {subTab === 'pages' && (
        <div className="space-y-3.5">
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6CCC2] bg-white p-10 text-center text-sm text-[#78716C]">
              {partFilter === 'unchecked' && query.trim() === ''
                ? `🎉 太棒了！老师逐页勾画的 ${TEACHER_PAGE_NOTES.length} 条习概重点你已全部打卡背完！`
                : `未找到匹配“${query}”的条目，请更换关键词。`}
            </div>
          ) : (
            filteredNotes.map(renderPageNoteCard)
          )}
        </div>
      )}

      {/* 子区 2：习概三大专题速记（数字框架 / 时间节点 / 2026与全书主线） */}
      {subTab === 'sprint' && (
        <div className="space-y-6">
          {/* 清单 1：习概核心数字框架 */}
          <section className="overflow-hidden rounded-2xl border border-[#E7DFD3] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE2] bg-[#FAF8F5] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#1F2329]">
                  专题清单 1：习概高频“数字框架”必背总表（多选题 &amp; 单选题核心母体）
                </h3>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  老师录音中反复强调：习概多选题最爱考“五个/六个/四个/两个”，且存在 4 选 4 全选题！
                </p>
              </div>
              <span className="rounded-full bg-[#B91C1C] px-3 py-1 text-xs font-bold text-white">
                共 {AUDIO_SPRINT_DATA.digitalFrameworks.length} 组必背数字
              </span>
            </div>

            {/* 手机端竖向背诵卡片流 */}
            <div className="divide-y divide-[#F2ECE3] md:hidden">
              {AUDIO_SPRINT_DATA.digitalFrameworks.map((item, idx) => {
                const key = `df-${idx}`;
                const masked = maskSprint && !revealedSprint[key];
                return (
                  <div
                    key={item.tag}
                    onClick={() => toggleSprintKey(key)}
                    className={`space-y-2 p-4 ${maskSprint ? 'cursor-pointer active:bg-[#FAF8F5]' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-[#B91C1C] px-2.5 py-0.5 text-xs font-bold text-white">
                        {item.tag}
                      </span>
                      <span className="text-[11px] font-medium text-[#78716C]">
                        {item.chapter} · {item.textbookPage}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#FAF8F5] p-3 text-sm leading-relaxed text-[#292524]">
                      {masked ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#B91C1C]/40 bg-[#EFE5D8] px-3 py-1.5 text-xs font-semibold text-[#7F1D1D] select-none">
                          <Eye className="h-3.5 w-3.5" />
                          点击卡片揭晓完整内容与避坑
                        </span>
                      ) : (
                        <HighlightClozeText text={item.coreContent} keywords={item.keywords} />
                      )}
                    </div>
                    {!masked && (
                      <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
                        ⚠️ <HighlightTipText text={item.trap} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 桌面端 4 列表格 */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#EFEAE2] bg-[#FFFDFB] text-xs text-[#78716C]">
                    <th className="w-36 px-4 py-3 font-semibold">数字标签</th>
                    <th className="w-28 px-4 py-3 font-semibold">章节 / 页码</th>
                    <th className="px-4 py-3 font-semibold">2023 版教材精确内容</th>
                    <th className="w-64 px-4 py-3 font-semibold">命题坑与区分要点</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F0E8]">
                  {AUDIO_SPRINT_DATA.digitalFrameworks.map((item, idx) => {
                    const key = `df-${idx}`;
                    const masked = maskSprint && !revealedSprint[key];
                    return (
                      <tr
                        key={item.tag}
                        onClick={() => toggleSprintKey(key)}
                        className={maskSprint ? 'cursor-pointer hover:bg-[#FAF8F5]' : ''}
                      >
                        <td className="px-4 py-3 font-bold text-[#B91C1C]">{item.tag}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#1E3A5F]">{item.chapter}</div>
                          <div className="text-[11px] text-[#78716C]">{item.textbookPage}</div>
                        </td>
                        <td className="px-4 py-3 leading-relaxed text-[#292524]">
                          {masked ? (
                            <span className="inline-block rounded bg-[#E7E0D5] px-3 py-1 text-xs text-[#78716C] select-none">
                              点击揭晓完整框架内容
                            </span>
                          ) : (
                            <HighlightClozeText text={item.coreContent} keywords={item.keywords} />
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs leading-relaxed text-amber-900">
                          {masked ? '•••' : <HighlightTipText text={item.trap} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 清单 2：关键时间节点、重大会议与纪念日 */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-[#B91C1C]" />
              <h3 className="text-base font-bold text-[#1F2329]">
                专题清单 2：必考时间节点、重大会议与法定纪念日（含 2026 最新）
              </h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {AUDIO_SPRINT_DATA.milestones.map((m, idx) => {
                const key = `ms-${idx}`;
                const masked = maskSprint && !revealedSprint[key];
                return (
                  <div
                    key={m.event}
                    onClick={() => toggleSprintKey(key)}
                    className={`rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs transition ${
                      maskSprint ? 'cursor-pointer hover:border-[#B91C1C]/40' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-[#1E3A5F]">{m.event}</h4>
                      <span className="rounded bg-[#FEF2F2] px-2 py-0.5 font-mono text-[11px] font-bold text-[#991B1B]">
                        {m.time} · {m.textbookPage}
                      </span>
                    </div>
                    <div className="mt-2.5 text-xs leading-relaxed text-[#292524]">
                      {masked ? (
                        <span className="inline-block rounded bg-[#E7E0D5] px-3 py-1 text-xs text-[#78716C] select-none">
                          点击揭晓标志性意义
                        </span>
                      ) : (
                        <>
                          <p className="font-medium leading-6 text-[#1F2329]">
                            <HighlightClozeText text={m.significance} keywords={m.keywords} />
                          </p>
                          <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900">
                            ⚠️ <HighlightTipText text={m.trap} />
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 清单 3：全书主线逻辑铁链 + 2026 重磅补充 */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-[#1E3A5F]" />
              <h3 className="text-base font-bold text-[#1F2329]">
                专题清单 3：老师亲授“全书主线逻辑铁链”与 2026 必考补充（秒答高频母题）
              </h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {AUDIO_SPRINT_DATA.logicChain.map((item, idx) => {
                const key = `lc-${idx}`;
                const masked = maskSprint && !revealedSprint[key];
                return (
                  <div
                    key={item.topic}
                    onClick={() => toggleSprintKey(key)}
                    className={`rounded-2xl border border-[#DCE4EE] bg-white p-4 shadow-xs ${
                      maskSprint ? 'cursor-pointer hover:border-[#1E3A5F]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#1E3A5F] px-2 py-0.5 text-xs font-bold text-white">
                        {item.stage}
                      </span>
                      <h4 className="text-sm font-extrabold text-[#1F2329]">{item.topic}</h4>
                    </div>
                    <p className="mt-2.5 text-xs leading-6 text-[#292524]">
                      <HighlightClozeText text={item.coreRule} keywords={item.keywords} />
                    </p>
                    <div className="mt-3 rounded-xl border border-[#E6C7C2] bg-[#FFF8F6] p-3 text-xs">
                      <div className="font-semibold text-[#991B1B]">
                        <HighlightTipText text={item.classicQuestion} />
                      </div>
                      <div className="mt-1.5 font-bold text-emerald-800">
                        {masked ? (
                          <span className="inline-block rounded bg-[#E7E0D5] px-2.5 py-0.5 text-[#78716C] select-none">
                            点击揭晓秒杀答案
                          </span>
                        ) : (
                          <>
                            ✅ 秒杀答案：<HighlightTipText text={item.answerKey} />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 子区 3：一字千金陷阱速杀表 */}
      {subTab === 'traps' && (
        <section className="overflow-hidden rounded-2xl border border-[#E7DFD3] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE2] bg-[#FAF8F5] px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-[#1F2329]">{audioTrapTable.title}</h3>
              <p className="mt-0.5 text-xs text-[#78716C]">{audioTrapTable.subtitle}</p>
            </div>
            {audioTrapTable.mnemonic && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B91C1C] px-3.5 py-1 text-xs font-bold text-white shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                {audioTrapTable.mnemonic}
              </span>
            )}
          </div>

          {/* 手机端上下分层速杀卡片流 */}
          <div className="divide-y divide-[#F2ECE3] md:hidden">
            {audioTrapTable.rows.map((row, idx) => {
              const key = `trap-${idx}`;
              const masked = maskTraps && !revealedTraps[key];
              return (
                <div
                  key={key}
                  onClick={() =>
                    maskTraps && setRevealedTraps((p) => ({ ...p, [key]: !p[key] }))
                  }
                  className={`space-y-1.5 p-4 ${maskTraps ? 'cursor-pointer active:bg-[#FAF8F5]' : ''}`}
                >
                  <div className="text-xs font-semibold text-[#57534E]">{row.cue}</div>
                  <div className="text-sm leading-relaxed">
                    {masked ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#B91C1C]/40 bg-[#EFE5D8] px-3 py-1 text-xs font-semibold text-[#7F1D1D] select-none">
                        <Eye className="h-3.5 w-3.5" /> 点击揭晓精准结论
                      </span>
                    ) : (
                      <span className="font-bold text-[#991B1B]">
                        <HighlightTipText text={row.answer} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 桌面端 2 列表格 */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] bg-[#FFFDFB] text-xs text-[#78716C]">
                  <th className="w-1/2 px-5 py-3 font-semibold">{audioTrapTable.columns[0]}</th>
                  <th className="w-1/2 px-5 py-3 font-semibold">{audioTrapTable.columns[1]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F0E8]">
                {audioTrapTable.rows.map((row, idx) => {
                  const key = `trap-${idx}`;
                  const masked = maskTraps && !revealedTraps[key];
                  return (
                    <tr
                      key={key}
                      onClick={() =>
                        maskTraps && setRevealedTraps((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className={maskTraps ? 'cursor-pointer hover:bg-[#FAF8F5]' : ''}
                    >
                      <td className="px-5 py-3 font-medium text-[#1F2329]">{row.cue}</td>
                      <td className="px-5 py-3">
                        {masked ? (
                          <span className="inline-block rounded bg-[#E7E0D5] px-3 py-0.5 text-xs text-[#78716C] select-none">
                            点击揭晓精准结论
                          </span>
                        ) : (
                          <span className="font-semibold text-[#991B1B]">
                            <HighlightTipText text={row.answer} />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 手机端悬浮一键挖空背诵快捷按钮（长列表滑动中随时原地开关挖空） */}
      {subTab === 'pages' && (
        <button
          type="button"
          onClick={() => setClozeMode((v) => !v)}
          className={`fixed bottom-20 right-3.5 z-30 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold shadow-lg transition md:hidden ${
            clozeMode
              ? 'bg-[#1F2329] text-white'
              : 'bg-[#B91C1C] text-white'
          }`}
        >
          {clozeMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {clozeMode ? '退挖空' : '挖空背'}
        </button>
      )}
    </div>
  );
};
