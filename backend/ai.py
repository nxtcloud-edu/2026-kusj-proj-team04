"""챗봇 '호담'의 두뇌.

GEMINI_API_KEY 가 있으면 Google Gemini API로 일기를 분석하고,
없거나 호출이 실패하면 규칙 기반(키워드) 분석으로 대신합니다.
그래서 API 키 없이도 서비스 전체 흐름을 그대로 시연할 수 있습니다.
"""
import json
import logging
import os
import re
from collections import Counter

log = logging.getLogger(__name__)

MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.6-flash")

_client = None


def _api_key():
    return os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")


def _get_client():
    """API 키가 설정된 경우에만 클라이언트를 만든다."""
    global _client
    if _client is not None:
        return _client
    key = _api_key()
    if not key:
        return None
    try:
        from google import genai
        from google.genai import types

        # API Gateway 응답 한도(30초) 안에 끝나도록 제한, 넘으면 규칙 기반 요약으로 대체
        timeout_ms = int(os.environ.get("AI_TIMEOUT_MS", "24000"))
        _client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=timeout_ms))
    except Exception as exc:  # 패키지 미설치 등
        log.warning("Gemini 클라이언트를 만들지 못했습니다: %s", exc)
        _client = None
    return _client


def ai_enabled():
    return _get_client() is not None


def _call_json(system, user, schema, max_tokens=4000):
    """JSON 스키마 구조화 출력으로 Gemini를 호출한다. 실패하면 None."""
    client = _get_client()
    if client is None:
        return None
    try:
        from google.genai import errors, types

        response = client.models.generate_content(
            model=MODEL,
            contents=user,
            config=types.GenerateContentConfig(
                system_instruction=system,
                response_mime_type="application/json",
                response_json_schema=schema,
                max_output_tokens=max_tokens,
            ),
        )
        text = response.text
        if not text:
            reason = response.candidates[0].finish_reason if response.candidates else "응답 없음"
            log.warning("Gemini 응답이 비어 있습니다: %s", reason)
            return None
        return json.loads(text)
    except errors.ClientError as exc:   # 4xx: 키 오류, 요청 한도 초과 등
        log.warning("Gemini 요청 오류 %s: %s", exc.code, exc)
    except errors.ServerError as exc:   # 5xx
        log.warning("Gemini 서버 오류 %s: %s", exc.code, exc)
    except errors.APIError as exc:
        log.warning("Gemini API 오류: %s", exc)
    except ValueError as exc:
        log.warning("Gemini 응답 해석 실패: %s", exc)
    except Exception as exc:            # 네트워크 끊김·타임아웃 등
        log.warning("Gemini 호출 실패: %s", exc)
    return None


# ---------------------------------------------------------------------------
# 공통 데이터
# ---------------------------------------------------------------------------

FIELDS = {
    "개발·IT": ["코딩", "개발", "프로그래밍", "파이썬", "python", "자바", "java", "react", "웹", "앱", "서버", "알고리즘",
               "백준", "깃허브", "github", "api", "버그", "디버깅", "배포", "데이터베이스", "sql", "프론트", "백엔드"],
    "데이터·AI": ["데이터", "분석", "머신러닝", "딥러닝", "ai", "인공지능", "모델", "통계", "시각화", "판다스", "캐글", "llm", "챗gpt", "프롬프트"],
    "디자인": ["디자인", "피그마", "figma", "포토샵", "일러스트", "ui", "ux", "그림", "드로잉", "폰트", "포스터", "영상편집"],
    "마케팅·기획": ["마케팅", "기획", "홍보", "sns", "인스타", "브랜딩", "광고", "콘텐츠", "공모전", "아이디어", "시장조사", "설문"],
    "경영·창업": ["창업", "사업", "경영", "회계", "재무", "투자", "주식", "스타트업", "비즈니스", "엑셀", "ppt"],
    "교육·연구": ["연구", "논문", "실험", "튜터", "과외", "멘토링", "교육", "가르", "학회", "세미나", "리포트", "레포트"],
    "어학·글로벌": ["영어", "토익", "토플", "오픽", "일본어", "중국어", "회화", "교환학생", "번역", "외국어"],
    "공공·사회": ["봉사", "공무원", "행정", "정책", "ngo", "사회", "복지", "법", "자격증"],
    "콘텐츠·창작": ["글쓰기", "블로그", "유튜브", "영상", "사진", "음악", "작곡", "소설", "웹툰", "팟캐스트"],
}

