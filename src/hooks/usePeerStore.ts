import { useCallback, useEffect, useState } from 'react';

const PEER_STORAGE_KEY = 'xigai_peer_study_v1';

export interface PeerQuizRecord {
  id: string;
  title: string;
  score: number;
  maxScore: number;
  correctCount: number;
  totalCount: number;
  timestamp: number;
}

export interface PeerStudyState {
  /** 已练过的题目 ID 列表（独立统计 0/185） */
  practicedIds: string[];
  /** 同学题库独立错题本 ID 列表（答错自动收录，重练答对自动移出） */
  wrongIds: string[];
  /** 同学题库独立收藏夹 ID 列表 */
  favoriteIds: string[];
  /** 全库顺刷 1-185 已作答记录 */
  seqAnswers: Record<string, string[]>;
  /** 全库顺刷当前停留题号索引 (0..184) */
  seqCursor: number;
  /** 同学题库独立测验/模考历史记录 */
  quizHistory: PeerQuizRecord[];
}

const DEFAULT_PEER_STATE: PeerStudyState = {
  practicedIds: [],
  wrongIds: [],
  favoriteIds: [],
  seqAnswers: {},
  seqCursor: 0,
  quizHistory: [],
};

function loadPeerState(): PeerStudyState {
  try {
    const raw = window.localStorage.getItem(PEER_STORAGE_KEY);
    if (!raw) return DEFAULT_PEER_STATE;
    const parsed = JSON.parse(raw) as Partial<PeerStudyState>;
    return {
      practicedIds: Array.isArray(parsed.practicedIds) ? parsed.practicedIds : [],
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      seqAnswers: parsed.seqAnswers && typeof parsed.seqAnswers === 'object' ? parsed.seqAnswers : {},
      seqCursor: typeof parsed.seqCursor === 'number' && parsed.seqCursor >= 0 ? parsed.seqCursor : 0,
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
    };
  } catch {
    return DEFAULT_PEER_STATE;
  }
}

/**
 * 同专业同学整理《习概》独立专区的本地进度 Hook（使用独立 storage key，与本站 380 题完全隔离）
 */
export function usePeerStore() {
  const [peerState, setPeerState] = useState<PeerStudyState>(() => loadPeerState());

  useEffect(() => {
    try {
      window.localStorage.setItem(PEER_STORAGE_KEY, JSON.stringify(peerState));
    } catch {
      // 忽略隐私模式或配额异常
    }
  }, [peerState]);

  /** 记录单题练习结果：更新已练集合，答错自动收录进错题本，答对若在错题本则自动移出 */
  const recordQuestionResult = useCallback((qid: string, correct: boolean) => {
    setPeerState((prev) => {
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

  /** 批量记录测验/模考交卷结果 */
  const recordQuizAttempt = useCallback(
    (
      record: PeerQuizRecord,
      results: { qid: string; correct: boolean }[]
    ) => {
      setPeerState((prev) => {
        const practicedSet = new Set(prev.practicedIds);
        const wrongSet = new Set(prev.wrongIds);
        for (const item of results) {
          practicedSet.add(item.qid);
          if (!item.correct) {
            wrongSet.add(item.qid);
          } else {
            wrongSet.delete(item.qid);
          }
        }
        return {
          ...prev,
          practicedIds: Array.from(practicedSet),
          wrongIds: Array.from(wrongSet),
          quizHistory: [record, ...prev.quizHistory].slice(0, 20),
        };
      });
    },
    []
  );

  /** 保存全库顺刷单题答案 */
  const saveSeqAnswer = useCallback((qid: string, ans: string[], correct: boolean) => {
    setPeerState((prev) => {
      const practicedIds = prev.practicedIds.includes(qid)
        ? prev.practicedIds
        : [...prev.practicedIds, qid];
      let wrongIds = prev.wrongIds;
      if (!correct && !wrongIds.includes(qid)) {
        wrongIds = [qid, ...wrongIds];
      } else if (correct && wrongIds.includes(qid)) {
        wrongIds = wrongIds.filter((id) => id !== qid);
      }
      return {
        ...prev,
        practicedIds,
        wrongIds,
        seqAnswers: { ...prev.seqAnswers, [qid]: ans },
      };
    });
  }, []);

  const setSeqCursor = useCallback((idx: number) => {
    setPeerState((prev) => ({ ...prev, seqCursor: idx }));
  }, []);

  const resetSeqProgress = useCallback(() => {
    setPeerState((prev) => ({ ...prev, seqAnswers: {}, seqCursor: 0 }));
  }, []);

  const toggleFavorite = useCallback((qid: string) => {
    setPeerState((prev) => ({
      ...prev,
      favoriteIds: prev.favoriteIds.includes(qid)
        ? prev.favoriteIds.filter((id) => id !== qid)
        : [qid, ...prev.favoriteIds],
    }));
  }, []);

  const removeWrong = useCallback((qid: string) => {
    setPeerState((prev) => ({
      ...prev,
      wrongIds: prev.wrongIds.filter((id) => id !== qid),
    }));
  }, []);

  return {
    peerState,
    recordQuestionResult,
    recordQuizAttempt,
    saveSeqAnswer,
    setSeqCursor,
    resetSeqProgress,
    toggleFavorite,
    removeWrong,
  };
}
