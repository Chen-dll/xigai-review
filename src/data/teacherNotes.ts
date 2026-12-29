import { TeacherPageNote } from '../types/exam';
import { TEACHER_NOTES_PART1 } from './teacherNotesPart1';
import { TEACHER_NOTES_PART2 } from './teacherNotesPart2';

/**
 * 习概老师期末划重点逐页勾画清单（P1 → P357 + 2026 重磅补充，共 74 条）
 * 严格依据老师 4 段原声录音（108 分钟）+ 16 张课本红笔勾画照片 + 2023 版电子教材逐字核对补全
 */
export const TEACHER_PAGE_NOTES: TeacherPageNote[] = [
  ...TEACHER_NOTES_PART1,
  ...TEACHER_NOTES_PART2,
];