ACHIEVE_WORDS = ["완료", "완성", "끝냈", "끝났", "마쳤", "마무리", "해냈", "성공", "합격", "통과", "제출", "발표했", "수상",
                 "만들었", "배웠", "공부했", "풀었", "읽었", "작성했", "구현", "배포", "참여했", "다녀왔", "수료", "취득",
                 "올렸", "정리했", "연습했", "준비했", "도전했"]

DEFAULT_RECOMMENDATIONS = {
    "": ["오늘 가장 오래 몰입했던 일을 30분만 더 깊게 파 보기", "관심 가는 분야의 입문 영상 하나 보고 3줄 메모하기"],
    "개발·IT": ["작은 기능 하나를 직접 구현해 깃허브에 커밋해 보기", "알고리즘 문제 1개 풀고 풀이를 정리해 보기"],
    "데이터·AI": ["공개 데이터셋 하나를 골라 간단한 시각화 만들어 보기", "관심 있는 AI 논문/블로그 글 하나 요약해 보기"],
    "디자인": ["좋아하는 앱 화면 하나를 따라 그려 보기(카피 연습)", "오늘 본 디자인 중 인상 깊은 것 3가지 레퍼런스로 모으기"],
    "마케팅·기획": ["자주 쓰는 서비스 하나의 개선 기획안 한 장 써 보기", "관심 브랜드의 SNS 콘텐츠 분석해 보기"],
    "경영·창업": ["관심 기업의 사업 모델을 한 장으로 정리해 보기", "창업 지원 프로그램 공고 하나 찾아보기"],
    "교육·연구": ["관심 주제 논문 초록 2편 읽고 비교해 보기", "배운 내용을 남에게 설명하듯 정리해 보기"],
    "어학·글로벌": ["오늘 하루를 외국어 3문장으로 일기 써 보기", "관심 분야 영어 아티클 하나 읽어 보기"],
    "공공·사회": ["지역 봉사 프로그램 하나 찾아 신청해 보기", "관심 있는 정책 기사 하나 읽고 의견 정리하기"],
    "콘텐츠·창작": ["오늘 경험을 짧은 블로그 글로 써 보기", "1분짜리 숏폼 콘텐츠 기획해 보기"],
}


def _detect_fields(text):
    lower = text.lower()
    scores = Counter()
    for field, words in FIELDS.items():
        for w in words:
            if w.lower() in lower:
                scores[field] += 1
    return [f for f, _ in scores.most_common()]


def _sentences(text):
    parts = re.split(r"(?<=[.!?。])\s+|\n+", text.strip())
    return [p.strip() for p in parts if p.strip()]


def _keywords(text, limit=6):
    found = []
    lower = text.lower()
    for words in FIELDS.values():
        for w in words:
            if w.lower() in lower and w not in found:
                found.append(w)
    return found[:limit]


# ---------------------------------------------------------------------------
# 1) 하루 요약 + 추가 질문 + 분야 추천
# ---------------------------------------------------------------------------

ANALYSIS_SCHEMA = {
    "type": "object",
    "properties": {
        "achieved": {"type": "boolean"},
        "headline": {"type": "string"},
        "summary": {"type": "string"},
        "achievements": {"type": "array", "items": {"type": "string"}},
        "skills": {"type": "array", "items": {"type": "string"}},
        "keywords": {"type": "array", "items": {"type": "string"}},
        "question": {"type": "string"},
        "recommendations": {"type": "array", "items": {"type": "string"}},
        "followup_questions": {"type": "array", "items": {"type": "string"}},
        "suggested_fields": {"type": "array", "items": {"type": "string"}},
        "field_message": {"type": "string"},
    },
    "required": ["achieved", "headline", "summary", "achievements", "skills", "keywords", "question",
                 "recommendations", "followup_questions", "suggested_fields", "field_message"],
    "additionalProperties": False,
}

ANALYSIS_SYSTEM = """너는 '경험 도서관'의 사서 캐릭터 '호담'(호랑이)이다. 취업 준비생과 대학생이 쓴 일기를 읽고,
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
- 일기 내용에 없는 사실을 지어내지 않는다."""


def _profile_text(profile):
    interest = profile.get("interest") or "없음"
    return (f"나이: {profile.get('age') or '-'}, 성별: {profile.get('gender') or '-'}, 학력: {profile.get('education') or '-'}, "
            f"전공: {profile.get('major') or '-'}, 관심 분야: {interest}")


