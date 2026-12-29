import assert from 'node:assert/strict';
import { ALL_PAPERS, ALL_QUESTIONS, QUESTION_MAP, generateRandomExam, gradeExam, isAnswerCorrect } from '../src/data';
import { AUDIO_SPRINT_DATA, CHAPTERS, KNOWLEDGE_POINTS } from '../src/data/knowledgeBase';
import {
  MERGED_DEDUP_STATS,
  MERGED_QUESTIONS,
  isMergedAnswerCorrect,
} from '../src/data/mergedXigaiData';
import {
  OTHER_MAJOR_ALL_QUESTIONS,
  OTHER_MAJOR_ALT_QUESTIONS,
  OTHER_MAJOR_CORE_QUESTIONS,
  OTHER_MAJOR_SECTIONS,
  isOtherMajorAnswerCorrect,
} from '../src/data/otherMajorXigaiData';
import {
  PEER_CHAPTERS,
  PEER_POINT_MAP,
  PEER_POINTS,
  PEER_QUESTIONS,
  isPeerAnswerCorrect,
} from '../src/data/peerXigaiData';
import { TEACHER_PAGE_NOTES } from '../src/data/teacherNotes';

const validChapterIds = new Set(CHAPTERS.map((c) => c.id));
const validKpIds = new Set(KNOWLEDGE_POINTS.map((k) => k.id));

console.log('1. 校验 56 个全书核心考点（导论→第十七章 + 2026 补充）与章节映射...');
assert.equal(KNOWLEDGE_POINTS.length, 56, '核心考点应为 56 个');
const kpSeen = new Set<number>();
for (const kp of KNOWLEDGE_POINTS) {
  assert.ok(!kpSeen.has(kp.id), `重复考点 ID: ${kp.id}`);
  kpSeen.add(kp.id);
  assert.ok(validChapterIds.has(kp.chapterId), `考点 ${kp.id} 章节无效: ${kp.chapterId}`);
  assert.ok(kp.coreText.length > 20, `考点 ${kp.id} 原文过短`);
  assert.ok(kp.keywords.length > 0, `考点 ${kp.id} 缺少挖空关键词`);
  assert.ok(
    kp.keywords.every((kw) => kp.coreText.includes(kw)),
    `考点 ${kp.id} 存在未命中正文的关键词: ${kp.keywords.filter((kw) => !kp.coreText.includes(kw)).join(', ')}`
  );
}

console.log('1.5 校验习概三大专题速记数据完整性...');
assert.ok(AUDIO_SPRINT_DATA.digitalFrameworks.length >= 10, '数字框架至少 10 组');
assert.ok(AUDIO_SPRINT_DATA.milestones.length >= 8, '关键时间节点至少 8 条');
assert.ok(AUDIO_SPRINT_DATA.logicChain.length >= 4, '全书逻辑铁链至少 4 条');
for (const df of AUDIO_SPRINT_DATA.digitalFrameworks) {
  assert.ok(
    df.keywords.every((kw) => df.coreContent.includes(kw)),
    `数字框架 ${df.tag} 存在未命中关键词: ${df.keywords.filter((kw) => !df.coreContent.includes(kw)).join(', ')}`
  );
}
for (const ms of AUDIO_SPRINT_DATA.milestones) {
  assert.ok(
    ms.keywords.every((kw) => ms.significance.includes(kw)),
    `时间节点 ${ms.event} 存在未命中关键词: ${ms.keywords.filter((kw) => !ms.significance.includes(kw)).join(', ')}`
  );
}
for (const lc of AUDIO_SPRINT_DATA.logicChain) {
  assert.ok(
    lc.keywords.every((kw) => lc.coreRule.includes(kw)),
    `逻辑铁链 ${lc.topic} 存在未命中关键词: ${lc.keywords.filter((kw) => !lc.coreRule.includes(kw)).join(', ')}`
  );
}

