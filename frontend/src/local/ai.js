/* 챗봇 '호담'의 두뇌 (브라우저 쪽).
 *
 * VITE_AI_URL(Lambda Function URL)이 있으면 일기를 Lambda로 보내고,
 * Lambda가 Google Gemini API로 분석한 결과를 받는다. (lambda/hodam/index.mjs)
 * 주소가 없거나 호출이 실패하면 규칙 기반(키워드) 분석으로 대신한다.
 * 브라우저에는 API 키를 두지 않는다.
 */

const AI_URL = (import.meta.env?.VITE_AI_URL || (typeof process !== 'undefined' ? process.env.AI_URL : '') || '').trim();
const TIMEOUT_MS = {analysis: 25000, portfolio: 70000}; // 실측: 하루 요약 5~12초, 일기 30편 포트폴리오 약 30초

export const aiEnabled = () => Boolean(AI_URL);

async function callLambda(payload) {
  if (!AI_URL) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS[payload.mode]);
  try {
    const res = await fetch(AI_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data !== 'object') {
      console.warn('호담 AI(Lambda) 요청 오류', res.status, data?.error || '');
      return null;
    }
    return data;
  } catch (err) {
    console.warn('호담 AI(Lambda) 호출 실패', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// 공통 데이터
// ---------------------------------------------------------------------------

export const FIELDS = {
  '개발·IT': ['코딩', '개발', '프로그래밍', '파이썬', 'python', '자바', 'java', 'react', '웹', '앱', '서버', '알고리즘',
    '백준', '깃허브', 'github', 'api', '버그', '디버깅', '배포', '데이터베이스', 'sql', '프론트', '백엔드'],
  '데이터·AI': ['데이터', '분석', '머신러닝', '딥러닝', 'ai', '인공지능', '모델', '통계', '시각화', '판다스', '캐글', 'llm', '챗gpt', '프롬프트'],
  '디자인': ['디자인', '피그마', 'figma', '포토샵', '일러스트', 'ui', 'ux', '그림', '드로잉', '폰트', '포스터', '영상편집'],
  '마케팅·기획': ['마케팅', '기획', '홍보', 'sns', '인스타', '브랜딩', '광고', '콘텐츠', '공모전', '아이디어', '시장조사', '설문'],
  '경영·창업': ['창업', '사업', '경영', '회계', '재무', '투자', '주식', '스타트업', '비즈니스', '엑셀', 'ppt'],
  '교육·연구': ['연구', '논문', '실험', '튜터', '과외', '멘토링', '교육', '가르', '학회', '세미나', '리포트', '레포트'],
  '어학·글로벌': ['영어', '토익', '토플', '오픽', '일본어', '중국어', '회화', '교환학생', '번역', '외국어'],
  '공공·사회': ['봉사', '공무원', '행정', '정책', 'ngo', '사회', '복지', '법률', '법학', '자격증'],
  '콘텐츠·창작': ['글쓰기', '블로그', '유튜브', '영상', '사진', '음악', '작곡', '소설', '웹툰', '팟캐스트'],
};

const ACHIEVE_WORDS = ['완료', '완성', '끝냈', '끝났', '마쳤', '마무리', '해냈', '성공', '합격', '통과', '제출', '발표했', '수상',
  '만들었', '배웠', '공부했', '풀었', '읽었', '작성했', '구현', '배포', '참여했', '다녀왔', '수료', '취득',
  '올렸', '정리했', '연습했', '준비했', '도전했', '시연했', '설명했', '해결했', '개선했', '설계했', '분석했', '기여했', '진행했',
  '고쳤', '찾았', '찾아냈', '수정했', '추가했', '바꿨'];

const DEFAULT_RECOMMENDATIONS = {
  '': ['오늘 가장 오래 몰입했던 일을 30분만 더 깊게 파 보기', '관심 가는 분야의 입문 영상 하나 보고 3줄 메모하기'],
  '개발·IT': ['작은 기능 하나를 직접 구현해 깃허브에 커밋해 보기', '알고리즘 문제 1개 풀고 풀이를 정리해 보기'],
  '데이터·AI': ['공개 데이터셋 하나를 골라 간단한 시각화 만들어 보기', '관심 있는 AI 논문/블로그 글 하나 요약해 보기'],
  '디자인': ['좋아하는 앱 화면 하나를 따라 그려 보기(카피 연습)', '오늘 본 디자인 중 인상 깊은 것 3가지 레퍼런스로 모으기'],
  '마케팅·기획': ['자주 쓰는 서비스 하나의 개선 기획안 한 장 써 보기', '관심 브랜드의 SNS 콘텐츠 분석해 보기'],
  '경영·창업': ['관심 기업의 사업 모델을 한 장으로 정리해 보기', '창업 지원 프로그램 공고 하나 찾아보기'],
  '교육·연구': ['관심 주제 논문 초록 2편 읽고 비교해 보기', '배운 내용을 남에게 설명하듯 정리해 보기'],
  '어학·글로벌': ['오늘 하루를 외국어 3문장으로 일기 써 보기', '관심 분야 영어 아티클 하나 읽어 보기'],
  '공공·사회': ['지역 봉사 프로그램 하나 찾아 신청해 보기', '관심 있는 정책 기사 하나 읽고 의견 정리하기'],
  '콘텐츠·창작': ['오늘 경험을 짧은 블로그 글로 써 보기', '1분짜리 숏폼 콘텐츠 기획해 보기'],
};

/* 짧은 키워드가 다른 낱말 속에서 잘못 잡히지 않게 한다.
 * - 영문 키워드(ai, ui, sns …)는 앞뒤가 영문자가 아닐 때만 인정한다.
 * - 한글 키워드는 아래 낱말 안에 들어 있는 경우를 빼고 센다. (예: '데이터베이스'의 '데이터') */
const NOT_KEYWORD = {'데이터': ['데이터베이스'], '사회': ['사회생활'], '영상': ['영상통화']};
function hasWord(lower, word) {
  const w = word.toLowerCase();
  if (/^[a-z0-9]+$/.test(w)) return new RegExp(`(^|[^a-z])${w}($|[^a-z])`).test(lower);
  let text = lower;
  for (const longer of NOT_KEYWORD[w] || []) text = text.split(longer).join(' ');
  return text.includes(w);
}

/* 고르게 n개 고르기: 앞쪽에 몰리지 않도록 처음·끝을 포함해 간격을 두고 뽑는다. */
function spread(list, n) {
  if (list.length <= n) return list;
  if (n === 1) return [list.at(-1)];
  return Array.from({length: n}, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))]);
}