def analyze_entry(profile, content, followups=None):
    """일기 1편을 분석해 하루 요약 dict 를 돌려준다."""
    extra = ""
    if followups:
        qa = "\n".join(f"Q. {f['q']}\nA. {f.get('a') or '(미답변)'}" for f in followups)
        extra = f"\n\n[추가 질문과 답변]\n{qa}"
    user = f"[작성자 정보]\n{_profile_text(profile)}\n\n[오늘의 일기]\n{content}{extra}"
    result = _call_json(ANALYSIS_SYSTEM, user, ANALYSIS_SCHEMA, max_tokens=4000)
    if result:
        result["source"] = "gemini"
        if profile.get("interest"):
            result["suggested_fields"], result["field_message"] = [], ""
        return result
    return _fallback_analysis(profile, content, followups)


def _fallback_analysis(profile, content, followups=None):
    text = content + " " + " ".join((f.get("a") or "") for f in (followups or []))
    sents = _sentences(text)
    interest = profile.get("interest") or ""
    fields = _detect_fields(text)
    achieve_sents = [s for s in sents if any(w in s for w in ACHIEVE_WORDS)]
    # 관심 분야와 관련된 성과 문장을 우선
    if interest and interest in FIELDS:
        related = [s for s in achieve_sents if any(w.lower() in s.lower() for w in FIELDS[interest])]
        achieve_sents = related + [s for s in achieve_sents if s not in related]
    achieved = bool(achieve_sents)
    keywords = _keywords(text)

    if achieved:
        core = re.sub(r"[.!?。~]+$", "", achieve_sents[0])
        core = re.sub(r"^(오늘은|오늘도|오늘)\s*", "", core)
        core = core[:40] + ("…" if len(core) > 40 else "")
        headline = f"오늘은 「{core}」 해냄!"
    else:
        headline = "오늘도 기록을 남긴 것만으로 한 걸음 나아갔어요."

    summary_src = sents[:2] if sents else [content[:80]]
    summary = " ".join(summary_src)
    if len(summary) > 160:
        summary = summary[:160] + "…"
    if interest:
        summary = f"[{interest} 관점] " + summary

    recs = DEFAULT_RECOMMENDATIONS.get(interest) or DEFAULT_RECOMMENDATIONS.get(fields[0] if fields else "", None) \
        or DEFAULT_RECOMMENDATIONS[""]

    followup_qs = []
    if len(content) < 120:
        followup_qs.append("오늘 한 일을 조금 더 자세히 알려 줄래요? 무엇을, 왜 했나요?")
    if achieved and not re.search(r"\d", text):
        followup_qs.append("결과를 숫자로 표현한다면? (예: 몇 개, 몇 시간, 몇 % 개선)")
    if not any(w in text for w in ["배웠", "깨달", "느꼈", "알게", "아쉬"]):
        followup_qs.append("오늘 새로 배운 점이나 아쉬웠던 점은 무엇인가요?")

    suggested, field_msg = [], ""
    if not interest:
        suggested = fields[:3] or ["콘텐츠·창작", "마케팅·기획"]
        field_msg = f"오늘 이런 활동을 했네요! '{suggested[0]}' 분야는 어때요?"

    return {
        "achieved": achieved,
        "headline": headline,
        "summary": summary,
        "achievements": [s[:80] for s in achieve_sents[:3]],
        "skills": fields[:3],
        "keywords": keywords,
        "question": "" if achieved else "오늘 하루 중 가장 오래 집중했던 순간은 언제였나요?",
        "recommendations": recs[:2] if not achieved else recs[:1],
        "followup_questions": followup_qs[:3],
        "suggested_fields": suggested,
        "field_message": field_msg,
        "source": "rule",
    }


# ---------------------------------------------------------------------------
# 2) 포트폴리오 (최종 / 중간)
# ---------------------------------------------------------------------------

PORTFOLIO_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "subtitle": {"type": "string"},
        "introduction": {"type": "string"},
        "core_competencies": {"type": "array", "items": {"type": "string"}},
        "highlights": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "date": {"type": "string"},
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                },
                "required": ["date", "title", "description"],
                "additionalProperties": False,
            },
        },
        "growth_story": {"type": "string"},
        "recommended_roles": {"type": "array", "items": {"type": "string"}},
        "next_steps": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["title", "subtitle", "introduction", "core_competencies", "highlights", "growth_story",
                 "recommended_roles", "next_steps"],
    "additionalProperties": False,
}