console.log('1.6 校验老师逐页勾画清单（P1→P357 + 2026 补充 共 74 条，每条 ≥ 3 道精准白名单题）...');
assert.equal(TEACHER_PAGE_NOTES.length, 74, '老师逐页勾画清单应为 74 条');
const noteIdSeen = new Set<string>();
TEACHER_PAGE_NOTES.forEach((n, idx) => {
  assert.ok(!noteIdSeen.has(n.id), `重复老师逐页重点 ID: ${n.id}`);
  noteIdSeen.add(n.id);
  assert.equal(n.order, idx + 1, `老师逐页重点序号不连续: ${n.id}`);
  assert.ok(n.keywords.length > 0, `老师逐页重点缺少挖空词: ${n.id}`);
  assert.ok(
    n.keywords.every((kw) => n.content.includes(kw)),
    `老师逐页重点存在未命中正文的关键词: ${n.id} -> ${n.keywords.filter((kw) => !n.content.includes(kw)).join(', ')}`
  );
  if (n.relatedKpId !== undefined) {
    assert.ok(validKpIds.has(n.relatedKpId), `老师逐页重点关联考点无效: ${n.id} -> ${n.relatedKpId}`);
  }
  assert.ok(
    n.relatedQuestionIds.length >= 3,
    `老师逐页重点精准题目数不足 3 题: ${n.id} (当前 ${n.relatedQuestionIds.length} 题)`
  );
  assert.equal(
    new Set(n.relatedQuestionIds).size,
    n.relatedQuestionIds.length,
    `老师逐页重点存在重复题目 ID: ${n.id}`
  );
  for (const qid of n.relatedQuestionIds) {
    assert.ok(Boolean(QUESTION_MAP[qid]), `老师逐页重点引用了不存在的题目 ID: ${n.id} -> ${qid}`);
  }
});

console.log('2. 校验 4 套全真标准试卷（每套严格 90 题 / 100 分）+ 拓展题库池共 380 题...');
assert.equal(ALL_PAPERS.length, 4, '应有 4 套全真标准试卷（押题 A/B 卷 + 扫雷 C/D 卷）');
assert.equal(ALL_QUESTIONS.length, 380, '总题库应为 380 题（4 套 90 题卷 = 360 题 + 20 题拓展池）');

const seenIds = new Set<string>();
for (const paper of ALL_PAPERS) {
  const singles = paper.questions.filter((q) => q.type === 'single');
  const multis = paper.questions.filter((q) => q.type === 'multi');
  const judges = paper.questions.filter((q) => q.type === 'judge');

  assert.equal(paper.durationMinutes, 95, `${paper.title} 考试时长应为 95 分钟`);
  assert.equal(paper.questions.length, 90, `${paper.title} 应为 90 题`);
  assert.equal(singles.length, 40, `${paper.title} 单选应为 40 题`);
  assert.equal(multis.length, 10, `${paper.title} 多选应为 10 题`);
  assert.equal(judges.length, 40, `${paper.title} 判断应为 40 题`);

  // 确认题号顺序严格为 1-40 单选、41-50 多选、51-90 判断
  paper.questions.forEach((q, idx) => {
    assert.equal(q.number, idx + 1, `${paper.title} 题号不连续: ${q.id}`);
    if (idx < 40) assert.equal(q.type, 'single', `${paper.title} 第 ${idx + 1} 题应为单选`);
    else if (idx < 50) assert.equal(q.type, 'multi', `${paper.title} 第 ${idx + 1} 题应为多选`);
    else assert.equal(q.type, 'judge', `${paper.title} 第 ${idx + 1} 题应为判断`);
  });

  // 确认每套卷均包含老师特别提醒的“4选4全选题”
  assert.ok(
    multis.some((m) => m.answer.length === 4),
    `${paper.title} 应包含至少 1 道 4 选 4 全选多选题（呼应老师考前提醒）`
  );

  const perfectAnswers: Record<string, string[]> = {};
  for (const q of paper.questions) {
    assert.ok(!seenIds.has(q.id), `重复题目 ID: ${q.id}`);
    seenIds.add(q.id);
    assert.ok(q.stem.trim().length > 5, `题干过短: ${q.id}`);
    assert.ok(
      !/[（(][\s\u3000]*[√×xXa-dA-D]+[\s\u3000]*[）)]/.test(q.stem),
      `题干括号残留答案标记: ${q.id} -> ${q.stem}`
    );
    assert.ok(q.explanation.trim().length >= 24, `解析过短不够具体: ${q.id} (${q.explanation.trim().length}字)`);
    for (const bad of [
      '可点击下方关联考点',
      '本题表述错误（注意核对',
      '本题表述正确。可点击',
      '请结合对应考点原文与关键词加深记忆',
      '多选题须完全选对才计 2 分。',
    ]) {
      assert.ok(!q.explanation.includes(bad), `解析存在敷衍模板文案: ${q.id} -> ${bad}`);
    }
    assert.ok(validChapterIds.has(q.chapterId), `章节无效: ${q.id} -> ${q.chapterId}`);
    for (const kpId of q.knowledgeIds) {
      assert.ok(validKpIds.has(kpId), `考点 ID 无效: ${q.id} -> ${kpId}`);
    }

    if (q.type === 'judge') {
      assert.equal(q.options.length, 2, `判断题选项数应为 2: ${q.id}`);
      assert.equal(q.answer.length, 1, `判断题答案应为 1 项: ${q.id}`);
      assert.ok(['T', 'F'].includes(q.answer[0]), `判断题答案非法: ${q.id}`);
    } else {
      assert.equal(q.options.length, 4, `选择题选项数应为 4: ${q.id}`);
      const optKeys = new Set(q.options.map((o) => o.key));
      for (const a of q.answer) {
        assert.ok(optKeys.has(a), `答案字母不在选项中: ${q.id} -> ${a}`);
      }
      if (q.type === 'single') {
        assert.equal(q.answer.length, 1, `单选题答案应为 1 项: ${q.id}`);
      } else {
        assert.ok(q.answer.length >= 2 && q.answer.length <= 4, `多选题答案应为 2-4 项: ${q.id}`);
      }
    }
    perfectAnswers[q.id] = [...q.answer];
  }

  const grade = gradeExam(paper.questions, perfectAnswers);
  const expectedSingle = singles.length;
  const expectedMulti = multis.length * 2;
  const expectedJudge = judges.length;
  assert.equal(grade.singleScore, expectedSingle);
  assert.equal(grade.multiScore, expectedMulti);
  assert.equal(grade.judgeScore, expectedJudge);
  assert.equal(grade.totalScore, expectedSingle + expectedMulti + expectedJudge);
  assert.equal(grade.maxTotalScore, expectedSingle + expectedMulti + expectedJudge);
}

