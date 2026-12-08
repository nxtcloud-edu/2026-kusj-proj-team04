"""로컬 개발 서버: Lambda 핸들러를 http://localhost:3001 로 띄운다.

    pip install -r requirements-dev.txt
    python local_server.py            # DynamoDB 대신 메모리 DB(moto) 사용, 시연 데이터 자동 생성

실제 DynamoDB를 쓰려면 USE_REAL_DYNAMODB=1 과 TABLE_NAME, AWS 자격 증명을 설정하세요.
"""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.environ.setdefault("SECRET_KEY", "local-dev-secret")
os.environ.setdefault("TABLE_NAME", "kyunghum-library-local")
os.environ.setdefault("AWS_DEFAULT_REGION", "ap-northeast-2")

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

PORT = int(os.environ.get("API_PORT", "3001"))


def _setup_mock_db():
    from moto import mock_aws

    os.environ.setdefault("AWS_ACCESS_KEY_ID", "testing")
    os.environ.setdefault("AWS_SECRET_ACCESS_KEY", "testing")
    mock = mock_aws()
    mock.start()
    import boto3

    boto3.client("dynamodb").create_table(
        TableName=os.environ["TABLE_NAME"], BillingMode="PAY_PER_REQUEST",
        AttributeDefinitions=[{"AttributeName": "pk", "AttributeType": "S"},
                              {"AttributeName": "sk", "AttributeType": "S"}],
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}])
    import seed_demo

    seed_demo.main()
    return mock


class Handler(BaseHTTPRequestHandler):
    def _run(self):
        from handler import lambda_handler

        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length).decode() if length else ""
        event = {"rawPath": self.path.split("?")[0], "headers": dict(self.headers), "body": body,
                 "requestContext": {"http": {"method": self.command}}}
        res = lambda_handler(event)
        self.send_response(res["statusCode"])
        for k, v in res.get("headers", {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(res.get("body", "").encode())

    do_GET = do_POST = do_PUT = do_OPTIONS = _run

    def log_message(self, fmt, *args):
        print("[api]", fmt % args)


if __name__ == "__main__":
    if os.environ.get("USE_REAL_DYNAMODB") != "1":
        _setup_mock_db()
        print("메모리 DB 사용 중 (서버를 끄면 데이터가 사라져요). 시연 계정: demo / demo1234")
    print(f"API 서버: http://localhost:{PORT}")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
