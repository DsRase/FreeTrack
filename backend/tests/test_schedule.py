from datetime import date, datetime, time, timezone

from freetrack.schedule import LegacyRule, Rule, instant, occurrence_number


def test_weekly_count_and_interval():
    rule = LegacyRule(start_date=date(2026, 1, 5), weekdays=[1], interval_weeks=1, local_time=time(9), duration_minutes=60, timezone='UTC', count=3)
    assert [occurrence_number(rule, date(2026, 1, d)) for d in (5, 12, 19, 26)] == [1, 2, 3, 4]
    rule = rule.model_copy(update={'interval_weeks': 2, 'weekdays': [1, 3]})
    assert occurrence_number(rule, date(2026, 1, 14)) == 0
    assert occurrence_number(rule, date(2026, 1, 19)) == 3


def test_dst_gap_and_ambiguous_time():
    rule = Rule(start_date=date(2026, 1, 1), weekdays=[7], local_time=time(2, 30), duration_minutes=60, timezone='Europe/Berlin')
    assert instant(rule, date(2026, 3, 29)) == datetime(2026, 3, 29, 1, 30, tzinfo=timezone.utc)
    assert instant(rule, date(2026, 10, 25)) == datetime(2026, 10, 25, 0, 30, tzinfo=timezone.utc)


def test_calendar_includes_distant_moved_exception_with_stable_id():
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    from freetrack.domain import Task
    from freetrack.schedule import ExceptionItem, Series, calendar

    task = Task(id='task', workspace_id='workspace', title='Task', description='', status='todo', type_id='type', tags=[], version=1)
    series = Series(id='series', workspace_id='workspace', task_id='task', rule={
        'start_date': '2025-01-06', 'weekdays': [1], 'local_time': '09:00:00',
        'duration_minutes': 60, 'timezone': 'UTC',
    })
    moved = ExceptionItem(series_id='series', occurrence_date=date(2025, 1, 6),
                          start_at=datetime(2026, 1, 6, 12, tzinfo=timezone.utc),
                          end_at=datetime(2026, 1, 6, 13, tzinfo=timezone.utc), cancelled=False)
    db = MagicMock()
    db.scalars.side_effect = [MagicMock(all=lambda: [series]), MagicMock(all=lambda: [task]), MagicMock(all=lambda: [moved])] * 2
    args = dict(from_at=datetime(2026, 1, 6, tzinfo=timezone.utc), to_at=datetime(2026, 1, 7, tzinfo=timezone.utc),
                limit=50, offset=0, db=db, access=SimpleNamespace(workspace_id='workspace'))
    first = calendar(**args)['items']
    second = calendar(**args)['items']
    assert len(first) == 1
    assert first[0]['occurrence_date'] == '2025-01-06'
    assert first[0]['id'] == second[0]['id']


def test_splitting_an_already_split_series_keeps_its_end(monkeypatch):
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    from freetrack import schedule

    rule = Rule(start_date=date(2026, 1, 5), weekdays=[1], local_time=time(9), duration_minutes=60, timezone='UTC')
    series = schedule.Series(id='series', workspace_id='workspace', task_id='task', rule=rule.model_dump(mode='json'), stop_before=date(2026, 2, 2))
    db = MagicMock()
    monkeypatch.setattr(schedule, 'checked', lambda *args: series)
    monkeypatch.setattr(schedule, 'get_item', lambda *args, **kwargs: SimpleNamespace(version=1))
    monkeypatch.setattr(schedule, 'future_exceptions', lambda *args: [])
    payload = schedule.Change(scope='following', version=1, rule=rule.model_copy(update={'start_date': date(2026, 1, 19)}))
    result = schedule.update_occurrence('series', date(2026, 1, 19), payload, db, SimpleNamespace(workspace_id='workspace', kind='session'))
    assert series.stop_before == date(2026, 1, 19)
    assert result['stop_before'] == date(2026, 2, 2)