console.log('3. 校验多选题严苛判分逻辑（少选/多选/错选均 0 分）...');
const sampleMulti = ALL_PAPERS[0].questions.find((q) => q.type === 'multi' && q.answer.length >= 3)!;
assert.equal(isAnswerCorrect(sampleMulti, sampleMulti.answer), true);
assert.equal(isAnswerCorrect(sampleMulti, [sampleMulti.answer[0]]), false);
assert.equal(isAnswerCorrect(sampleMulti, [...sampleMulti.answer].reverse()), true);

console.log('4. 校验智能随机组卷（40单选+10多选+40判断=90题且不重复）...');
const rnd = generateRandomExam();
assert.equal(rnd.questions.length, 90);
assert.equal(new Set(rnd.questions.map((q) => q.id)).size, 90);
assert.equal(rnd.questions.filter((q) => q.type === 'single').length, 40);
assert.equal(rnd.questions.filter((q) => q.type === 'multi').length, 10);
assert.equal(rnd.questions.filter((q) => q.type === 'judge').length, 40);

console.log('5. 校验同专业同学独立习概专区（185 题 + 79 组考点，与本站 380 题零重叠隔离）...');
assert.equal(PEER_CHAPTERS.length, 15, '同学题库应有 15 章（导论→第十四章）');
assert.equal(PEER_POINTS.length, 79, '同学题库应有 79 组标记考点');
assert.equal(PEER_QUESTIONS.length, 185, '同学题库应有 185 题');
assert.equal(PEER_QUESTIONS.filter((q) => q.type === 'single').length, 79, '同学题库单选应为 79 题');
assert.equal(PEER_QUESTIONS.filter((q) => q.type === 'multi').length, 27, '同学题库多选应为 27 题');
assert.equal(PEER_QUESTIONS.filter((q) => q.type === 'judge').length, 79, '同学题库判断应为 79 题');

