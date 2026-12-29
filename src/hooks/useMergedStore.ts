import { useCallback, useEffect, useState } from 'react';

const MERGED_STORAGE_KEY = 'xigai_merged_study_v1';

export interface MergedExamRecord {
  id: string;
  title: string;
  score: number;
  maxScore: number;
  singleScore: number;
  multiScore: number;
  judgeScore: number;
  correctCount: number;
  totalCount: number;
  timestamp: number;
}

export interface MergedStudyState {
  /** 已练题 ID 集合 */
  practicedIds: string[];
  /** 融合专区独立错题本（答错自动收录，重练答对自动移出） */
  wrongIds: string[];
  /** 融合专区独立收藏夹 */
  favoriteIds: string[];
  /** 融合全真模考历史记录 */
  examHistory: MergedExamRecord[];
}

const DEFAULT_MERGED_STATE: MergedStudyState = {
  practicedIds: [],
  wrongIds: [],
  favoriteIds: [],
  examHistory: [],
};

function loadMergedState(): MergedStudyState {
  try {
    const raw = window.localStorage.getItem(MERGED_STORAGE_KEY);
    if (!raw) return DEFAULT_MERGED_STATE;
    const parsed = JSON.parse(raw) as Partial<MergedStudyState>;
    return {
      practicedIds: Array.isArray(parsed.practicedIds) ? parsed.practicedIds : [],
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    };
  } catch {
    return DEFAULT_MERGED_STATE;
  }
}

/**
 * 三库融合去重独立专区本地进度 Hook（独立 localStorage key，与前三个题库彻底隔离）
 */
export function useMergedStore() {
  const [mergedState, setMergedState] = useState<MergedStudyState>(() => loadMergedState());

  useEffect(() => {
    try {
      window.localStorage.setItem(MERGED_STORAGE_KEY, JSON.stringify(mergedState));
    } catch {
      // 忽略隐私模式或配额异常
    }
  }, [mergedState]);

  const recordAnswer = useCallback((qid: string, correct: boolean) => {
    setMergedState((prev) => {
      const practicedIds = prev.practicedIds.includes(qid)
        ? prev.practicedIds
        : [...prev.practicedIds, qid];
      let wrongIds = prev.wrongIds;
      if (!correct && !wrongIds.includes(qid)) {
        wrongIds = [qid, ...wrongIds];
      } else if (correct && wrongIds.includes(qid)) {
        wrongIds = wrongIds.filter((id) => id !== qid);
      }
      return { ...prev, practicedIds, wrongIds };
    });
  }, []);

  const recordExamAttempt = useCallback(
    (record: MergedExamRecord, results: { qid: string; correct: boolean }[]) => {
      setMergedState((prev) => {
        const practicedSet = new Set(prev.practicedIds);
        const wrongSet = new Set(prev.wrongIds);
        for (const r of results) {
          practicedSet.add(r.qid);
          if (!r.correct) wrongSet.add(r.qid);
          else wrongSet.delete(r.qid);
        }
        return {
          ...prev,
          practicedIds: Array.from(practicedSet),
          wrongIds: Array.from(wrongSet),
          examHistory: [record, ...prev.examHistory].slice(0, 20),
        };
      });
    },
    []
  );

  const toggleFavorite = useCallback((qid: string) => {
    setMergedState((prev) => ({
      ...prev,
      favoriteIds: prev.favoriteIds.includes(qid)
        ? prev.favoriteIds.filter((id) => id !== qid)
        : [qid, ...prev.favoriteIds],
    }));
  }, []);

  const removeWrong = useCallback((qid: string) => {
    setMergedState((prev) => ({
      ...prev,
      wrongIds: prev.wrongIds.filter((id) => id !== qid),
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setMergedState(DEFAULT_MERGED_STATE);
  }, []);

  return {
    mergedState,
    recordAnswer,
    recordExamAttempt,
    toggleFavorite,
    removeWrong,
    resetProgress,
  };
}
