/**
 * 三库融合 · 智能去重独立总题库引擎（零冗余打包：直接汇总三套数据源并在初始化时确定性去重）
 * 独立于本站主库、本专业同学库、外专业真题库之外，供「三库融合去重专区」单独使用。
 *
 * 保留优先级：本站老师原声 (ours) > 外专业在线测验真题 (om_core) > 本专业同学库 (peer) > 外专业补充 (om_alt)
 * 安全保护：仅在「同题型 + 同否定/反义极性 + 答案实质一致 + 题干高度相似」时合并去重，绝不误杀反向题或不同知识点。
 */

import { ALL_QUESTIONS } from './index';
import { CHAPTERS } from './knowledgeBase';
import { OTHER_MAJOR_ALL_QUESTIONS } from './otherMajorXigaiData';
import { PEER_CHAPTERS, PEER_QUESTIONS } from './peerXigaiData';

export type MergedSourceKey = 'ours' | 'om_core' | 'peer' | 'om_alt';
export type MergedQuestionType = 'single' | 'multi' | 'judge';

export interface MergedChapterMeta {
  id: string;
  code: string;
  title: string;
}

export interface MergedQuestion {
  /** 融合库唯一 ID（前缀 mg-，与前三库完全隔离） */
  id: string;
  /** 融合库连续序号 1..N */
  num: number;
  /** 保留采用的主来源 */
  primarySource: MergedSourceKey;
  /** 原始来源题号 ID */
  origId: string;
  /** 合并命中来源集合（长度 ≥ 2 代表跨库共同命中的高频母题） */
  matchedSources: MergedSourceKey[];
  /** 被合并剔除的重复题数量 */
  mergedDuplicateCount: number;
  /** 统一归属章节 ID */
  chapterId: string;
  /** 来源原标注页码或章节提示 */
  sourceRef: string;
  /** 考点标签（如有） */
  topic: string;
  type: MergedQuestionType;
  stem: string;
  options: { key: string; text: string }[];
  answer: string[];
  explain: string;
}

export interface DedupSamplePair {
  keptId: string;
  keptSource: MergedSourceKey;
  keptStem: string;
  droppedSource: MergedSourceKey;
  droppedStem: string;
  reason: string;
}

export interface MergedDedupStats {
  rawTotal: number;
  keptTotal: number;
  droppedTotal: number;
  multiSourceHitCount: number;
  byType: Record<MergedQuestionType, number>;
  byPrimarySource: Record<MergedSourceKey, number>;
  rawBySource: Record<MergedSourceKey, number>;
  samples: DedupSamplePair[];
}

export const MERGED_SOURCE_LABELS: Record<MergedSourceKey, string> = {
  ours: '本站原声',
  om_core: '外专业真题',
  peer: '本专业同学',
  om_alt: '外专业补充',
};

export const MERGED_CHAPTERS: MergedChapterMeta[] = [
  ...CHAPTERS.map((c) => ({ id: c.id, code: c.code, title: c.title })),
  { id: 'review', code: '总复习', title: '跨章节综合总复习' },
];

/** 将外专业补充库 (15 节) 映射到标准章节 ID */
function mapOmAltChapter(sec: number): string {
  if (sec === 0) return 'intro';
  if (sec >= 1 && sec <= 10) return `ch${sec}`;
  if (sec === 11) return 'ch11';
  if (sec === 12) return 'ch13';
  if (sec === 13) return 'ch15';
  return 'review';
}

/** 将外专业核心库 (18 节) 映射到标准章节 ID */
function mapOmCoreChapter(sec: number): string {
  if (sec === 0) return 'intro';
  if (sec >= 1 && sec <= 17) return `ch${sec}`;
  return 'review';
}

