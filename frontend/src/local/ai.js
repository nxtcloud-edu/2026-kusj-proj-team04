/* 챗봇 '호담'의 두뇌 (브라우저 버전).
 *
 * VITE_GEMINI_API_KEY 가 있으면 브라우저에서 바로 Gemini API를 호출하고,
 * 없거나 호출이 실패하면 규칙 기반(키워드) 분석으로 대신한다.
 */

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.6-flash';
const TIMEOUT_MS = 30000;

export const aiEnabled = () => Boolean(API_KEY);

async function callJson(system, user, schema, maxTokens = 4000) {
  if (!API_KEY) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': API_KEY},
      body: JSON.stringify({
        systemInstruction: {parts: [{text: system}]},
        contents: [{role: 'user', parts: [{text: user}]}],
        generationConfig: {responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: maxTokens},
      }),
    });
    if (!res.ok) {
      console.warn('Gemini 요청 오류', res.status, await res.text().catch(() => ''));
      return null;
    }
    const data = await res.json();
    const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    if (!text) {
      console.warn('Gemini 응답이 비어 있습니다', data.candidates?.[0]?.finishReason);
      return null;
    }
    return JSON.parse(text);
  } catch (err) {
    console.warn('Gemini 호출 실패', err);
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
  '공공·사회': ['봉사', '공무원', '행정', '정책', 'ngo', '사회', '복지', '법', '자격증'],
  '콘텐츠·창작': ['글쓰기', '블로그', '유튜브', '영상', '사진', '음악', '작곡', '소설', '웹툰', '팟캐스트'],
};

const ACHIEVE_WORDS = ['완료', '완성', '끝냈', '끝났', '마쳤', '마무리', '해냈', '성공', '합격', '통과', '제출', '발표했', '수상',
  '만들었', '배웠', '공부했', '풀었', '읽었', '작성했', '구현', '배포', '참여했', '다녀왔', '수료', '취득',
  '올렸', '정리했', '연습했', '준비했', '도전했'];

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

/* 많이 나온 순서로 [값, 횟수] (같으면 먼저 나온 순서) */
function mostCommon(counter) {
  return [...counter.entries()].sort((a, b) => b[1] - a[1]);
}
function count(counter, key) { counter.set(key, (counter.get(key) || 0) + 1); }

function detectFields(text) {
  const lower = text.toLowerCase();
  const scores = new Map();
  for (const [field, words] of Object.entries(FIELDS)) {
    for (const w of words) if (lower.includes(w.toLowerCase())) count(scores, field);
  }
  return mostCommon(scores).map(([f]) => f);
}

const sentences = text => text.trim().split(/(?<=[.!?。])\s+|\n+/).map(s => s.trim()).filter(Boolean);

function keywordsOf(text, limit = 6) {
  const found = [];
  const lower = text.toLowerCase();
  for (const words of Object.values(FIELDS)) {
    for (const w of words) if (lower.includes(w.toLowerCase()) && !found.includes(w)) found.push(w);
  }
  return found.slice(0, limit);
}

// ---------------------------------------------------------------------------
// 1) 하루 요약 + 추가 질문 + 분야 추천
// ---------------------------------------------------------------------------

const strArr = {type: 'array', items: {type: 'string'}};
const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    achieved: {type: 'boolean'}, headline: {type: 'string'}, summary: {type: 'string'},
    achievements: strArr, skills: strArr, keywords: strArr, question: {type: 'string'},
    recommendations: strArr, followup_questions: strArr, suggested_fields: strArr, field_message: {type: 'string'},
  },
  required: ['achieved', 'headline', 'summary', 'achievements', 'skills', 'keywords', 'question',
    'recommendations', 'followup_questions', 'suggested_fields', 'field_message'],
  additionalProperties: false,
};

const ANALYSIS_SYSTEM = `너는 '경험 도서관'의 사서 캐릭터 '호담'(호랑이)이다. 취업 준비생과 대학생이 쓴 일기를 읽고,
나중에 포트폴리오로 엮을 수 있도록 사용자의 관심 분야를 중심으로 하루를 분석한다.

규칙:
- 말투는 다정하고 친근한 해요체로, 짧게 쓴다.
- achieved: 관심 분야(없으면 어떤 분야든)와 연결 지을 수 있는 구체적인 성과·행동이 있었으면 true.
- headline: 성과가 있으면 반드시 "오늘은 ~를 해냄!" 형식의 한 문장. 없으면 따뜻한 한 줄 코멘트.
- summary: 관심 분야 관점에서 2~3문장 요약.
- achievements: 포트폴리오에 쓸 수 있는 성과를 '무엇을/어떻게/결과' 가 드러나게 짧게. 없으면 빈 배열.
- skills: 드러난 역량(예: 문제 해결, 협업, Python). keywords: 핵심 키워드 3~6개.
- question: 성과가 없으면 오늘을 돌아보게 하는 질문 하나. 성과가 있으면 빈 문자열.
- recommendations: 성과가 없으면 관심 분야에서 내일 해 볼 만한 구체적인 활동 2~3개. 있으면 다음 단계 1~2개.
- followup_questions: 포트폴리오 데이터(무엇을, 왜, 어떻게, 결과·수치, 배운 점)가 부족하면 그 빈칸을 채울 질문 1~3개. 충분하면 빈 배열.
- suggested_fields / field_message: 사용자의 관심 분야가 '없음'일 때만, 일기에서 드러난 활동을 근거로 분야 1~3개를 추천하고
  "오늘 이런 활동을 했네요! 이런 분야는 어때요?" 느낌의 한 문장을 쓴다. 관심 분야가 있으면 빈 배열과 빈 문자열.
- 일기 내용에 없는 사실을 지어내지 않는다.`;

