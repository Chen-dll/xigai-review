import React from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ClipboardList,
  Flame,
  Layers,
  Mic,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { ALL_PAPERS, ALL_QUESTIONS } from '../data';
import { KNOWLEDGE_POINTS } from '../data/knowledgeBase';
import { MERGED_DEDUP_STATS } from '../data/mergedXigaiData';
import {
  OTHER_MAJOR_ALL_QUESTIONS,
  OTHER_MAJOR_ALT_QUESTIONS,
  OTHER_MAJOR_CORE_QUESTIONS,
} from '../data/otherMajorXigaiData';
import { PEER_POINTS, PEER_QUESTIONS } from '../data/peerXigaiData';
import { TEACHER_PAGE_NOTES } from '../data/teacherNotes';
import { ExamPaper, StudyStoreState } from '../types/exam';
import { KnowledgeTab } from './KnowledgeHub';
import { MergedSubTab } from './MergedXigaiHub';
import { OtherMajorSubTab } from './OtherMajorXigaiHub';
import { PeerSubTab } from './PeerXigaiHub';
import { TeacherSubTab } from './TeacherFocus';

interface DashboardProps {
  store: StudyStoreState;
  onStartPaper: (paper: ExamPaper, mode: 'exam' | 'practice') => void;
  onStartRandom: (mode: 'exam' | 'practice') => void;
  onGoTeacher: (subTab?: TeacherSubTab) => void;
  onGoMerged: (subTab?: MergedSubTab) => void;
  onGoPeer: (subTab?: PeerSubTab) => void;
  onGoOtherMajor: (subTab?: OtherMajorSubTab) => void;
  onGoKnowledge: (tab?: KnowledgeTab) => void;
  onGoWrongBook: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  store,
  onStartPaper,
  onStartRandom,
  onGoTeacher,
  onGoMerged,
  onGoPeer,
  onGoOtherMajor,
  onGoKnowledge,
  onGoWrongBook,
}) => {
  const activeWrongCount = Object.values(store.wrongBook).filter((w) => !w.mastered).length;
  const masteredKpCount = store.masteredKnowledgeIds.length;
  const teacherCheckedCount = store.checkedTeacherNoteIds.length;
  const standardAttempts = store.attempts.filter((a) => (a.maxTotalScore ?? 100) === 100);
  const bestScore =
    standardAttempts.length > 0 ? Math.max(...standardAttempts.map((a) => a.totalScore)) : null;

  const paperSweepC = ALL_PAPERS.find((p) => p.id === 'teacher-sweep-c') ?? ALL_PAPERS[0];
  const paperA = ALL_PAPERS.find((p) => p.id === 'audio-focus-a') ?? ALL_PAPERS[0];

  return (
    <div className="space-y-6">
      {/* 顶部考情横幅 */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E7DFD3] bg-gradient-to-br from-[#FFFDF9] via-[#FDF7F2] to-[#F8EFE6] p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#B91C1C]/10 px-3 py-1.5 text-xs font-semibold leading-snug text-[#991B1B] sm:rounded-full">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                108 分钟老师原声 × 16 张红笔拍照 × 2023 版电子教材逐页核实 · {ALL_PAPERS.length} 套标准 90 题全真卷（总题库 {ALL_QUESTIONS.length} 题）
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1F2329] sm:text-3xl">
              《习概》期末全真模拟与老师重点速记工作台
            </h1>
            <p className="text-sm leading-relaxed text-[#57534E]">
              全部 <strong>{ALL_PAPERS.length} 套固定卷与随机卷</strong>均严格按 <strong>2027年1月7日（8:30–10:05）</strong>真实闭卷形式编排（单选 40×1 + 多选 10×2 + 判断 40×1 = <strong>90 题 / 100 分 / 95 分钟</strong>）。
              重点覆盖导论至第十二章「五位一体」与「四个全面」，第十三至十七章精选红笔勾画及 2026 年最新必考补充！
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                onClick={() => onGoTeacher('pages')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#991B1B]"
              >
                <Mic className="h-4 w-4" />
                进入「老师重点」逐页清单（{TEACHER_PAGE_NOTES.length}条）
              </button>
              <button
                onClick={() => onStartPaper(paperA, 'exam')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#B91C1C]/35 bg-[#FEF2F2] px-4 py-2.5 text-sm font-semibold text-[#991B1B] transition hover:bg-[#FEE2E2]"
              >
                <ClipboardList className="h-4 w-4" />
                考全真押题 A 卷（90题）
              </button>
              <button
                onClick={() => onStartPaper(paperSweepC, 'practice')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#1E3A5F]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E3A5F] transition hover:bg-[#1E3A5F]/5"
              >
                <Flame className="h-4 w-4" />
                刷全考点扫雷 C 卷（90题）
              </button>
              <button
                onClick={() => onStartRandom('exam')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D6CCC2] bg-white px-4 py-2.5 text-sm font-semibold text-[#44403C] transition hover:bg-[#F5F0E8]"
              >
                <Shuffle className="h-4 w-4" />
                随机抽 90 题模拟
              </button>
            </div>
          </div>

          {/* 真实考卷结构 + 机读卡填涂铁律卡片 */}
          <div className="w-full shrink-0 rounded-xl border border-[#E5DDD2] bg-white/95 p-4 shadow-xs lg:w-84">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#78716C]">
              <span className="whitespace-nowrap">闭卷 95 分钟（期末 40% + 平时 60%）</span>
              <span className="whitespace-nowrap rounded bg-[#B91C1C]/10 px-2 py-0.5 font-bold text-[#991B1B]">
                1月7日 8:30
              </span>
            </div>
            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#44403C]">1–40 单项选择题</span>
                <span className="font-mono font-semibold text-[#1F2329]">40 × 1 分 = 40 分</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#44403C]">41–50 多项选择题</span>
                <span className="font-mono font-semibold text-[#B91C1C]">10 × 2 分 = 20 分</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#44403C]">51–90 判断题</span>
                <span className="font-mono font-semibold text-[#1F2329]">40 × 1 分 = 40 分</span>
              </div>
              <div className="mt-2.5 space-y-1 rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-950">
                <div className="flex items-center gap-1 font-bold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  老师考场机读卡填涂铁律（防 0 分）：
                </div>
                <p>• 必带 <strong>2B 铅笔 + 橡皮</strong>，严禁签字笔涂卡或电子设备；</p>
                <p>• 科目栏首位必涂<strong>「0（习概）」</strong>；学号从<strong>左侧顶格</strong>写涂；</p>
                <p>• 题号为<strong>竖排（1→30）</strong>勿横涂！判断<strong>正确涂 A、错误涂 B</strong>；</p>
                <p>• 多选漏选/多选均 0 分且<strong>存在 4 选 4 全选题</strong>；开考 30 分钟后试卷与答题卡一并上交；</p>
                <p>• <strong>智慧树视频进度刷满 ≥ 50%</strong> 即给满分 10 分平时分（未刷计 0 分）。</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 项学习进度指标 */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          onClick={() => onGoTeacher('pages')}
          className="cursor-pointer rounded-xl border border-[#DFB4AD] bg-[#FFFDFB] p-4 text-left shadow-xs transition hover:border-[#B91C1C]/60"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#991B1B]">
            <span>老师逐页重点已背</span>
            <Mic className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#B91C1C]">{teacherCheckedCount}</span>
            <span className="text-xs text-[#78716C]">/ {TEACHER_PAGE_NOTES.length} 条</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F3E8E5]">
            <div
              className="h-full rounded-full bg-[#B91C1C] transition-all"
              style={{ width: `${Math.round((teacherCheckedCount / TEACHER_PAGE_NOTES.length) * 100)}%` }}
            />
          </div>
        </button>

        <button
          onClick={() => onGoKnowledge('chapters')}
          className="cursor-pointer rounded-xl border border-[#E7DFD3] bg-white p-4 text-left shadow-xs transition hover:border-[#1E3A5F]/40"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
            <span>已掌握总库考点</span>
            <BookOpen className="h-4 w-4 text-[#1E3A5F]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#1F2329]">{masteredKpCount}</span>
            <span className="text-xs text-[#78716C]">/ {KNOWLEDGE_POINTS.length} 个</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE2]">
            <div
              className="h-full rounded-full bg-[#1E3A5F] transition-all"
              style={{ width: `${Math.round((masteredKpCount / KNOWLEDGE_POINTS.length) * 100)}%` }}
            />
          </div>
        </button>

        <div className="rounded-xl border border-[#E7DFD3] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
            <span>历史模考最高分</span>
            <Award className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#1F2329]">{bestScore ?? '--'}</span>
            <span className="text-xs text-[#78716C]">/ 100 分</span>
          </div>
          <p className="mt-2 text-xs text-[#78716C]">已完成 {store.attempts.length} 次交卷测验</p>
        </div>

        <button
          onClick={onGoWrongBook}
          className="cursor-pointer rounded-xl border border-[#E7DFD3] bg-white p-4 text-left shadow-xs transition hover:border-[#B91C1C]/40"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
            <span>待消灭错题</span>
            <Target className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#B91C1C]">{activeWrongCount}</span>
            <span className="text-xs text-[#78716C]">题未掌握</span>
          </div>
          <p className="mt-2 text-xs text-[#1E3A5F] underline-offset-2 hover:underline">点击进入错题本重练 →</p>
        </button>
      </section>

      {/* 全真套卷库入口 */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#1F2329]">
            全真标准套卷库（{ALL_PAPERS.length} 套 × 90 题 / 100 分 · 总题库 {ALL_QUESTIONS.length} 题）
          </h2>
          <span className="text-xs text-[#78716C]">每套均严格按 40单+10多+40判 编排 · 支持考场计时与背题模式</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ALL_PAPERS.map((paper) => {
            const paperAttempts = store.attempts.filter((a) => a.paperId === paper.id);
            const paperBest =
              paperAttempts.length > 0 ? Math.max(...paperAttempts.map((a) => a.totalScore)) : null;
            const isHighlight = paper.id === 'audio-focus-a' || paper.id === 'teacher-sweep-c';

            return (
              <div
                key={paper.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition ${
                  isHighlight
                    ? 'border-[#DFB4AD] bg-gradient-to-br from-white to-[#FFF8F6] hover:border-[#B91C1C]/60'
                    : 'border-[#E7DFD3] bg-white hover:border-[#C9BFAF]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                        isHighlight
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-[#1E3A5F]/10 text-[#1E3A5F]'
                      }`}
                    >
                      {paper.badge}
                    </span>
                    {paperBest !== null && (
                      <span className="text-xs font-semibold text-emerald-700">最高 {paperBest} 分</span>
                    )}
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#1F2329]">{paper.title}</h3>
                  <p className="mt-1 text-xs font-medium text-[#1E3A5F]">{paper.subtitle}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{paper.description}</p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => onStartPaper(paper, 'exam')}
                    className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold text-white transition ${
                      isHighlight
                        ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                        : 'bg-[#1E3A5F] hover:bg-[#152B47]'
                    }`}
                  >
                    全真模拟考
                  </button>
                  <button
                    onClick={() => onStartPaper(paper, 'practice')}
                    className="cursor-pointer rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#44403C] transition hover:bg-[#EFEAE2]"
                  >
                    背题刷题模式
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 扩展独立题库专区：三库融合去重 + 本专业同学库 + 外专业真题库（全部各自独立存储） */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#1F2329]">
            扩展独立题库专区（四套体系进度与错题本彻底隔离，绝不混杂）
          </h2>
          <span className="text-xs text-[#78716C]">任选独立单库或三库去重融合大库</span>
        </div>

        {/* 独立大卡 0：三库融合智能去重（琥珀暖橙） */}
        <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/45 to-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Flame className="h-3.5 w-3.5" />
                独立融合专区 · 原始 {MERGED_DEDUP_STATS.rawTotal} 题 → 精准去重 -{MERGED_DEDUP_STATS.droppedTotal} 题
              </div>
              <h3 className="text-base font-extrabold text-[#1F2329] sm:text-lg">
                三库融合 · 零重复大总库（{MERGED_DEDUP_STATS.keptTotal} 题精编 · 含 {MERGED_DEDUP_STATS.multiSourceHitCount} 道跨库共中高频母题）
              </h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                自动剔除三库间及库内全部重复/换壳雷同题（保留解析最详尽版本，反向题零误杀），整合为 <strong>单选 {MERGED_DEDUP_STATS.byType.single} + 多选 {MERGED_DEDUP_STATS.byType.multi} + 判断 {MERGED_DEDUP_STATS.byType.judge}</strong>，支持三库均衡 90 题全真模考、跨库高频母题突击与透明去重清单。
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                onClick={() => onGoMerged('browse')}
                className="cursor-pointer rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700"
              >
                进入三库融合去重库 →
              </button>
              <button
                onClick={() => onGoMerged('exam')}
                className="cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-50"
              >
                90题融合全真模考
              </button>
              <button
                onClick={() => onGoMerged('report')}
                className="cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-50"
              >
                查看去重明细
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* 左卡：同专业同学库（翠绿色） */}
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#F2FBF7] via-[#F7FCF9] to-white p-5 shadow-xs">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
                独立专区 1 · 本专业同学库
              </div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-[#1F2329]">
                <Users className="h-5 w-5 text-emerald-700" />
                同专业同学整理 · 习概研习专区（{PEER_QUESTIONS.length} 题 · {PEER_POINTS.length} 组考点）
              </h3>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                收录导论至第十四章（79 单选 + 27 多选 + 79 判断 = 185 题），含分类组题、20 题小测、90 题全真模考、1–185 全库顺刷与 79 组考点速查。
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => onGoPeer('practice')}
                className="cursor-pointer rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
              >
                进入本专业同学库 →
              </button>
              <button
                onClick={() => onGoPeer('sequential')}
                className="cursor-pointer rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50"
              >
                顺刷 1–185
              </button>
              <button
                onClick={() => onGoPeer('points')}
                className="cursor-pointer rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50"
              >
                79 组考点
              </button>
            </div>
          </div>

          {/* 右卡：外专业题库（靛紫色） */}
          <div className="flex flex-col justify-between rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#F3F4FF] via-[#F7F8FF] to-white p-5 shadow-xs">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
                独立专区 2 · 外专业真题库
              </div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-[#1F2329]">
                <Layers className="h-5 w-5 text-indigo-700" />
                外专业整理 · 在线测验真题专区（{OTHER_MAJOR_ALL_QUESTIONS.length} 题双题库）
              </h3>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                含<strong>核心题库 {OTHER_MAJOR_CORE_QUESTIONS.length} 题</strong>（全书 18 章在线测验真题，100% 带考点与解析）+ <strong>补充题库 {OTHER_MAJOR_ALT_QUESTIONS.length} 题</strong>（15 章强化），支持按章做题/背题、自由模拟考与笔记。
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => onGoOtherMajor('home')}
                className="cursor-pointer rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-800"
              >
                进入外专业真题库 →
              </button>
              <button
                onClick={() => onGoOtherMajor('examConfig')}
                className="cursor-pointer rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-900 transition hover:bg-indigo-50"
              >
                自由配置模拟考
              </button>
              <button
                onClick={() => onGoOtherMajor('stats')}
                className="cursor-pointer rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-900 transition hover:bg-indigo-50"
              >
                分章掌握统计
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 最近考试记录 */}
      {store.attempts.length > 0 && (
        <section className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-bold text-[#1F2329]">最近交卷记录</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] text-[#78716C]">
                  <th className="py-2 font-medium">试卷名称</th>
                  <th className="py-2 font-medium">得分 / 满分</th>
                  <th className="py-2 font-medium">单选</th>
                  <th className="py-2 font-medium">多选</th>
                  <th className="py-2 font-medium">判断</th>
                  <th className="py-2 font-medium">交卷时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F0E8]">
                {store.attempts.slice(0, 6).map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 font-medium text-[#1F2329]">{a.paperTitle}</td>
                    <td className="py-2.5 font-mono font-bold text-[#B91C1C]">
                      {a.totalScore} / {a.maxTotalScore ?? 100} 分
                    </td>
                    <td className="py-2.5 font-mono text-[#57534E]">{a.singleScore}</td>
                    <td className="py-2.5 font-mono text-[#57534E]">{a.multiScore}</td>
                    <td className="py-2.5 font-mono text-[#57534E]">{a.judgeScore}</td>
                    <td className="py-2.5 text-xs text-[#78716C]">
                      {new Date(a.timestamp).toLocaleString('zh-CN', {
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
