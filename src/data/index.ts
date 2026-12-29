import { ExamPaper, Question } from '../types/exam';
import { examAudioFocusA } from './examAudioFocusA';
import { examAudioFocusB } from './examAudioFocusB';
import {
  EXTRA_POOL_QUESTIONS,
  examTeacherSweepC,
  examTeacherSweepD,
} from './examTeacherFull';

/** 全部 4 套固定试卷均严格遵循真实闭卷结构：单选 40×1 + 多选 10×2 + 判断 40×1 = 90 题 / 100 分 / 95 分钟 */
export const ALL_PAPERS: ExamPaper[] = [
  examAudioFocusA,
  examAudioFocusB,
  examTeacherSweepC,
  examTeacherSweepD,
];

/** 总题库（4 套标准 90 题卷 = 360 题 + 20 题拓展池 = 380 题，供老师重点精准挂题与智能随机组卷使用） */
export const ALL_QUESTIONS: Question[] = [
  ...ALL_PAPERS.flatMap((p) => p.questions),
  ...EXTRA_POOL_QUESTIONS,
];

export const QUESTION_MAP: Record<string, Question> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q])
);

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 按习概期末真实闭卷配比（单选 40×1 + 多选 10×2 + 判断 40×1 = 90 题 / 100 分 / 95 分钟）生成智能随机组卷
 */
export function generateRandomExam(): ExamPaper {
  const singles = shuffle(ALL_QUESTIONS.filter((q) => q.type === 'single')).slice(0, 40);
  const multis = shuffle(ALL_QUESTIONS.filter((q) => q.type === 'multi')).slice(0, 10);
  const judges = shuffle(ALL_QUESTIONS.filter((q) => q.type === 'judge')).slice(0, 40);

  const combined = [...singles, ...multis, ...judges].map((q, idx) => ({
    ...q,
    number: idx + 1,
  }));

  return {
    id: `random-${Date.now()}`,
    title: '习概智能随机全真模拟卷',
    subtitle: `从 ${ALL_QUESTIONS.length} 题总库随机抽取 · 单选40 + 多选10 + 判断40`,
    description: '严格按照 2027年1月7日闭卷考试题型与分值配比不重复抽题（含老师 4 段原声划重点与 2026 补充），适合考前冲刺反复演练。',
    badge: '随机组卷',
    durationMinutes: 95,
    questions: combined,
  };
}

/**
 * 严格按真实机读卡标准判分：单选 1 分，多选全对 2 分（多选/少选/错选均 0 分），判断 1 分
 */
export function isAnswerCorrect(q: Question, userAns: string[] | undefined): boolean {
  if (!userAns || userAns.length === 0) return false;
  const a = [...q.answer].sort().join('');
  const b = [...userAns].sort().join('');
  return a === b;
}

export function gradeExam(questions: Question[], answers: Record<string, string[]>) {
  let singleScore = 0;
  let multiScore = 0;
  let judgeScore = 0;
  let maxSingleScore = 0;
  let maxMultiScore = 0;
  let maxJudgeScore = 0;
  let correctCount = 0;

  for (const q of questions) {
    if (q.type === 'single') maxSingleScore += 1;
    else if (q.type === 'multi') maxMultiScore += 2;
    else maxJudgeScore += 1;

    if (isAnswerCorrect(q, answers[q.id])) {
      correctCount += 1;
      if (q.type === 'single') singleScore += 1;
      else if (q.type === 'multi') multiScore += 2;
      else judgeScore += 1;
    }
  }

  return {
    singleScore,
    multiScore,
    judgeScore,
    totalScore: singleScore + multiScore + judgeScore,
    maxSingleScore,
    maxMultiScore,
    maxJudgeScore,
    maxTotalScore: maxSingleScore + maxMultiScore + maxJudgeScore,
    correctCount,
    totalCount: questions.length,
  };
}
