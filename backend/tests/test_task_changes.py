import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from freetrack.auth import Access
from freetrack.db import Base
from freetrack.domain import CustomField, Task, apply_task_filters, validate_custom_values


def test_custom_field_values_and_filter_validation():
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        access = Access(actor_id='owner', workspace_id='w', scope='write', kind='session')
        field = CustomField(id='f', workspace_id='w', name='Field', kind='select', options=['one'], allowed_ids=[])
        db.add(field)
        db.flush()
        validate_custom_values(db, access, {'f': 'one'}, {})
        with pytest.raises(HTTPException):
            validate_custom_values(db, access, {'f': 'other'}, {})
        validate_custom_values(db, access, {'f': 'other'}, {'f': 'other'})
        with pytest.raises(HTTPException):
            apply_task_filters(select(Task), db, access, '[{"field":"unknown","op":"eq","value":"x"}]')


def test_filter_types_and_references_are_validated():
    from freetrack.domain import Project, filter_registry

    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        access = Access(actor_id='owner', workspace_id='w', scope='write', kind='session')
        db.add_all([
            CustomField(id='choice', workspace_id='w', name='Choice', kind='select', options=['yes'], allowed_ids=[]),
            CustomField(id='link', workspace_id='w', name='Link', kind='project', options=[], allowed_ids=['p']),
            CustomField(id='period', workspace_id='w', name='Period', kind='range', options=[], allowed_ids=[]),
            Project(id='p', workspace_id='other', title='Private'),
        ])
        db.flush()
        for condition in (
            {'field': [], 'op': 'eq', 'value': 'x'},
            {'field': 'title', 'op': 'contains', 'value': True},
            {'field': 'overdue', 'op': 'empty'},
            {'field': 'custom:choice', 'op': 'eq', 'value': 'unknown'},
            {'field': 'custom:link', 'op': 'eq', 'value': 'p'},
            {'field': 'custom:period', 'op': 'before', 'value': '2026-01-01'},
        ):
            with pytest.raises(HTTPException):
                apply_task_filters(select(Task), db, access, [condition])
        registry = {entry['key']: entry for entry in filter_registry(db, access)}
        assert registry['overdue']['operators'] == ['eq', 'ne']
        assert registry['custom:period']['operators'] == ['before', 'after', 'empty']
        apply_task_filters(select(Task), db, access, [{'field': 'custom:period', 'op': 'before', 'value': '2026-01-01T00:00:00Z'}])


def test_manual_cursor_rejects_stale_version_and_scope():
    from freetrack.domain import decode_manual_cursor, encode_manual_cursor

    cursor = encode_manual_cursor('task', 4, 'active')
    assert decode_manual_cursor(cursor, 4, 'active')['id'] == 'task'
    with pytest.raises(HTTPException) as stale:
        decode_manual_cursor(cursor, 5, 'active')
    assert stale.value.status_code == 409
    with pytest.raises(HTTPException):
        decode_manual_cursor(cursor, 4, 'archive')


def test_archive_page_merges_tasks_and_occurrences_across_pages():
    from freetrack.domain import archive_page_keys

    tasks = [((1, 'a'), 'a', None), ((2, 'b'), 'b', None), ((4, 'd'), 'd', None)]
    occurrences = [((1, 'c'), 'c', {'id': 'c'}), ((3, 'e'), 'e', {'id': 'e'})]
    first = archive_page_keys(iter(tasks), iter(occurrences), 0, 2)
    second = archive_page_keys(iter(tasks), iter(occurrences), 2, 2)
    third = archive_page_keys(iter(tasks), iter(occurrences), 4, 2)
    assert [row[1] for row in first + second + third] == ['a', 'c', 'b', 'e', 'd']
