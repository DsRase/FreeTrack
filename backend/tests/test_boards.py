import pytest
from fastapi import HTTPException

from freetrack.boards import normalize_blocks, validate_blocks


def test_legacy_blocks_keep_content_and_get_stable_geometry():
    old = [{'kind': 'text', 'title': 'Goal', 'text': '*done*'}, {'kind': 'table', 'columns': ['title', 'status'], 'sort': {'field': 'title', 'direction': 'asc'}}, {'kind': 'kanban'}]
    blocks = normalize_blocks(old, 'board')
    assert blocks == normalize_blocks(old, 'board')
    assert blocks[0]['text'] == '*done*'
    assert blocks[1]['columns'] == ['title', 'status']
    assert blocks[1]['sort'] == old[1]['sort']
    assert [c['status'] for c in blocks[2]['kanban_columns']] == ['todo', 'in_progress', 'done', 'skipped']
    validate_blocks(blocks)


def test_rejects_overlaps_and_duplicate_cards():
    blocks = normalize_blocks([{'kind': 'kanban'}, {'kind': 'text'}], 'board')
    blocks[1]['y'] = 0
    with pytest.raises(HTTPException):
        validate_blocks(blocks)
    blocks[1]['y'] = 4
    blocks[0]['kanban_columns'][0]['cards'] = ['task']
    blocks[0]['kanban_columns'][1]['cards'] = ['task']
    with pytest.raises(HTTPException):
        validate_blocks(blocks)


def test_legacy_blocks_avoid_explicit_geometry_and_reject_ragged_table():
    blocks = normalize_blocks([
        {'kind': 'text', 'x': 0, 'y': 0, 'w': 6, 'h': 4},
        {'kind': 'table', 'cells': [['one', 'two'], ['three']]},
    ], 'board')
    assert blocks[1]['y'] >= 4
    with pytest.raises(HTTPException):
        validate_blocks(blocks)


def test_board_references_reject_new_missing_tasks_but_prune_old_ones():
    from types import SimpleNamespace
    from freetrack.boards import validate_card_references

    class DB:
        def scalars(self, statement):
            return []

    blocks = normalize_blocks([{'kind': 'kanban'}], 'board')
    blocks[0]['kanban_columns'][0]['cards'] = ['missing']
    with pytest.raises(HTTPException):
        validate_card_references(DB(), SimpleNamespace(workspace_id='owner'), blocks, None)
    previous = normalize_blocks([{'kind': 'kanban'}], 'board')
    previous[0]['kanban_columns'][0]['cards'] = ['missing']
    validate_card_references(DB(), SimpleNamespace(workspace_id='owner'), blocks, None, previous)
    assert blocks[0]['kanban_columns'][0]['cards'] == []