/* 많이 나온 순서로 [값, 횟수] (같으면 먼저 나온 순서) */
function mostCommon(counter) {
  return [...counter.entries()].sort((a, b) => b[1] - a[1]);
}
function count(counter, key) { counter.set(key, (counter.get(key) || 0) + 1); }

function detectFields(text) {
  const lower = text.toLowerCase();
  const scores = new Map();
  for (const [field, words] of Object.entries(FIELDS)) {
    for (const w of words) if (hasWord(lower, w)) count(scores, field);
  }
  return mostCommon(scores).map(([f]) => f);
}

const sentences = text => text.trim().split(/(?<=[.!?。])\s+|\n+/).map(s => s.trim()).filter(Boolean);

function keywordsOf(text, limit = 6) {
  const found = [];
  const lower = text.toLowerCase();
  for (const words of Object.values(FIELDS)) {
    for (const w of words) if (hasWord(lower, w) && !found.includes(w)) found.push(w);
  }
  return found.slice(0, limit);
}

// ---------------------------------------------------------------------------
// 1) 하루 요약 + 추가 질문 + 분야 추천
// ---------------------------------------------------------------------------

export async function analyzeEntry(profile, content, followups) {
  const result = await callLambda({mode: 'analysis', profile, content, followups: followups || []});
  if (result) {
    if (profile.interest) { result.suggested_fields = []; result.field_message = ''; }
    return result;
  }
  return fallbackAnalysis(profile, content, followups);
}

export function fallbackAnalysis(profile, content, followups) {
  const text = content + ' ' + (followups || []).map(f => f.a || '').join(' ');
  const sents = sentences(text);
  const interest = profile.interest || '';
  const fields = detectFields(text);
  let achieveSents = sents.filter(s => ACHIEVE_WORDS.some(w => s.includes(w)));
  const interestWords = interest.split(' / ').flatMap(x => FIELDS[x] || []);
  if (interestWords.length) {
    const related = achieveSents.filter(s => interestWords.some(w => hasWord(s.toLowerCase(), w)));
    achieveSents = [...related, ...achieveSents.filter(s => !related.includes(s))];
  }
  const achieved = achieveSents.length > 0;
  const keywords = keywordsOf(text);

  let headline;
  if (achieved) {
    let core = achieveSents[0].replace(/[.!?。~]+$/, '').replace(/^(오늘은|오늘도|오늘)\s*/, '');
    core = core.slice(0, 40) + (core.length > 40 ? '…' : '');
    headline = `오늘은 「${core}」 해냄!`;
  } else {
    headline = '오늘도 기록을 남긴 것만으로 한 걸음 나아갔어요.';
  }

  let summary = (sents.length ? sents.slice(0, 2) : [content.slice(0, 80)]).join(' ');
  if (summary.length > 160) summary = summary.slice(0, 160) + '…';
  if (interest) summary = `[${interest} 관점] ` + summary;

  const selectedRecs = interest.split(' / ').flatMap(x => DEFAULT_RECOMMENDATIONS[x] || []);
  const recs = selectedRecs.length ? [...new Set(selectedRecs)].slice(0, 3) : (DEFAULT_RECOMMENDATIONS[fields[0] || ''] || DEFAULT_RECOMMENDATIONS['']);

  const followupQs = [];
  if (content.length < 120) followupQs.push('오늘 한 일을 조금 더 자세히 알려 줄래요? 무엇을, 왜 했나요?');
  if (achieved && !/\d/.test(text)) followupQs.push('결과를 숫자로 표현한다면? (예: 몇 개, 몇 시간, 몇 % 개선)');
  if (!['배웠', '깨달', '느꼈', '알게', '아쉬'].some(w => text.includes(w))) followupQs.push('오늘 새로 배운 점이나 아쉬웠던 점은 무엇인가요?');

  let suggested = [], fieldMsg = '';
  if (!interest) {
    suggested = fields.length ? fields.slice(0, 3) : ['콘텐츠·창작', '마케팅·기획'];
    fieldMsg = `오늘 이런 활동을 했네요! '${suggested[0]}' 분야는 어때요?`;
  }

  return {
    achieved,
    headline,
    summary,
    achievements: achieveSents.slice(0, 3).map(s => s.slice(0, 80)),
    skills: fields.slice(0, 3),
    keywords,
    question: achieved ? '' : '오늘 하루 중 가장 오래 집중했던 순간은 언제였나요?',
    recommendations: achieved ? recs.slice(0, 1) : recs.slice(0, 2),
    followup_questions: followupQs.slice(0, 3),
    suggested_fields: suggested,
    field_message: fieldMsg,
    source: 'rule',
  };
}

