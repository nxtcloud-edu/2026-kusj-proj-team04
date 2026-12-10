import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createLibraryServer} from '../server.mjs';
import {activity, encounter} from '../../frontend/src/activity.js';
import {worldAt} from '../../frontend/src/world.js';

test('HTTP 인증, 매칭 알림 소유권, 멱등성, 읽음과 재시작 영속성', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hodam-test-'));
  const dbPath = join(dir, 'library.db');
  let server, base;
  const start = async () => {server = createLibraryServer({dbPath, origins: 'http://allowed.test'}); server.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}`;};
  const stop = () => new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  const request = async (path, body, token, method = body ? 'POST' : 'GET', origin) => {
    const r = await fetch(base + path, {method, headers: {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {}), ...(origin ? {Origin: origin} : {})}, body: body ? JSON.stringify(body) : undefined});
    return {status: r.status, data: await r.json()};
  };
  try {
    await start();
    assert.equal((await request('/api/me')).status, 401);
    assert.equal((await request('/api/me', undefined, 'local.alice')).status, 401);
    assert.equal((await request('/api/health', undefined, undefined, 'GET', 'http://evil.test')).status, 403);
    assert.equal((await request('/api/demo/reset', {})).status, 404);
    const alice = (await request('/api/signup', {username: 'alice', password: 'secret1', nickname: '앨리스'})).data.token;
    const bob = (await request('/api/signup', {username: 'bobby', password: 'secret2', nickname: '보비'})).data.token;
    assert.ok(alice && bob && !alice.startsWith('local.'));
    assert.equal((await request('/api/login', {username: 'alice', password: 'wrong'})).status, 401);
    const profile = {age: 23, gender: '응답 안 함', education: '대학교 재학', major: '컴퓨터', interest: '개발·IT', period_days: 30, contact: 'PRIVATE'};
    assert.equal((await request('/api/me', profile, alice, 'PUT')).status, 200);
    assert.equal((await request('/api/me', profile, bob, 'PUT')).status, 200);
    assert.equal((await request('/api/match/bobby', {message: '함께 공부해요'}, alice)).status, 200);
    await Promise.all([request('/api/match/bobby', {}, alice), request('/api/match/bobby', {}, alice)]);
    let inbox = (await request('/api/notifications', undefined, bob)).data;
    assert.equal(inbox.items.length, 1); assert.equal(inbox.unread, 1);
    const id = inbox.items[0].id;
    assert.equal((await request(`/api/notifications/${id}`, {read: true}, alice, 'PUT')).status, 404);
    assert.equal((await request('/api/notifications', undefined, alice)).data.items.length, 0);
    assert.equal((await request(`/api/notifications/${id}`, {read: true}, bob, 'PUT')).status, 200);
    assert.equal((await request('/api/notifications', undefined, bob)).data.unread, 0);
    assert.equal((await request(`/api/notifications/${id}`, {read: false}, bob, 'PUT')).status, 200);
    assert.equal((await request('/api/match/respond/alice', {action: 'accepted'}, bob)).status, 200);
    assert.equal((await request('/api/match/respond/alice', {action: 'declined'}, bob)).status, 409);
    assert.equal((await request('/api/notifications', undefined, alice)).data.unread, 1);
    assert.ok(!JSON.stringify((await request('/api/match', undefined, alice)).data).includes('contact'));
    assert.ok(!JSON.stringify((await request('/api/me', undefined, bob)).data).includes('PRIVATE'));
    const me = (await request('/api/me', undefined, alice)).data;
    assert.equal((await request('/api/entries', {date: me.today, content: '오늘 자바스크립트 프로젝트를 완성하고 코딩을 공부했다.'}, alice)).status, 200);
    assert.equal((await request('/api/entries', undefined, bob)).data.entries.length, 0);
    await stop(); await start();
    inbox = (await request('/api/notifications', undefined, bob)).data;
    assert.equal(inbox.items[0].id, id); assert.equal(inbox.unread, 1);
    assert.equal((await request('/api/entries', undefined, alice)).data.entries.length, 1);
    const relogin = await request('/api/login', {username: 'bobby', password: 'secret2'});
    assert.equal(relogin.status, 200);
    assert.equal((await request('/api/notifications', undefined, relogin.data.token)).data.items[0].id, id);
    await request('/api/logout', {}, bob);
    assert.equal((await request('/api/me', undefined, bob)).status, 401);
  } finally {if (server?.listening) await stop(); rmSync(dir, {recursive: true, force: true});}
});

test('기기 현지 계절과 시간대 경계', () => {
  for (const [hour, expected] of [[4,'night'],[5,'dawn'],[7,'morning'],[12,'afternoon'],[17,'evening'],[19,'night']]) assert.equal(worldAt(new Date(2026, 11, 10, hour)).phase, expected);
  for (const [month, expected] of [[2,'spring'],[5,'summer'],[8,'autumn'],[11,'winter']]) assert.equal(worldAt(new Date(2026, month, 1)).season, expected);
});

test('실제 기록 연속일·휴식·확률·쿨타임·연속 대사 중복 방지', () => {
  const entries = ['2026-12-08','2026-12-09','2026-12-10'].map(entry_date => ({entry_date}));
  assert.equal(activity(entries, '2026-12-10').streak, 3);
  assert.equal(activity(entries, '2026-12-10').group, 'steady');
  assert.equal(activity(entries, '2026-12-16').group, 'returning');
  assert.equal(activity([], '2026-12-10').group, 'growing');
  let saved; const storage = {getItem: () => saved, setItem: (_k, value) => {saved = value;}};
  const first = encounter('u', entries, '2026-12-10', {random: () => 0, now: 100000000, storage});
  assert.ok(first);
  assert.equal(encounter('u', entries, '2026-12-10', {random: () => 0, now: 100000001, storage}), null);
  assert.notEqual(encounter('u', entries, '2026-12-10', {random: () => 0, now: 200000000, storage}), first);
  assert.equal(encounter('u', entries, '2026-12-10', {random: () => .99, now: 300000000, storage}), null);
});