const profileText = p => `나이: ${p.age || '-'}, 성별: ${p.gender || '-'}, 학력: ${p.education || '-'}, ` +
  `전공: ${p.major || '-'}, 관심 분야: ${p.interest || '없음'}`;

export async function analyzeEntry(profile, content, followups) {
  let extra = '';
  if (followups?.length) {
    extra = '\n\n[추가 질문과 답변]\n' + followups.map(f => `Q. ${f.q}\nA. ${f.a || '(미답변)'}`).join('\n');
  }
  const user = `[작성자 정보]\n${profileText(profile)}\n\n[오늘의 일기]\n${content}${extra}`;
  const result = await callJson(ANALYSIS_SYSTEM, user, ANALYSIS_SCHEMA, 4000);
  if (result) {
    result.source = 'gemini';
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
    const related = achieveSents.filter(s => interestWords.some(w => s.toLowerCase().includes(w.toLowerCase())));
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

const PORTFOLIO_SCHEMA = {
  type: 'object',
  properties: {
    title: {type: 'string'}, subtitle: {type: 'string'}, introduction: {type: 'string'},
    core_competencies: strArr,
    highlights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {date: {type: 'string'}, title: {type: 'string'}, description: {type: 'string'}},
        required: ['date', 'title', 'description'],
        additionalProperties: false,
      },
    },
    growth_story: {type: 'string'}, recommended_roles: strArr, next_steps: strArr,
  },
  required: ['title', 'subtitle', 'introduction', 'core_competencies', 'highlights', 'growth_story',
    'recommended_roles', 'next_steps'],
  additionalProperties: false,
};

const PORTFOLIO_SYSTEM = `너는 '경험 도서관'의 사서 '호담'이다. 사용자가 일정 기간 쓴 일기와 하루 요약을 모아
취업·대외활동에 쓸 수 있는 포트폴리오 '책'을 엮는다.

규칙:
- 관심 분야를 중심으로, 일기에 실제로 적힌 사실만 사용한다. 수치나 경험을 지어내지 않는다.
- title: 책 제목처럼 짧고 인상적인 제목. subtitle: 한 줄 부제.
- introduction: 자기소개서 첫 문단처럼 3~4문장.
- core_competencies: 근거가 있는 핵심 역량 3~5개, 각 항목은 '역량 — 근거' 형식.
- highlights: 대표 경험 3~8개 (date는 YYYY-MM-DD). 포트폴리오 문장처럼 '상황-행동-결과'가 드러나게.
- growth_story: 기간 동안의 변화와 성장 3~5문장.
- recommended_roles: 어울리는 직무/활동 2~4개. next_steps: 다음에 해 볼 일 2~3개.
- 해요체가 아니라 포트폴리오 문체(~했다, ~함)로 쓴다.`;

export async function generatePortfolio(profile, entries, kind = 'final') {
  const lines = entries.map(e => {
    const a = e.analysis || {};
    const qa = (e.followups || []).filter(f => f.a).map(f => `${f.q} → ${f.a}`).join(' / ');
    return `## ${e.entry_date} ${e.title || ''}\n${e.content}\n(요약: ${a.headline || ''} ${a.summary || ''})` +
      (qa ? `\n(추가 답변: ${qa})` : '');
  });
  const label = kind === 'final' ? '작성 기간 전체' : '지금까지 모은 일부 기간(중간 결과물)';
  const user = `[작성자 정보]\n${profileText(profile)}\n작성 기간: ${profile.period_days}일, 대상: ${label}\n\n[일기 모음]\n` +
    lines.join('\n\n');
  const result = await callJson(PORTFOLIO_SYSTEM, user, PORTFOLIO_SCHEMA, 8192);
  if (result) { result.source = 'gemini'; return result; }
  return fallbackPortfolio(profile, entries, kind);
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
      highlights.push({date: e.entry_date, title: (a.headline || '').replace('오늘은 ', ''),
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
      `그중 ${achievedN}일은 구체적인 성과를 남겼으며, ${topKw.slice(0, 3).join(', ') || '다양한 활동'}을 중심으로 꾸준히 역량을 쌓았다.`).trim(),
    core_competencies: topSkills.length ? topSkills.map(s => `${s} — 기록 ${skills.get(s)}회에서 드러남`)
      : [`꾸준함 — ${entries.length}일 연속 기록`],
    highlights: highlights.slice(0, 8),
    growth_story: `기록 초반에는 ${first}부터 하루를 돌아보는 습관을 만들었고, 이후 ${topKw.slice(0, 4).join(', ') || '여러 활동'}으로 ` +
      '관심의 폭을 넓혔다. 매일 남긴 요약과 추가 질문 답변을 통해 경험을 \'상황-행동-결과\'로 정리하는 힘을 길렀다.',
    recommended_roles: known ? [`${interest} 관련 인턴`, `${interest} 프로젝트 팀원`] : ['대외활동 기획 팀원', '프로젝트 팀원'],
    next_steps: ['대표 경험 1개를 골라 결과물(링크·사진)과 함께 정리하기', '관심사 매칭으로 함께할 팀원 찾기'],
    source: 'rule',
  };
}
