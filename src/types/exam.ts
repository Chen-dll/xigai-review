export type QuestionType = 'single' | 'multi' | 'judge';

export interface Question {
  id: string;
  paperId: string;
  number: number; // 标准卷 1-90，全考点扫雷卷 1-180
  type: QuestionType;
  stem: string;
  options: { key: string; text: string }[]; // 单选/多选 A-D，判断 T(正确·涂A)/F(错误·涂B)
  answer: string[]; // 单选 ['C']，多选 ['A','B','C'] 或 ['A','B','C','D']，判断 ['T'] 或 ['F']
  explanation: string;
  chapterId: string; // intro, ch1..ch17, extra2026
  knowledgeIds: number[]; // 对应全书核心考点编号
  sourceLabel: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  durationMinutes: number;
  questions: Question[];
}

export interface KnowledgePoint {
  id: number;
  chapterId: string;
  title: string;
  textbookPages: string;
  coreText: string; // 2023版教材核实原文精讲（包含可挖空关键词）
  keywords: string[]; // 挖空背诵模式自动遮盖的高频词
  pitfalls: string[]; // 易错陷阱与命题套路
  correctionNote?: string; // 特别提醒或2026最新补充
  audioHighlight?: boolean; // 是否为老师108分钟原声录音或红笔勾画重点
  audioTag?: string; // 标签（如“录音必考”“2026重磅”“红笔勾画”）
}

/** 习概核心数字框架条目（如两个结合、五个中国特色、全过程人民民主三全三最等） */
export interface DigitalFrameworkItem {
  tag: string; // 如 "两个大局" / "五个中国特色" / "两个答案"
  chapter: string;
  textbookPage: string;
  coreContent: string;
  keywords: string[];
  trap: string;
}

/** 习概关键时间节点与重大会议条目 */
export interface TimelineMilestoneItem {
  time: string; // 如 "2012年11月" / "2026年6月"
  event: string;
  significance: string;
  keywords: string[];
  trap: string;
  textbookPage: string;
}

/** 习概全书主线逻辑与2026重磅补充条目 */
export interface LogicChainItem {
  stage: string; // 如 "第一章 · 方向与道路" / "2026重磅补充"
  topic: string;
  coreRule: string;
  keywords: string[];
  classicQuestion: string;
  answerKey: string;
}

export interface TeacherPageNote {
  id: string; // 如 xg-01 .. xg-66
  order: number;
  page: string; // 如 "P1–P2", "P4", "2026补充"
  part: 'core' | 'later' | 'extra2026'; // 核心重仓(导论-十二章) / 后面几章勾画(十三-十七章) / 2026重磅补充
  chapterCode: string; // 导论 / 第一章 .. 第十七章 / 2026补充
  title: string;
  content: string; // 老师勾画并经2023版教材PDF补全核对的完整原句
  keywords: string[]; // 支持挖空背诵的关键词（100%命中正文）
  examTip: string; // 老师原声提醒的考法与一字大坑
  multiTag?: string; // 如 "多选高频" / "老师点名必考" / "一字定对错" / "2026最新"
  relatedKpId?: number; // 关联核心考点编号
  relatedQuestionIds: string[]; // 精确对应本条单页考点的专属考题 ID 白名单（每条 ≥ 3 题）
}

export interface AudioSprintData {
  examRules: string[];
  weightAlert: string;
  digitalFrameworks: DigitalFrameworkItem[];
  milestones: TimelineMilestoneItem[];
  logicChain: LogicChainItem[];
}

export interface ChapterInfo {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  weightHint: string;
}

export interface QualifierTable {
  id: string;
  title: string;
  subtitle: string;
  mnemonic?: string; // 速记口诀
  columns: [string, string];
  rows: { cue: string; answer: string; note?: string }[];
}

export interface ComparisonMatrix {
  id: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
  tip?: string;
}

export interface ExamAttempt {
  id: string;
  paperId: string;
  paperTitle: string;
  mode: 'exam' | 'practice' | 'random' | 'wrong';
  timestamp: number;
  durationSeconds: number;
  totalScore: number;
  maxTotalScore?: number; // 动态卷面满分（标准闭卷 100 分，全考点扫雷卷 210 分）
  singleScore: number;
  multiScore: number;
  judgeScore: number;
  correctCount: number;
  totalCount: number;
  answers: Record<string, string[]>;
}

export interface WrongRecord {
  questionId: string;
  wrongCount: number;
  lastWrongAnswer: string[];
  lastWrongAt: number;
  mastered: boolean;
}

export interface StudyStoreState {
  attempts: ExamAttempt[];
  wrongBook: Record<string, WrongRecord>;
  bookmarks: string[];
  masteredKnowledgeIds: number[];
  checkedTeacherNoteIds: string[];
}
