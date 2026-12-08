"""DynamoDB 저장소 (테이블 하나, pk/sk 구조).

pk = USER#<아이디>
  sk = PROFILE              사용자 정보
  sk = ENTRY#<YYYY-MM-DD>   일기
  sk = PORT#<id>            포트폴리오
  sk = MIN#<보낸 사람>       받은 매칭 신청
  sk = MOUT#<받는 사람>      보낸 매칭 신청
"""
import os
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Attr, Key

_table = None


def table():
    global _table
    if _table is None:
        kwargs = {}
        if os.environ.get("DYNAMODB_ENDPOINT"):
            kwargs["endpoint_url"] = os.environ["DYNAMODB_ENDPOINT"]
        _table = boto3.resource("dynamodb", **kwargs).Table(os.environ.get("TABLE_NAME", "kyunghum-library"))
    return _table


def _clean(item):
    """DynamoDB Decimal → int/float, pk/sk 제거."""
    if item is None:
        return None
    out = {}
    for k, v in item.items():
        if k in ("pk", "sk"):
            continue
        out[k] = _plain(v)
    return out


def _plain(v):
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    if isinstance(v, list):
        return [_plain(x) for x in v]
    if isinstance(v, dict):
        return {k: _plain(x) for k, x in v.items()}
    return v


def _dyn(v):
    """float → Decimal (DynamoDB는 float를 받지 않음)."""
    if isinstance(v, float):
        return Decimal(str(v))
    if isinstance(v, list):
        return [_dyn(x) for x in v]
    if isinstance(v, dict):
        return {k: _dyn(x) for k, x in v.items()}
    return v


def _pk(username):
    return f"USER#{username}"


def _query(username, prefix):
    cond = Key("pk").eq(_pk(username))
    if prefix:
        cond = cond & Key("sk").begins_with(prefix)
    items, kwargs = [], {"KeyConditionExpression": cond}
    while True:
        res = table().query(**kwargs)
        items.extend(res.get("Items", []))
        if "LastEvaluatedKey" not in res:
            return items
        kwargs["ExclusiveStartKey"] = res["LastEvaluatedKey"]


# ---- 사용자 ----

def get_user(username):
    return _clean(table().get_item(Key={"pk": _pk(username), "sk": "PROFILE"}).get("Item"))


def create_user(user):
    """이미 있으면 False."""
    from botocore.exceptions import ClientError

    try:
        table().put_item(Item=_dyn({"pk": _pk(user["username"]), "sk": "PROFILE", **user}),
                         ConditionExpression="attribute_not_exists(pk)")
        return True
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise


def update_user(username, fields):
    names, values, sets = {}, {}, []
    for i, (k, v) in enumerate(fields.items()):
        names[f"#f{i}"] = k
        values[f":v{i}"] = _dyn(v)
        sets.append(f"#f{i} = :v{i}")
    table().update_item(Key={"pk": _pk(username), "sk": "PROFILE"}, UpdateExpression="SET " + ", ".join(sets),
                        ExpressionAttributeNames=names, ExpressionAttributeValues=values)


def all_users():
    items, kwargs = [], {"FilterExpression": Attr("sk").eq("PROFILE")}
    while True:
        res = table().scan(**kwargs)
        items.extend(res.get("Items", []))
        if "LastEvaluatedKey" not in res:
            return [_clean(i) for i in items]
        kwargs["ExclusiveStartKey"] = res["LastEvaluatedKey"]


# ---- 일기 ----

def get_entry(username, date):
    return _clean(table().get_item(Key={"pk": _pk(username), "sk": f"ENTRY#{date}"}).get("Item"))


def put_entry(username, entry):
    table().put_item(Item=_dyn({"pk": _pk(username), "sk": f"ENTRY#{entry['entry_date']}", **entry}))


def list_entries(username):
    return sorted((_clean(i) for i in _query(username, "ENTRY#")), key=lambda e: e["entry_date"])


# ---- 포트폴리오 ----

def put_portfolio(username, p):
    table().put_item(Item=_dyn({"pk": _pk(username), "sk": f"PORT#{p['id']}", **p}))


def get_portfolio(username, pid):
    return _clean(table().get_item(Key={"pk": _pk(username), "sk": f"PORT#{pid}"}).get("Item"))


def list_portfolios(username):
    return sorted((_clean(i) for i in _query(username, "PORT#")), key=lambda p: p["id"], reverse=True)


# ---- 매칭 ----

def put_match(from_user, to_user, message):
    """이미 보낸 신청이면 그대로 둔다."""
    if table().get_item(Key={"pk": _pk(from_user), "sk": f"MOUT#{to_user}"}).get("Item"):
        return
    base = {"from_user": from_user, "to_user": to_user, "message": message, "status": "pending"}
    with table().batch_writer() as bw:
        bw.put_item(Item={"pk": _pk(from_user), "sk": f"MOUT#{to_user}", **base})
        bw.put_item(Item={"pk": _pk(to_user), "sk": f"MIN#{from_user}", **base})


def set_match_status(to_user, from_user, status):
    """받은 신청에 답한다. 신청이 없으면 False."""
    if not table().get_item(Key={"pk": _pk(to_user), "sk": f"MIN#{from_user}"}).get("Item"):
        return False
    for pk, sk in ((_pk(to_user), f"MIN#{from_user}"), (_pk(from_user), f"MOUT#{to_user}")):
        table().update_item(Key={"pk": pk, "sk": sk}, UpdateExpression="SET #s = :s",
                            ExpressionAttributeNames={"#s": "status"}, ExpressionAttributeValues={":s": status})
    return True


def received_matches(username):
    return [_clean(i) for i in _query(username, "MIN#")]


def sent_matches(username):
    return [_clean(i) for i in _query(username, "MOUT#")]


def delete_user_data(username):
    """seed 스크립트용: 사용자 관련 항목을 모두 지운다."""
    items = _query(username, "")
    with table().batch_writer() as bw:
        for i in items:
            bw.delete_item(Key={"pk": i["pk"], "sk": i["sk"]})
        for i in items:
            if i["sk"].startswith("MIN#"):
                bw.delete_item(Key={"pk": _pk(i["from_user"]), "sk": f"MOUT#{username}"})
            elif i["sk"].startswith("MOUT#"):
                bw.delete_item(Key={"pk": _pk(i["to_user"]), "sk": f"MIN#{username}"})
