import { Question } from '../types/exam';

/**
 * 构造单选题（4 选项 A-D，单选 1 分）
 */
export function sq(
  paperId: string,
  id: string,
  number: number,
  stem: string,
  opts: [string, string, string, string],
  answer: 'A' | 'B' | 'C' | 'D',
  explanation: string,
  chapterId: string,
  knowledgeIds: number[],
  sourceLabel: string
): Question {
  return {
    id,
    paperId,
    number,
    type: 'single',
    stem,
    options: [
      { key: 'A', text: opts[0] },
      { key: 'B', text: opts[1] },
      { key: 'C', text: opts[2] },
      { key: 'D', text: opts[3] },
    ],
    answer: [answer],
    explanation,
    chapterId,
    knowledgeIds,
    sourceLabel,
  };
}

/**
 * 构造多选题（4 选项 A-D，全对 2 分，少选/多选/错选均 0 分）
 */
export function mq(
  paperId: string,
  id: string,
  number: number,
  stem: string,
  opts: [string, string, string, string],
  answer: ('A' | 'B' | 'C' | 'D')[],
  explanation: string,
  chapterId: string,
  knowledgeIds: number[],
  sourceLabel: string
): Question {
  return {
    id,
    paperId,
    number,
    type: 'multi',
    stem,
    options: [
      { key: 'A', text: opts[0] },
      { key: 'B', text: opts[1] },
      { key: 'C', text: opts[2] },
      { key: 'D', text: opts[3] },
    ],
    answer,
    explanation,
    chapterId,
    knowledgeIds,
    sourceLabel,
  };
}

/**
 * 构造判断题（机读卡正确涂 A、错误涂 B，1 分）
 */
export function jq(
  paperId: string,
  id: string,
  number: number,
  stem: string,
  answer: 'T' | 'F',
  explanation: string,
  chapterId: string,
  knowledgeIds: number[],
  sourceLabel: string
): Question {
  return {
    id,
    paperId,
    number,
    type: 'judge',
    stem,
    options: [
      { key: 'T', text: '正确（√ · 机读卡涂 A）' },
      { key: 'F', text: '错误（× · 机读卡涂 B）' },
    ],
    answer: [answer],
    explanation,
    chapterId,
    knowledgeIds,
    sourceLabel,
  };
}
