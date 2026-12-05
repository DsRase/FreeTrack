"""Seed and measure a disposable FreeTrack PostgreSQL instance.

Run migrations, set the owner password and create a read token on a separate,
clean instance first. From backend, point DATABASE_URL_FILE (or DATABASE_URL)
to that same instance and run:

    uv run --locked python tests/benchmark.py --base-url http://127.0.0.1:8080 --token-file /secure/read-token

Use --token-file - to read the token from stdin. Never use a production database.
The script refuses existing user content and commits the seed in one transaction.
It warms each endpoint, then measures 100 requests in batches of five. Times are
client elapsed milliseconds, including network and response transfer, so they
are an upper estimate of server time. Record VPS hardware and deployment details
alongside the output; the monthly statistics endpoint is deferred for this stage.
The dataset uses a fixed UTC week, 10% text matches, 20% scheduled tasks spread
over a year, and 200 weekly series split between finite and indefinite rules.
"""
import argparse
import concurrent.futures
import ipaddress
import json
import math
import sys
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import httpx

from sqlalchemy import insert, select, text

from freetrack.auth import Owner, Token, digest, now
from freetrack.db import SessionLocal, engine, new_id
from freetrack.domain import Project, Task, TaskEvent, Taxonomy
from freetrack.schedule import ExceptionItem, Series

WEEK = datetime(2026, 1, 5, tzinfo=timezone.utc)
USER_TABLES = ('projects', 'tasks', 'task_events', 'task_links', 'boards',
               'templates', 'idempotency_keys', 'schedule_series',
               'schedule_exceptions', 'attachments', 'themes')


def fetch(base, token, path, params=None):
    started = time.perf_counter()
    try:
        with httpx.Client(timeout=60, follow_redirects=False, trust_env=False) as client:
            response = client.get(base + '/api/v1/' + path, params=params, headers={'Authorization': 'Bearer ' + token})
            response.raise_for_status()
            body = response.json()
    except (httpx.HTTPError, ValueError):
        raise RuntimeError(f'{path}: HTTP request failed or returned invalid JSON') from None
    return (time.perf_counter() - started) * 1000, body


def seed(base, token):
    if engine.dialect.name != 'postgresql':
        raise RuntimeError('A dedicated PostgreSQL database is required')
    # Fetch before locking: the endpoint may acquire database locks itself.
    _, remote = fetch(base, token, 'taxonomy')
    with SessionLocal.begin() as db:
        # Block concurrent writes until the emptiness check and seed commit finish.
        for table in (*USER_TABLES, 'taxonomy', 'owners', 'access_tokens'):
            db.execute(text(f'LOCK TABLE {table} IN SHARE ROW EXCLUSIVE MODE'))
        for table in USER_TABLES:
            if db.execute(text(f'SELECT 1 FROM {table} LIMIT 1')).first():
                raise RuntimeError(f'Database is not clean: {table} contains data')
        owner = db.scalar(select(Owner))
        types = db.scalars(select(Taxonomy)).all()
        if not owner or len(types) != 1 or types[0].workspace_id != owner.workspace_id or types[0].kind != 'type' or not types[0].is_default:
            raise RuntimeError('Expected one owner and its single default type')
        access = db.scalar(select(Token).where(Token.token_hash == digest(token)))
        if not access or access.expires_at <= now():
            raise RuntimeError('Token is absent or expired in the target database')
        # Compare with the validated database state while it is locked.
        if remote.get('total') != 1 or remote['items'][0]['id'] != types[0].id:
            raise RuntimeError('HTTP server and database do not match')
        workspace, type_id = owner.workspace_id, types[0].id
        projects = [dict(id=new_id(), workspace_id=workspace, title=f'Benchmark project {i:03}') for i in range(100)]
        db.execute(insert(Project), projects)
        tasks, events, series, exceptions = [], [], [], []
        for i in range(25_000):
            task_id = new_id()
            project_id = projects[i % 100]['id']
            status = 'done' if 200 <= i < 5_000 else 'todo'
            task = dict(id=task_id, workspace_id=workspace, project_id=project_id,
                        type_id=type_id, title=f'{"needle " if i % 10 == 0 else ""}Benchmark {"series" if i < 200 else "task"} {i:05}',
                        status=status, created_at=WEEK - timedelta(days=i % 365))
            if i % 5 == 0 and i >= 200:
                start = WEEK + timedelta(days=(i * 37 % 365) - 182, hours=i % 24)
                task.update(start_at=start, end_at=start + timedelta(hours=1))
            tasks.append(task)
            events.append(dict(id=new_id(), workspace_id=workspace, task_id=task_id,
                               project_id=project_id, event='created', created_at=task['created_at']))
            if status == 'done':
                events.append(dict(id=new_id(), workspace_id=workspace, task_id=task_id,
                                   project_id=project_id, event='done', created_at=WEEK))
            if i < 200:
                rule = dict(start_date='2025-12-01', weekdays=[i % 7 + 1], interval_weeks=1,
                            local_time='09:00:00', duration_minutes=60, timezone='UTC',
                            count=12 if i % 2 == 0 else None, until_date=None)
                series_id = new_id()
                series.append(dict(id=series_id, workspace_id=workspace, task_id=task_id, rule=rule))
                if i < 100:
                    exceptions.append(dict(id=new_id(), series_id=series_id,
                                           occurrence_date=(WEEK + timedelta(days=i % 7)).date(),
                                           status='done', cancelled=False))
        db.execute(insert(Task), tasks)
        db.execute(insert(TaskEvent), events)
        db.execute(insert(Series), series)
        db.execute(insert(ExceptionItem), exceptions)
    print('Seed committed: 25000 tasks, 100 projects, 29800 events, 200 series (100 finite, 100 indefinite), 100 closed occurrences.')


