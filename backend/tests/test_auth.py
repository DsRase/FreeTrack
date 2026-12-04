from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from freetrack.auth import LoginLimit, Owner, Token, BrowserSession, now, password_hasher
from freetrack.db import Base, get_db
from freetrack.main import app


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine, expire_on_commit=False)
    with sessions.begin() as db:
        db.add(LoginLimit(id=1, attempts=0, window_start=now()))
        db.add(Owner(id="owner", workspace_id="workspace", password_hash=password_hasher.hash("correct horse battery")))
    def override():
        with sessions() as db:
            yield db
    app.dependency_overrides[get_db] = override
    with TestClient(app, headers={"origin": "http://localhost:8080"}) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def test_session_csrf_and_token_permissions(client):
    assert client.get("/api/v1/settings").status_code == 401
    assert client.post("/api/v1/auth/login", json={"password": "wrong"}).status_code == 401
    response = client.post("/api/v1/auth/login", json={"password": "correct horse battery"})
    assert response.status_code == 200
    csrf = response.json()["csrf_token"]
    assert client.put("/api/v1/settings", json={"language": "en", "timezone": "UTC", "theme": "dark"}).status_code == 403
    headers = {"x-csrf-token": csrf}
    token = client.post("/api/v1/auth/tokens", headers=headers, json={"name": "read", "scope": "read", "expires_at": (now() + timedelta(days=1)).isoformat()}).json()
    bearer = {"authorization": "Bearer " + token["token"]}
    assert client.get("/api/v1/settings", headers=bearer).status_code == 200
    assert client.put("/api/v1/settings", headers=bearer, json={"language": "en", "timezone": "UTC", "theme": "dark"}).status_code == 403
    assert client.delete("/api/v1/auth/tokens/" + token["id"], headers=headers).status_code == 204
    assert client.get("/api/v1/settings", headers=bearer).status_code == 401
    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/v1/settings").status_code == 401


def test_deleted_task_series_is_not_readable(client):
    csrf = client.post('/api/v1/auth/login', json={'password': 'correct horse battery'}).json()['csrf_token']
    headers = {'x-csrf-token': csrf}
    task = client.post('/api/v1/tasks', headers=headers, json={'title': 'Recurring'}).json()
    series = client.post(f"/api/v1/tasks/{task['id']}/series", headers=headers, json={
        'start_date': '2026-01-05', 'weekdays': [1], 'local_time': '09:00',
        'duration_minutes': 60, 'timezone': 'UTC',
    }).json()
    assert client.get(f"/api/v1/series/{series['id']}").status_code == 200
    assert client.delete(f"/api/v1/tasks/{task['id']}", headers=headers).status_code == 200
    assert client.get(f"/api/v1/series/{series['id']}").status_code == 404


def test_search_treats_wildcards_as_literal_text(client):
    csrf = client.post('/api/v1/auth/login', json={'password': 'correct horse battery'}).json()['csrf_token']
    headers = {'x-csrf-token': csrf}
    for title in ('100% done', '1000 done'):
        assert client.post('/api/v1/tasks', headers=headers, json={'title': title}).status_code == 200
    result = client.get('/api/v1/tasks', params={'q': '100%'}).json()
    assert [task['title'] for task in result['items']] == ['100% done']
    tag = client.post('/api/v1/taxonomy', headers=headers, json={'kind': 'tag', 'name': 'Tag'}).json()
    task = result['items'][0]
    client.patch(f"/api/v1/tasks/{task['id']}", headers=headers, json={'version': task['version'], 'tags': [tag['id']]})
    assert client.get('/api/v1/tasks', params={'tag_id': '%'}).json()['items'] == []


def test_write_token_cannot_discard_future_exceptions(client):
    csrf = client.post('/api/v1/auth/login', json={'password': 'correct horse battery'}).json()['csrf_token']
    headers = {'x-csrf-token': csrf}
    task = client.post('/api/v1/tasks', headers=headers, json={'title': 'Recurring'}).json()
    rule = {'start_date': '2026-01-05', 'weekdays': [1], 'local_time': '09:00', 'duration_minutes': 60, 'timezone': 'UTC'}
    series = client.post(f"/api/v1/tasks/{task['id']}/series", headers=headers, json=rule).json()
    path = f"/api/v1/series/{series['id']}/occurrences/2026-01-05"
    assert client.patch(path, headers=headers, json={'scope': 'one', 'status': 'done'}).status_code == 200
    token = client.post('/api/v1/auth/tokens', headers=headers, json={
        'name': 'write', 'scope': 'write', 'expires_at': (now() + timedelta(days=1)).isoformat(),
    }).json()['token']
    response = client.patch(path, headers={'authorization': 'Bearer ' + token}, json={'scope': 'following', 'rule': rule, 'confirm': True})
    assert response.status_code == 403
    assert client.get(path + '/exceptions').json()['items'][0]['status'] == 'done'