function stripShell(s: string): string {
  return s
    .replace(/^[（(]\s*(?:单选题|多选题|判断题)\s*[）)]\s*/g, '')
    .replace(
      /^(?:教材(?:把|将|中|指出|强调|在分析)?|习近平总书记指出[，,]?|习近平指出[，,]?|在全书逻辑链中[，,]?)/g,
      ''
    )
    .replace(/[（(][\s\u3000]*[）)]/g, '')
    .replace(
      /(?:概括为什么|定位为什么|是指什么|是什么问题|是什么|有哪些|哪一项|哪一个|哪项|不包括|包括哪些|包括|是指)/g,
      (m) => (m === '不包括' ? '不包括' : '')
    )
    .replace(/[\s\u3000，。、；：？！“”""‘’'《》【】[\]（）()—–\-·.,;:?!]/g, '')
    .toLowerCase();
}

function normPlain(s: string): string {
  return s
    .replace(/[（(][\s\u3000]*[）)]/g, '')
    .replace(/[\s\u3000，。、；：？！“”""‘’'《》【】[\]（）()—–\-·.,;:?!]/g, '')
    .toLowerCase();
}

/** 否定与反向词极性特征：极性不一致时绝不误合并（防止“公有制 vs 非公有制”、“根本 vs 不包括”误杀） */
function polaritySignature(s: string): string {
  const flags: string[] = [];
  if (/(不包括|不属于|不是|错误的是|不正确|说法有误|并非|绝不是|不具备)/.test(s)) flags.push('NEG');
  if (/非公有制/.test(s)) flags.push('NON_PUB');
  else if (/公有制/.test(s)) flags.push('PUB');
  return flags.join('|');
}

function bigrams(s: string): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) {
    if (b.has(x)) inter += 1;
  }
  return inter / (a.size + b.size - inter);
}

function containment(a: Set<string>, b: Set<string>): number {
  const minSz = Math.min(a.size, b.size);
  if (minSz < 6) return 0;
  let inter = 0;
  for (const x of a) {
    if (b.has(x)) inter += 1;
  }
  return inter / minSz;
}

interface RawCandidate {
  origId: string;
  source: MergedSourceKey;
  chapterId: string;
  sourceRef: string;
  topic: string;
  type: MergedQuestionType;
  stem: string;
  options: { key: string; text: string }[];
  answer: string[];
  explain: string;
}

function answerNorm(q: RawCandidate): string {
  if (q.type === 'judge') return q.answer[0];
  return q.answer
    .map((k) => normPlain(q.options.find((o) => o.key === k)?.text ?? '').replace(/的/g, ''))
    .sort()
    .join('|');
}

function answerSimilarity(a: RawCandidate, b: RawCandidate, anA: string, anB: string): number {
  if (a.type === 'judge') return anA === anB ? 1 : 0;
  if (anA === anB && anA.length > 0) return 1;
  if (anA.length < 3 || anB.length < 3) return 0;
  const ba = bigrams(anA);
  const bb = bigrams(anB);
  return Math.max(
    jaccard(ba, bb),
    Math.min(anA.length, anB.length) >= 6 ? containment(ba, bb) * 0.9 : 0
  );
}

function buildMergedDataset(): {
  questions: MergedQuestion[];
  stats: MergedDedupStats;
} {
  // 按解析权威度顺序输入：本站原声 > 外专业核心真题 > 本专业同学库 > 外专业补充
  const candidates: RawCandidate[] = [
    ...ALL_QUESTIONS.map((q) => ({
      origId: q.id,
      source: 'ours' as MergedSourceKey,
      chapterId: q.chapterId,
      sourceRef: q.sourceLabel,
      topic: '',
      type: q.type as MergedQuestionType,
      stem: q.stem,
      options: q.options,
      answer: [...q.answer].sort(),
      explain: q.explanation,
    })),
    ...OTHER_MAJOR_ALL_QUESTIONS.filter((q) => q.bank === 'core').map((q) => ({
      origId: q.id,
      source: 'om_core' as MergedSourceKey,
      chapterId: mapOmCoreChapter(q.sec),
      sourceRef: q.secTitle,
      topic: q.topic,
      type: q.type as MergedQuestionType,
      stem: q.stem,
      options: q.options,
      answer: [...q.answer].sort(),
      explain: q.explain,
    })),
    ...PEER_QUESTIONS.map((q) => ({
      origId: q.id,
      source: 'peer' as MergedSourceKey,
      chapterId: q.chapterIndex === 0 ? 'intro' : `ch${q.chapterIndex}`,
      sourceRef: `${PEER_CHAPTERS[q.chapterIndex].shortLabel} · P${q.page}`,
      topic: '',
      type: q.type as MergedQuestionType,
      stem: q.stem,
      options: q.options,
      answer: [...q.answer].sort(),
      explain: q.explanation,
    })),
    ...OTHER_MAJOR_ALL_QUESTIONS.filter((q) => q.bank === 'alt').map((q) => ({
      origId: q.id,
      source: 'om_alt' as MergedSourceKey,
      chapterId: mapOmAltChapter(q.sec),
      sourceRef: `补充·${q.secTitle}`,
      topic: q.topic,
      type: q.type as MergedQuestionType,
      stem: q.stem,
      options: q.options,
      answer: [...q.answer].sort(),
      explain: q.explain,
    })),
  ];

  interface KeptEntry {
    raw: RawCandidate;
    ns: string;
    bg: Set<string>;
    pol: string;
    an: string;
    sources: Set<MergedSourceKey>;
    dupCount: number;
  }

  const kept: KeptEntry[] = [];
  const samples: DedupSamplePair[] = [];
  const rawBySource: Record<MergedSourceKey, number> = {
    ours: 0,
    om_core: 0,
    peer: 0,
    om_alt: 0,
  };

  for (const item of candidates) {
    rawBySource[item.source] += 1;
    const ns = stripShell(item.stem);
    const bg = bigrams(ns);
    const pol = polaritySignature(item.stem);
    const an = answerNorm(item);

    let matched: KeptEntry | null = null;
    let reason = '';

    for (const k of kept) {
      if (k.raw.type !== item.type) continue;
      if (k.pol !== pol) continue;

      const aSim = answerSimilarity(k.raw, item, k.an, an);
      if (aSim < 0.75) continue;

      if (k.ns === ns) {
        matched = k;
        reason = '题干与答案完全相同';
        break;
      }

      const sJac = jaccard(k.bg, bg);
      const sCont = containment(k.bg, bg);
      const minLen = Math.min(k.ns.length, ns.length);

      if (sJac >= 0.54 || (minLen >= 10 && sCont >= 0.8 && aSim >= 0.88)) {
        matched = k;
        reason = `题干与答案高度雷同（相似 ${Math.round(Math.max(sJac, sCont) * 100)}%）`;
        break;
      }
    }

    if (matched) {
      matched.sources.add(item.source);
      matched.dupCount += 1;
      // 若被合并的题带有考点标签而主记录暂无，补充继承考点标签
      if (!matched.raw.topic && item.topic) {
        matched.raw = { ...matched.raw, topic: item.topic };
      }
      samples.push({
        keptId: matched.raw.origId,
        keptSource: matched.raw.source,
        keptStem: matched.raw.stem,
        droppedSource: item.source,
        droppedStem: item.stem,
        reason,
      });
    } else {
      kept.push({
        raw: item,
        ns,
        bg,
        pol,
        an,
        sources: new Set([item.source]),
        dupCount: 0,
      });
    }
  }

  const byType: Record<MergedQuestionType, number> = { single: 0, multi: 0, judge: 0 };
  const byPrimarySource: Record<MergedSourceKey, number> = {
    ours: 0,
    om_core: 0,
    peer: 0,
    om_alt: 0,
  };
  let multiSourceHitCount = 0;

  const questions: MergedQuestion[] = kept.map((k, idx) => {
    const matchedSources = Array.from(k.sources);
    byType[k.raw.type] += 1;
    byPrimarySource[k.raw.source] += 1;
    if (matchedSources.length >= 2) multiSourceHitCount += 1;
    return {
      id: `mg-${idx + 1}`,
      num: idx + 1,
      primarySource: k.raw.source,
      origId: k.raw.origId,
      matchedSources,
      mergedDuplicateCount: k.dupCount,
      chapterId: k.raw.chapterId,
      sourceRef: k.raw.sourceRef,
      topic: k.raw.topic,
      type: k.raw.type,
      stem: k.raw.stem,
      options: k.raw.options,
      answer: k.raw.answer,
      explain: k.raw.explain,
    };
  });

  return {
    questions,
    stats: {
      rawTotal: candidates.length,
      keptTotal: questions.length,
      droppedTotal: samples.length,
      multiSourceHitCount,
      byType,
      byPrimarySource,
      rawBySource,
      samples,
    },
  };
}

const built = buildMergedDataset();

export const MERGED_QUESTIONS: MergedQuestion[] = built.questions;
export const MERGED_DEDUP_STATS: MergedDedupStats = built.stats;
export const MERGED_QUESTION_MAP: Record<string, MergedQuestion> = Object.fromEntries(
  MERGED_QUESTIONS.map((q) => [q.id, q])
);

export function isMergedAnswerCorrect(
  q: MergedQuestion,
  userAns: string[] | undefined
): boolean {
  if (!userAns || userAns.length === 0) return false;
  return [...q.answer].sort().join('') === [...userAns].sort().join('');
}