const peerSeen = new Set<string>();
for (const pq of PEER_QUESTIONS) {
  assert.ok(!peerSeen.has(pq.id), `同学题库重复 ID: ${pq.id}`);
  assert.ok(!QUESTION_MAP[pq.id], `同学题库 ID 不得与本站题库冲突: ${pq.id}`);
  peerSeen.add(pq.id);
  assert.ok(Boolean(PEER_POINT_MAP[pq.pointId]), `同学题库关联考点缺失: ${pq.id} -> ${pq.pointId}`);
  assert.ok(pq.chapterIndex >= 0 && pq.chapterIndex < PEER_CHAPTERS.length, `同学题库章节越界: ${pq.id}`);
  assert.equal(isPeerAnswerCorrect(pq, pq.answer), true, `同学题库判分异常: ${pq.id}`);
}

console.log('6. 校验外专业独立习概真题专区（核心 384 + 补充 163 = 547 题，与前两库三方零重叠隔离）...');
assert.equal(OTHER_MAJOR_SECTIONS.core.length, 18, '外专业核心题库应有 18 章');
assert.equal(OTHER_MAJOR_SECTIONS.alt.length, 15, '外专业补充题库应有 15 章');
assert.equal(OTHER_MAJOR_CORE_QUESTIONS.length, 384, '外专业核心题库应为 384 题');
assert.equal(OTHER_MAJOR_ALT_QUESTIONS.length, 163, '外专业补充题库应为 163 题');
assert.equal(OTHER_MAJOR_ALL_QUESTIONS.length, 547, '外专业总题量应为 547 题');

const omSeen = new Set<string>();
for (const oq of OTHER_MAJOR_ALL_QUESTIONS) {
  assert.ok(!omSeen.has(oq.id), `外专业题库重复 ID: ${oq.id}`);
  assert.ok(!QUESTION_MAP[oq.id], `外专业 ID 不得与本站冲突: ${oq.id}`);
  assert.ok(!peerSeen.has(oq.id), `外专业 ID 不得与本专业同学库冲突: ${oq.id}`);
  omSeen.add(oq.id);
  assert.ok(oq.options.length >= 2, `外专业题目选项不足: ${oq.id}`);
  assert.equal(isOtherMajorAnswerCorrect(oq, oq.answer), true, `外专业题库判分异常: ${oq.id}`);
}

console.log('7. 校验三库融合智能去重独立专区（零误杀、ID 隔离、90 题模考可抽满）...');
assert.equal(
  MERGED_DEDUP_STATS.rawTotal,
  ALL_QUESTIONS.length + PEER_QUESTIONS.length + OTHER_MAJOR_ALL_QUESTIONS.length,
  '融合原始题量应等于三库之和 (1112)'
);
assert.equal(
  MERGED_DEDUP_STATS.keptTotal + MERGED_DEDUP_STATS.droppedTotal,
  MERGED_DEDUP_STATS.rawTotal,
  '保留数 + 去重数应等于原始总数'
);
assert.ok(MERGED_DEDUP_STATS.droppedTotal >= 70, `去重数应合理清除重复题，当前: ${MERGED_DEDUP_STATS.droppedTotal}`);
assert.ok(MERGED_DEDUP_STATS.byType.single >= 40, '融合库单选应足够抽 90 题卷');
assert.ok(MERGED_DEDUP_STATS.byType.multi >= 10, '融合库多选应足够抽 90 题卷');
assert.ok(MERGED_DEDUP_STATS.byType.judge >= 40, '融合库判断应足够抽 90 题卷');
// 确认反向题（公有制 vs 非公有制）未被误合并
const hasPub = MERGED_QUESTIONS.some((q) => q.origId === 'b-m04');
const hasNonPub = MERGED_QUESTIONS.some((q) => q.origId === 'f-m19');
assert.ok(hasPub && hasNonPub, '公有制与非公有制反向多选题绝不可被误去重');
for (const mqItem of MERGED_QUESTIONS) {
  assert.ok(mqItem.id.startsWith('mg-'), `融合题 ID 前缀应独立: ${mqItem.id}`);
  assert.equal(isMergedAnswerCorrect(mqItem, mqItem.answer), true, `融合题判分异常: ${mqItem.id}`);
}

console.log(
  `✅ 全部校验通过！四大独立体系 100% 隔离达标：本站 380 题 | 本专业同学库 185 题 | 外专业真题库 547 题 | 三库融合去重库 ${MERGED_DEDUP_STATS.keptTotal} 题（剔除 ${MERGED_DEDUP_STATS.droppedTotal} 道重复，跨库共中 ${MERGED_DEDUP_STATS.multiSourceHitCount} 母题）。`
);
