import { ExamPaper } from '../types/exam';
import { FULL_SINGLES } from './examTeacherFullSingles';
import { FULL_JUDGES, FULL_MULTIS } from './examTeacherFullRest';

export const examTeacherFull: ExamPaper = {
  id: 'teacher-full',
  title: '习概老师全考点 · 地毯式扫雷专项卷',
  subtitle: '单选 90×1 + 多选 30×2 + 判断 60×1 = 180 题 / 210 分 · 覆盖 74 条逐页重点',
  description:
    '不受 90 题篇幅限制，围绕老师 108 分钟原声录音、16 张红笔拍照与 2026 最新补充逐页扫雷，单选/多选/判断多维变式全覆盖，刷完彻底消灭盲区。',
  badge: '180题全考点扫雷',
  durationMinutes: 150,
  questions: [...FULL_SINGLES, ...FULL_MULTIS, ...FULL_JUDGES],
};