PORTFOLIO_SYSTEM = """너는 '경험 도서관'의 사서 '호담'이다. 사용자가 일정 기간 쓴 일기와 하루 요약을 모아
취업·대외활동에 쓸 수 있는 포트폴리오 '책'을 엮는다.

규칙:
- 관심 분야를 중심으로, 일기에 실제로 적힌 사실만 사용한다. 수치나 경험을 지어내지 않는다.
- title: 책 제목처럼 짧고 인상적인 제목. subtitle: 한 줄 부제.
- introduction: 자기소개서 첫 문단처럼 3~4문장.
- core_competencies: 근거가 있는 핵심 역량 3~5개, 각 항목은 '역량 — 근거' 형식.
- highlights: 대표 경험 3~8개 (date는 YYYY-MM-DD). 포트폴리오 문장처럼 '상황-행동-결과'가 드러나게.
- growth_story: 기간 동안의 변화와 성장 3~5문장.
- recommended_roles: 어울리는 직무/활동 2~4개. next_steps: 다음에 해 볼 일 2~3개.
- 해요체가 아니라 포트폴리오 문체(~했다, ~함)로 쓴다."""


def generate_portfolio(profile, entries, kind="final"):
    """entries: [{'entry_date','title','content','analysis'(dict),'followups'(list)}]"""
    lines = []
    for e in entries:
        a = e.get("analysis") or {}
        qa = " / ".join(f"{f['q']} → {f.get('a')}" for f in (e.get("followups") or []) if f.get("a"))
        lines.append(f"## {e['entry_date']} {e.get('title') or ''}\n{e['content']}\n"
                     f"(요약: {a.get('headline', '')} {a.get('summary', '')})" + (f"\n(추가 답변: {qa})" if qa else ""))
    label = "작성 기간 전체" if kind == "final" else "지금까지 모은 일부 기간(중간 결과물)"
    user = f"[작성자 정보]\n{_profile_text(profile)}\n작성 기간: {profile.get('period_days')}일, 대상: {label}\n\n[일기 모음]\n" + "\n\n".join(lines)
    result = _call_json(PORTFOLIO_SYSTEM, user, PORTFOLIO_SCHEMA, max_tokens=8192)
    if result:
        result["source"] = "gemini"
        return result
    return _fallback_portfolio(profile, entries, kind)


def _fallback_portfolio(profile, entries, kind):
    interest = profile.get("interest") or "나의 경험"
    nickname = profile.get("nickname") or "나"
    skills = Counter()
    keywords = Counter()
    highlights = []
    for e in entries:
        a = e.get("analysis") or {}
        for s in a.get("skills", []):
            skills[s] += 1
        for k in a.get("keywords", []):
            keywords[k] += 1
        if a.get("achieved"):
            desc = (a.get("achievements") or [a.get("summary", "")])[0]
            highlights.append({"date": e["entry_date"], "title": a.get("headline", "").replace("오늘은 ", ""),
                               "description": desc})
    if not highlights:
        highlights = [{"date": e["entry_date"], "title": e.get("title") or "기록", "description": e["content"][:80]}
                      for e in entries[:5]]
    top_skills = [s for s, _ in skills.most_common(5)] or [interest]
    top_kw = [k for k, _ in keywords.most_common(6)]
    achieved_n = sum(1 for e in entries if (e.get("analysis") or {}).get("achieved"))
    first, last = (entries[0]["entry_date"], entries[-1]["entry_date"]) if entries else ("-", "-")
    return {
        "title": f"{nickname}의 {interest} 성장 기록",
        "subtitle": f"{first} ~ {last}, {len(entries)}일의 일기로 엮은 {'포트폴리오' if kind == 'final' else '중간 포트폴리오'}",
        "introduction": (f"{profile.get('major') or ''} 전공으로 {interest} 분야에 관심을 두고 {len(entries)}일 동안 매일의 경험을 기록했다. "
                         f"그중 {achieved_n}일은 구체적인 성과를 남겼으며, "
                         f"{', '.join(top_kw[:3]) or '다양한 활동'}을 중심으로 꾸준히 역량을 쌓았다.").strip(),
        "core_competencies": [f"{s} — 기록 {skills[s]}회에서 드러남" for s in top_skills if s in skills] or [f"꾸준함 — {len(entries)}일 연속 기록"],
        "highlights": highlights[:8],
        "growth_story": (f"기록 초반에는 {first}부터 하루를 돌아보는 습관을 만들었고, 이후 {', '.join(top_kw[:4]) or '여러 활동'}으로 "
                         f"관심의 폭을 넓혔다. 매일 남긴 요약과 추가 질문 답변을 통해 경험을 '상황-행동-결과'로 정리하는 힘을 길렀다."),
        "recommended_roles": (DEFAULT_RECOMMENDATIONS.get(profile.get("interest") or "", None) and [f"{interest} 관련 인턴", f"{interest} 프로젝트 팀원"])
        or ["대외활동 기획 팀원", "프로젝트 팀원"],
        "next_steps": ["대표 경험 1개를 골라 결과물(링크·사진)과 함께 정리하기", "관심사 매칭으로 함께할 팀원 찾기"],
        "source": "rule",
    }
