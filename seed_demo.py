"""시연용 데모 데이터 만들기.

    python seed_demo.py

- demo / demo1234 : 30일 기간 중 29일을 작성한 사용자 (오늘 1편만 더 쓰면 최종 포트폴리오 생성 가능,
                    책장에는 이스터에그 쪽지가 숨어 있음)
- friend / demo1234 : 관심사 매칭 확인용 사용자 (같은 관심 분야)
이미 있으면 지우고 다시 만듭니다. (요약은 규칙 기반으로 만들어 API 비용이 들지 않습니다)
"""
import sqlite3
from datetime import timedelta

from werkzeug.security import generate_password_hash

import ai
from app import today
from db import DB_PATH, dumps, init_db

DIARY = [
    "파이썬 기초 문법을 복습했다. 리스트 컴프리헨션이 아직 헷갈려서 예제를 10개 풀었다.",
    "백준 문제 3개를 풀었다. 그중 하나는 DFS 문제였는데 처음으로 혼자 해냈다!",
    "학교 수업 조별과제 회의를 했다. 내가 회의록을 정리해서 노션에 올렸다.",
    "오늘은 좀 쉬었다. 넷플릭스를 보면서 하루를 보냈다.",
    "깃허브 사용법을 공부했다. 브랜치와 PR 개념을 배웠고 첫 커밋을 올렸다.",
    "Flask로 간단한 웹 서버를 만들었다. 할 일 목록 API를 구현했다.",
    "데이터베이스 수업에서 SQL 조인을 배웠다. 과제로 쿼리 5개를 작성했다.",
    "코딩테스트 스터디에 참여했다. 다른 사람 풀이를 보면서 시간 복잡도를 줄이는 법을 배웠다.",
    "알바 때문에 바빠서 공부를 못 했다. 그래도 출퇴근길에 개발 유튜브를 봤다.",
    "React 입문 강의를 들었다. 컴포넌트와 state 개념을 정리했다.",
    "팀 프로젝트 주제를 정했다. 캠퍼스 분실물 찾기 앱을 기획하고 와이어프레임을 그렸다.",
    "프로젝트 백엔드 API 설계 문서를 작성했다. 엔드포인트 8개를 정의했다.",
    "로그인 기능을 구현했다. 비밀번호 해시를 처음 적용해 봤다.",
    "버그 때문에 하루 종일 디버깅했다. 결국 CORS 설정 문제였다. 원인을 찾아서 해결했다.",
    "중간고사 공부로 바빴다. 운영체제 프로세스 스케줄링을 정리했다.",
    "중간고사를 마쳤다. 자료구조 시험을 생각보다 잘 봤다.",
    "프로젝트에 이미지 업로드 기능을 추가했다. S3 대신 로컬 저장으로 먼저 구현했다.",
    "팀원 코드 리뷰를 처음 해 봤다. 변수명 개선 제안 3개를 남겼다.",
    "개발 블로그를 개설하고 CORS 디버깅 경험을 글로 정리해서 올렸다.",
    "SQL 성능 튜닝에 대해 공부했다. 인덱스를 추가해서 조회 속도를 개선했다.",
    "프로젝트 중간 발표를 했다. 내가 백엔드 구조를 설명했고 교수님께 칭찬을 들었다.",
    "피드백을 반영해 검색 기능을 개선했다. 응답 시간이 2초에서 0.3초로 줄었다.",
    "오늘은 친구들과 놀았다. 머리를 식히는 날.",
    "도커 기초를 공부했다. 프로젝트를 컨테이너로 띄우는 데 성공했다.",
    "AWS 프리티어로 서버를 배포했다. 처음으로 외부에서 내 서비스에 접속해 봤다!",
    "알고리즘 스터디에서 그리디 문제를 발표했다.",
    "프로젝트 테스트 코드를 작성했다. 주요 API에 테스트 12개를 추가했다.",
    "IT 기업 인턴 공고를 찾아보고 이력서 초안을 썼다.",
    "프로젝트 최종 발표 자료를 만들었다. 시연 영상도 녹화했다.",
]


def main():
    init_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    for name in ("demo", "friend"):
        row = conn.execute("SELECT id FROM users WHERE username = ?", (name,)).fetchone()
        if row:
            for t in ("entries", "portfolios"):
                conn.execute(f"DELETE FROM {t} WHERE user_id = ?", (row["id"],))
            conn.execute("DELETE FROM match_requests WHERE from_user = ? OR to_user = ?", (row["id"], row["id"]))
            conn.execute("DELETE FROM users WHERE id = ?", (row["id"],))

    start = today() - timedelta(days=29)
    pw = generate_password_hash("demo1234")
    cur = conn.execute("""INSERT INTO users (username, password_hash, nickname, age, gender, education, major, interest,
                          contact, period_days, start_date, book_color)
                          VALUES ('demo', ?, '호랑이학생', 23, '응답 안 함', '대학교 재학', '컴퓨터융합소프트웨어학과',
                                  '개발·IT', '오픈채팅: demo-hodam', 30, ?, 'pink')""", (pw, start.isoformat()))
    demo_id = cur.lastrowid
    profile = {"nickname": "호랑이학생", "major": "컴퓨터융합소프트웨어학과", "interest": "개발·IT", "period_days": 30}
    colors = ["pink", "blue", "sage", "yellow", "lavender", "peach", "teal"]
    for i, text in enumerate(DIARY):
        d = start + timedelta(days=i)
        analysis = ai._fallback_analysis(profile, text)
        conn.execute("""INSERT INTO entries (user_id, entry_date, title, content, book_color, analysis, followups)
                        VALUES (?, ?, ?, ?, ?, ?, ?)""",
                     (demo_id, d.isoformat(), "", text, colors[i % 7], dumps(analysis), dumps([])))

    cur = conn.execute("""INSERT INTO users (username, password_hash, nickname, age, gender, education, major, interest,
                          contact, period_days, start_date)
                          VALUES ('friend', ?, '세종개발자', 24, '응답 안 함', '대학교 재학', '인공지능사이버보안학과',
                                  '개발·IT', '인스타: @sejong_dev', 30, ?)""", (pw, (today() - timedelta(days=5)).isoformat()))
    friend_id = cur.lastrowid
    for i, text in enumerate(["깃허브에 첫 커밋을 올렸다. 파이썬으로 크롤러를 만들었다.",
                              "React로 포트폴리오 웹사이트를 만들기 시작했다.",
                              "도커를 공부해서 서버를 띄웠다."]):
        d = today() - timedelta(days=5 - i)
        a = ai._fallback_analysis({"interest": "개발·IT"}, text)
        conn.execute("INSERT INTO entries (user_id, entry_date, content, book_color, analysis, followups) VALUES (?,?,?,?,?,?)",
                     (friend_id, d.isoformat(), text, "blue", dumps(a), "[]"))
    conn.execute("INSERT INTO match_requests (from_user, to_user, message) VALUES (?, ?, ?)",
                 (friend_id, demo_id, "백엔드 같이 공부하실래요?"))
    conn.commit()
    conn.close()
    print("데모 데이터 생성 완료: demo / demo1234, friend / demo1234")


if __name__ == "__main__":
    main()