def measure(base, token, name, path, params):
    for _ in range(10):
        fetch(base, token, path, params)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda _: fetch(base, token, path, params), range(100)))
    elapsed = sorted(item[0] for item in results)
    totals = sorted({item[1]['total'] for item in results})
    lengths = sorted({len(item[1]['items']) for item in results})
    print(f'{name}: n=100, concurrency=5, client p95={elapsed[math.ceil(0.95 * len(elapsed)) - 1]:.1f} ms, '
          f'items/page={lengths}, total={totals}, limit=50')
    if len(totals) != 1 or len(lengths) != 1 or totals[0] == 0:
        raise RuntimeError(f'{name}: inconsistent or empty response')
    pages = [[item['id'] for item in result[1]['items']] for result in results]
    if lengths != [50] or any(page != pages[0] for page in pages):
        raise RuntimeError(f'{name}: first page is incomplete or unstable')
    second_params = dict(params, offset=50)
    _, second = fetch(base, token, path, second_params)
    _, repeated = fetch(base, token, path, second_params)
    second_ids = [item['id'] for item in second['items']]
    if (len(second_ids) != 50 or second_ids != [item['id'] for item in repeated['items']]
            or len(set(pages[0] + second_ids)) != 100 or second['total'] != totals[0]):
        raise RuntimeError(f'{name}: second page is incomplete, unstable or overlaps the first')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--base-url', required=True)
    parser.add_argument('--token-file', required=True, help='token file or - for stdin')
    args = parser.parse_args()
    url = urlsplit(args.base_url)
    try:
        loopback = url.hostname == 'localhost' or ipaddress.ip_address(url.hostname or '').is_loopback
    except ValueError:
        loopback = False
    if (url.scheme != 'https' and not (url.scheme == 'http' and loopback)) or not url.hostname or url.username or url.password or url.path not in ('', '/') or url.query or url.fragment:
        parser.error('base URL must be an HTTPS or loopback HTTP origin without credentials')
    try:
        if args.token_file == '-':
            token = sys.stdin.readline().strip()
        else:
            with open(args.token_file, encoding='utf-8') as file:
                token = file.read().strip()
        if not token or '\n' in token or '\r' in token:
            raise RuntimeError('Token file must contain one token')
        base = args.base_url.rstrip('/')
        seed(base, token)
        measure(base, token, 'tasks', 'tasks', {'q': 'needle', 'limit': 50,
                'filters': json.dumps([{'field': 'status', 'op': 'eq', 'value': 'todo'}])})
        measure(base, token, 'archive', 'tasks', {'q': 'Benchmark series', 'scope': 'archive', 'limit': 50})
        measure(base, token, 'calendar', 'calendar', {'from_at': WEEK.isoformat(),
                'to_at': (WEEK + timedelta(days=7)).isoformat(), 'limit': 50})
    except (RuntimeError, OSError) as exc:
        print(f'Benchmark stopped: {exc}', file=sys.stderr)
        return 1
    except Exception:
        print('Benchmark stopped: database or response error; inspect the disposable instance.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
