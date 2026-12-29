import { ExamPaper, Question } from '../types/exam';
import { FULL_SINGLES } from './examTeacherFullSingles';
import { FULL_JUDGES, FULL_MULTIS } from './examTeacherFullRest';

/**
 * 从题量最集中的核心大章中划出 10 单选 + 10 多选进入拓展题库池（仍保留在总题库与老师重点精准题白名单中，供随机组卷与考点卡片使用）；
 * 其余 80 单选 + 20 多选 + 80 判断按章节奇偶交错均分为两套严格符合真实闭卷形式（40单+10多+40判=90题/100分/95分钟）的 C 卷与 D 卷。
 */
const EXTRA_SINGLE_IDS = new Set([
  'f-s03', 'f-s10', 'f-s18', 'f-s22', 'f-s31',
  'f-s37', 'f-s44', 'f-s52', 'f-s58', 'f-s64',
]);

const EXTRA_MULTI_IDS = new Set([
  'f-m03', 'f-m05', 'f-m07', 'f-m09', 'f-m11',
  'f-m13', 'f-m15', 'f-m17', 'f-m19', 'f-m22',
]);

const sweepSingles = FULL_SINGLES.filter((q) => !EXTRA_SINGLE_IDS.has(q.id));
const sweepMultis = FULL_MULTIS.filter((q) => !EXTRA_MULTI_IDS.has(q.id));
const sweepJudges = FULL_JUDGES;

function renumberPaperQuestions(
  questions: Question[],
  paperId: string,
  paperLabel: string
): Question[] {
  return questions.map((q, idx) => ({
    ...q,
    paperId,
    paperLabel,
    number: idx + 1,
  }));
}

const sweepCQuestions = renumberPaperQuestions(
  [
    ...sweepSingles.filter((_, idx) => idx % 2 === 0),
    ...sweepMultis.filter((_, idx) => idx % 2 === 0),
    ...sweepJudges.filter((_, idx) => idx % 2 === 0),
  ],
  'teacher-sweep-c',
  '全考点扫雷卷 C'
);

const sweepDQuestions = renumberPaperQuestions(
  [
    ...sweepSingles.filter((_, idx) => idx % 2 === 1),
    ...sweepMultis.filter((_, idx) => idx % 2 === 1),
    ...sweepJudges.filter((_, idx) => idx % 2 === 1),
  ],
  'teacher-sweep-d',
  '全考点扫雷卷 D'
);

/** 拓展题库池（20 题：10 单选 + 10 多选），供「老师重点」逐页卡片刷题与「智能随机组卷」抽取 */
export const EXTRA_POOL_QUESTIONS: Question[] = [
  ...FULL_SINGLES.filter((q) => EXTRA_SINGLE_IDS.has(q.id)),
  ...FULL_MULTIS.filter((q) => EXTRA_MULTI_IDS.has(q.id)),
].map((q, idx) => ({
  ...q,
  paperId: 'extra-pool',
  paperLabel: '全考点拓展题库',
  number: idx + 1,
}));

export const examTeacherSweepC: ExamPaper = {
  id: 'teacher-sweep-c',
  title: '习概全考点扫雷卷 C（全真标准卷）',
  subtitle: '单选 40×1 + 多选 10×2 + 判断 40×1 = 90 题 / 100 分 · 95 分钟',
  description:
    '严格按真实闭卷结构编排的扫雷上卷，奇偶均衡覆盖导论至第十七章与 2026 最新补充，聚焦老师原声逐页盲区与一字陷阱。',
  badge: '全真扫雷 C 卷',
  durationMinutes: 95,
  questions: sweepCQuestions,
};

export const examTeacherSweepD: ExamPaper = {
  id: 'teacher-sweep-d',
  title: '习概全考点扫雷卷 D（全真标准卷）',
  subtitle: '单选 40×1 + 多选 10×2 + 判断 40×1 = 90 题 / 100 分 · 95 分钟',
  description:
    '严格按真实闭卷结构编排的扫雷下卷，与 C 卷互补覆盖全部 74 条老师逐页勾画与 16 张红笔拍照，考前刷完彻底扫清死角。',
  badge: '全真扫雷 D 卷',
  durationMinutes: 95,
  questions: sweepDQuestions,
};