// ---------------------------------------------------------------------------
// 2) 포트폴리오 (최종 / 중간)
// ---------------------------------------------------------------------------

export async function generatePortfolio(profile, entries, kind = 'final') {
  const result = await callLambda({mode: 'portfolio', profile, kind, entries: entries.map(e => ({
    entry_date: e.entry_date, title: e.title, content: e.content, followups: e.followups,
    analysis: {headline: e.analysis?.headline, summary: e.analysis?.summary},
  }))});
  return result || fallbackPortfolio(profile, entries, kind);
}

/* 기본 요약 제목 '오늘은 「…」 해냄!'에서 「」 안의 내용만 꺼낸다. (대출증·대표 경험 제목용) */
function plainHeadline(headline) {
  const h = String(headline || '');
  const m = /「(.+)」/.exec(h);
  return (m ? m[1] : h.replace(/^오늘은\s*/, '')).trim();
}

function fallbackPortfolio(profile, entries, kind) {
  const interest = profile.interest || '나의 경험';
  const nickname = profile.nickname || '나';
  const skills = new Map(), keywords = new Map();
  let highlights = [];
  for (const e of entries) {
    const a = e.analysis || {};
    (a.skills || []).forEach(s => count(skills, s));
    (a.keywords || []).forEach(k => count(keywords, k));
    if (a.achieved) {
      highlights.push({date: e.entry_date, title: plainHeadline(a.headline),
        description: (a.achievements?.length ? a.achievements : [a.summary || ''])[0]});
    }
  }
  if (!highlights.length) {
    highlights = entries.slice(0, 5).map(e => ({date: e.entry_date, title: e.title || '기록', description: e.content.slice(0, 80)}));
  }
  const topSkills = mostCommon(skills).slice(0, 5).map(([s]) => s);
  const topKw = mostCommon(keywords).slice(0, 6).map(([k]) => k);
  const achievedN = entries.filter(e => e.analysis?.achieved).length;
  const first = entries[0]?.entry_date || '-', last = entries.at(-1)?.entry_date || '-';
  const known = DEFAULT_RECOMMENDATIONS[profile.interest || ''];
  return {
    title: `${nickname}의 ${interest} 성장 기록`,
    subtitle: `${first} ~ ${last}, ${entries.length}일의 일기로 엮은 ${kind === 'final' ? '포트폴리오' : '중간 포트폴리오'}`,
    introduction: (`${profile.major || ''} 전공으로 ${interest} 분야에 관심을 두고 ${entries.length}일 동안 매일의 경험을 기록했다. ` +
      `그중 ${achievedN}일은 구체적인 성과를 남겼으며, ${topKw.length ? topKw.slice(0, 3).join(', ') + ' 등' : '다양한 활동'}을 중심으로 꾸준히 역량을 쌓았다.`).trim(),
    core_competencies: topSkills.length ? topSkills.map(s => `${s} — 기록 ${skills.get(s)}회에서 드러남`)
      : [`꾸준함 — ${entries.length}일 연속 기록`],
    highlights: spread(highlights, 8),
    growth_story: `기록 초반에는 ${first}부터 하루를 돌아보는 습관을 만들었고, 이후 ${topKw.length ? topKw.slice(0, 4).join(', ') + ' 등' : '여러 활동'}으로 ` +
      '관심의 폭을 넓혔다. 매일 남긴 요약과 추가 질문 답변을 통해 경험을 \'상황-행동-결과\'로 정리하는 힘을 길렀다.',
    recommended_roles: known ? [`${interest} 관련 인턴`, `${interest} 프로젝트 팀원`] : ['대외활동 기획 팀원', '프로젝트 팀원'],
    next_steps: ['대표 경험 1개를 골라 결과물(링크·사진)과 함께 정리하기', '관심사 매칭으로 함께할 팀원 찾기'],
    source: 'rule',
  };
}
