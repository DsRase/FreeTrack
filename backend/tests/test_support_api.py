from datetime import date

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from freetrack.attachments import file_bytes
from freetrack.schedule import Rule, Series, last_count_date
from freetrack.settings import SettingsInput


def test_legacy_count_respects_series_boundary_and_new_rules_reject_count():
    values = {'start_date': '2025-01-06', 'weekdays': [1, 3], 'interval_weeks': 1,
              'local_time': '09:00', 'duration_minutes': 30, 'timezone': 'UTC', 'count': 5}
    with pytest.raises(ValidationError):
        Rule.model_validate(values)
    with pytest.raises(ValidationError):
        Rule.model_validate({**{k: v for k, v in values.items() if k != 'count'}, 'interval_weeks': 1.5})
    series = Series(rule=values, stop_before=date(2025, 1, 20))
    assert last_count_date(series) == date(2025, 1, 15)


def test_documents_and_timezone_validation():
    assert file_bytes(b'hello', 'note.txt', 'text/plain') == (b'hello', 'text/plain')
    with pytest.raises(HTTPException):
        file_bytes(b'not a pdf', 'file.pdf', 'application/pdf')
    with pytest.raises(ValidationError):
        SettingsInput(language='en', timezone='not/a-zone', theme='system')


def test_document_formats_and_mismatch():
    csv_data = 'имя,значение\n"текст, с запятой","кавычка ""да"""\n'.encode()
    assert file_bytes(csv_data, 'data.csv', 'text/csv')[0] == csv_data
    assert file_bytes(b'%PDF-1.7\ncontent\n%%EOF\n', 'file.pdf', 'application/pdf')[0].endswith(b'%%EOF\n')
    for data, name, mime in (
        (b'<!DOCTYPE html><html></html>', 'page.txt', 'text/plain'),
        (b'<?xml version="1.0"?><svg></svg>', 'image.txt', 'text/plain'),
        (b'a,b\n"unterminated', 'data.csv', 'text/csv'),
        (b'%PDF-not-a-version\n%%EOF', 'bad.pdf', 'application/pdf'),
        (b'%PDF-1.7\n%%EOF\ntrailing content', 'bad.pdf', 'application/pdf'),
    ):
        with pytest.raises(HTTPException):
            file_bytes(data, name, mime)
