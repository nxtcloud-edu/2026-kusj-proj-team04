"""API 전체 흐름 테스트 (메모리 DynamoDB).  실행: python test_api.py"""
import json
import os

os.environ.update(SECRET_KEY="t", TABLE_NAME="t", AWS_DEFAULT_REGION="ap-northeast-2",
                  AWS_ACCESS_KEY_ID="x", AWS_SECRET_ACCESS_KEY="x")
os.environ.pop("GEMINI_API_KEY", None)
os.environ.pop("GOOGLE_API_KEY", None)

from moto import mock_aws  # noqa: E402

m = mock_aws()
m.start()
import boto3  # noqa: E402

boto3.client("dynamodb").create_table(
    TableName="t", BillingMode="PAY_PER_REQUEST",
    AttributeDefinitions=[{"AttributeName": "pk", "AttributeType": "S"}, {"AttributeName": "sk", "AttributeType": "S"}],
    KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}])
import seed_demo  # noqa: E402
from handler import lambda_handler, today  # noqa: E402

seed_demo.main()


def call(method, path, body=None, token=None, expect=200):
    ev = {"rawPath": path, "requestContext": {"http": {"method": method}},
          "headers": {"Authorization": f"Bearer {token}"} if token else {},
          "body": json.dumps(body) if body is not None else ""}
    r = lambda_handler(ev)
    d = json.loads(r["body"]) if r["body"] else {}
    assert r["statusCode"] == expect, (method, path, r["statusCode"], d)
    return d


T = today().isoformat()
call("GET", "/api/me", expect=401)
tok = call("POST", "/api/signup", {"username": "tester", "password": "1234", "nickname": "테스터"})["token"]
call("POST", "/api/signup", {"username": "tester", "password": "1234"}, expect=409)
assert "progress" not in call("GET", "/api/me", token=tok)
call("POST", "/api/entries", {"date": T, "content": "0123456789ab"}, token=tok, expect=409)
call("PUT", "/api/me", {"nickname": "테스터", "age": "22", "gender": "여성", "major": "경영"}, token=tok, expect=400)
call("PUT", "/api/me", {"nickname": "테스터", "age": "22", "gender": "여성", "education": "대학교 재학", "major": "경영",
                        "interest": "없음", "period_days": 30}, token=tok)
d = call("POST", "/api/entries", {"date": T, "color": "teal", "title": "첫날",
                                  "content": "오늘 인스타 마케팅 공모전 기획서를 제출했다."}, token=tok)
print("headline:", d["analysis"]["headline"], d["analysis"]["suggested_fields"], len(d["followups"]))
call("POST", f"/api/entries/{T}/followups", {"answers": ["3명이 함께 했다"]}, token=tok)
assert call("GET", f"/api/entries/{T}", token=tok)["entry"]["followups"][0]["a"]
call("POST", "/api/interest", {"interest": "마케팅·기획"}, token=tok)
call("POST", "/api/portfolios/final", {}, token=tok, expect=400)

dt = call("POST", "/api/login", {"username": "demo", "password": "demo1234"})["token"]
call("POST", "/api/login", {"username": "demo", "password": "bad"}, expect=401)
me = call("GET", "/api/me", token=dt)
print("demo progress", me["progress"]["written"], "note", me["note"], "reminder", bool(me["reminder"]))
mt = call("GET", "/api/match", token=dt)
print("match", [(c["user"]["username"], c["score"]) for c in mt["candidates"]], mt["received"])
call("POST", "/api/match/respond/friend", {"action": "accepted"}, token=dt)
ft = call("POST", "/api/login", {"username": "friend", "password": "demo1234"})["token"]
print("friend sees accepted:", call("GET", "/api/match", token=ft)["accepted"])
call("POST", "/api/match/tester", {"message": "hi"}, token=dt)
call("POST", "/api/note", {}, token=dt)
call("POST", "/api/note", {}, token=dt, expect=400)
call("POST", "/api/entries", {"date": T, "color": "pink", "content": "프로젝트 최종 발표를 마쳤다. 팀이 2등을 했다!"}, token=dt)
fid = call("POST", "/api/portfolios/final", {}, token=dt)["id"]
p = call("GET", f"/api/portfolios/{fid}", token=dt)
print("final:", p["portfolio"]["data"]["title"], len(p["entries"]))
print("list:", [x["kind"] for x in call("GET", "/api/portfolios", token=dt)["portfolios"]])
call("GET", "/api/nope", expect=404)
assert lambda_handler({"rawPath": "/api/me", "requestContext": {"http": {"method": "OPTIONS"}}})["statusCode"] == 204
print("ALL OK")
