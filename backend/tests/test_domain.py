from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException

from freetrack.domain import validate_task


def test_interval_requires_both_edges_and_ten_minutes():
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    base = {'title': 'Задача', 'status': 'todo', 'tags': []}
    for interval in ({'start_at': start}, {'start_at': start, 'end_at': start + timedelta(minutes=9)}):
        with pytest.raises(HTTPException) as error:
            validate_task(None, None, base | interval)
        assert error.value.status_code == 422
    validate_task(None, None, base | {'start_at': start, 'end_at': start + timedelta(minutes=10)})


def test_task_title_and_status_are_required():
    for task in ({'title': ' ', 'status': 'todo'}, {'title': 'Задача', 'status': 'unknown'}):
        with pytest.raises(HTTPException):
            validate_task(None, None, task)


def test_board_table_settings_validate_and_remain_optional():
    from freetrack.domain import Board, validate_config

    validate_config(Board, {'blocks': [{'kind': 'table'}, {'kind': 'table', 'columns': ['title', 'due_at'], 'sort': {'field': 'due_at', 'direction': 'desc'}}]})
    for block in (
        {'kind': 'table', 'columns': ['title', 'unknown']},
        {'kind': 'table', 'sort': {'field': 'title', 'direction': 'sideways'}},
        {'kind': 'text', 'columns': ['title']},
    ):
        with pytest.raises(HTTPException):
            validate_config(Board, {'blocks': [block]})
