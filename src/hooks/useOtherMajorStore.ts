import { useCallback, useEffect, useState } from 'react';
import { OtherMajorBankId } from '../data/otherMajorXigaiData';

const OTHER_MAJOR_STORAGE_KEY = 'xigai_othermajor_study_v1';

export interface OtherMajorQuestionStat {
  attempts: number;
  correct: number;
  streak: number;
  lastCorrect: boolean;
  lastAnsweredAt: number;
}

export interface OtherMajorExamRecord {
  id: string;
  bank: OtherMajorBankId;
  title: string;
  score: number;
  maxScore: number;
  correctCount: number;
  totalCount: number;
  timestamp: number;
}

export interface OtherMajorStudyState {
  /** 每题作答统计（连续答对 2 次记为“已掌握”） */
  stats: Record<string, OtherMajorQuestionStat>;
  /** 独立错题本 ID 集合（手动移出或保留以便反复攻克） */
  wrongIds: string[];
  /** 独立收藏夹 ID 集合 */
  favoriteIds: string[];
  /** 独立题目笔记 */
  notes: Record<string, string>;
  /** 独立模拟考历史 */
  examHistory: OtherMajorExamRecord[];
}

const DEFAULT_STATE: OtherMajorStudyState = {
  stats: {},
  wrongIds: [],
  favoriteIds: [],
  notes: {},
  examHistory: [],
};

function loadState(): OtherMajorStudyState {
  try {
    const raw = window.localStorage.getItem(OTHER_MAJOR_STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<OtherMajorStudyState>;
    return {
      stats: parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

/**
 * 外专业《习概》独立专区进度 Hook（独立 localStorage key，与本站 380 题和本专业 185 题彻底隔离）
 */
export function useOtherMajorStore() {
  const [omState, setOmState] = useState<OtherMajorStudyState>(() => loadState());

  useEffect(() => {
    try {
      window.localStorage.setItem(OTHER_MAJOR_STORAGE_KEY, JSON.stringify(omState));
    } catch {
      // 忽略隐私模式或配额限制
    }
  }, [omState]);

  const recordAnswer = useCallback((qid: string, isCorrect: boolean) => {
    const now = Date.now();
    setOmState((prev) => {
      const old = prev.stats[qid];
      const nextStat: OtherMajorQuestionStat = {
        attempts: (old?.attempts ?? 0) + 1,
        correct: (old?.correct ?? 0) + (isCorrect ? 1 : 0),
        streak: isCorrect ? (old?.streak ?? 0) + 1 : 0,
        lastCorrect: isCorrect,
        lastAnsweredAt: now,
      };
      const wrongIds =
        !isCorrect && !prev.wrongIds.includes(qid) ? [qid, ...prev.wrongIds] : prev.wrongIds;
      return {
        ...prev,
        stats: { ...prev.stats, [qid]: nextStat },
        wrongIds,
      };
    });
  }, []);

  const recordExamAttempt = useCallback(
    (record: OtherMajorExamRecord, results: { qid: string; isCorrect: boolean }[]) => {
      const now = Date.now();
      setOmState((prev) => {
        const nextStats = { ...prev.stats };
        const wrongSet = new Set(prev.wrongIds);
        for (const r of results) {
          const old = nextStats[r.qid];
          nextStats[r.qid] = {
            attempts: (old?.attempts ?? 0) + 1,
            correct: (old?.correct ?? 0) + (r.isCorrect ? 1 : 0),
            streak: r.isCorrect ? (old?.streak ?? 0) + 1 : 0,
            lastCorrect: r.isCorrect,
            lastAnsweredAt: now,
          };
          if (!r.isCorrect) wrongSet.add(r.qid);
        }
        return {
          ...prev,
          stats: nextStats,
          wrongIds: Array.from(wrongSet),
          examHistory: [record, ...prev.examHistory].slice(0, 20),
        };
      });
    },
    []
  );

  const toggleFavorite = useCallback((qid: string) => {
    setOmState((prev) => ({
      ...prev,
      favoriteIds: prev.favoriteIds.includes(qid)
        ? prev.favoriteIds.filter((id) => id !== qid)
        : [qid, ...prev.favoriteIds],
    }));
  }, []);

  const removeWrong = useCallback((qid: string) => {
    setOmState((prev) => ({
      ...prev,
      wrongIds: prev.wrongIds.filter((id) => id !== qid),
    }));
  }, []);

  const saveNote = useCallback((qid: string, text: string) => {
    const trimmed = text.trim();
    setOmState((prev) => {
      const nextNotes = { ...prev.notes };
      if (trimmed) nextNotes[qid] = trimmed;
      else delete nextNotes[qid];
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const clearBankProgress = useCallback((bankPrefix: string) => {
    setOmState((prev) => {
      const stats: Record<string, OtherMajorQuestionStat> = {};
      for (const [k, v] of Object.entries(prev.stats)) {
        if (!k.startsWith(bankPrefix)) stats[k] = v;
      }
      return {
        ...prev,
        stats,
        wrongIds: prev.wrongIds.filter((id) => !id.startsWith(bankPrefix)),
      };
    });
  }, []);

  return {
    omState,
    recordAnswer,
    recordExamAttempt,
    toggleFavorite,
    removeWrong,
    saveNote,
    clearBankProgress,
  };
}
