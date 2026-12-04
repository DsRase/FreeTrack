"""MCP stdio adapter for the FreeTrack REST API."""
import ipaddress
import os
from urllib.parse import urlsplit

import httpx
from mcp.server.fastmcp import FastMCP

mcp = FastMCP('FreeTrack')


def api_request(method: str, path: str, *, params=None, body=None):
    url = os.environ.get('FREETRACK_API_URL', '').rstrip('/')
    parsed = urlsplit(url)
    try:
        loopback = parsed.hostname == 'localhost' or ipaddress.ip_address(parsed.hostname or '').is_loopback
    except ValueError:
        loopback = False
    if (parsed.scheme != 'https' and not (parsed.scheme == 'http' and loopback)) or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
        return {'error': {'code': 'configuration', 'message': 'API URL must use HTTPS or loopback HTTP'}}
    try:
        with open(os.environ['FREETRACK_TOKEN_FILE'], encoding='utf-8') as f:
            token = f.read().strip()
        if not token:
            raise ValueError('empty token')
        with httpx.Client(timeout=30, follow_redirects=False, trust_env=False) as client:
            response = client.request(method, f'{url}/api/v1{path}', params=params, json=body, headers={'Authorization': f'Bearer {token}'})
        if response.is_error or response.is_redirect:
            try:
                detail = response.json().get('detail', 'API request failed')
            except (ValueError, AttributeError):
                detail = 'API request failed'
            return {'error': {'code': 'api_error', 'status': response.status_code, 'detail': detail}}
        return response.json() if response.content else {'ok': True}
    except (OSError, KeyError, ValueError, httpx.HTTPError):
        return {'error': {'code': 'unavailable', 'message': 'API request failed or configuration unavailable'}}


@mcp.tool()
def search_tasks(query: str = '', limit: int = 50, cursor: str | None = None):
    """Search tasks, returning at most 200 results and a continuation cursor."""
    return api_request('GET', '/tasks', params={'q': query, 'limit': max(1, min(limit, 200)), **({'cursor': cursor} if cursor else {})})


@mcp.tool()
def get_task(task_id: str):
    """Read a task by ID."""
    from urllib.parse import quote
    return api_request('GET', '/tasks/' + quote(task_id, safe=''))


@mcp.tool()
def create_task(title: str, description: str = '', project_id: str | None = None):
    """Create a task."""
    body = {'title': title, 'description': description}
    if project_id is not None:
        body['project_id'] = project_id
    return api_request('POST', '/tasks', body=body)


@mcp.tool()
def update_task(task_id: str, version: int, changes: dict):
    """Update task fields using its current version; the API validates changes."""
    from urllib.parse import quote
    return api_request('PATCH', '/tasks/' + quote(task_id, safe=''), body={**changes, 'version': version})


@mcp.tool()
def set_task_status(task_id: str, version: int, status: str):
    """Change a task status using its current version."""
    from urllib.parse import quote
    return api_request('PATCH', '/tasks/' + quote(task_id, safe=''), body={'version': version, 'status': status})


@mcp.tool()
def set_occurrence_status(series_id: str, occurrence_date: str, status: str):
    """Change the status of one occurrence; occurrence_date is YYYY-MM-DD."""
    from urllib.parse import quote
    return api_request('PATCH', '/series/' + quote(series_id, safe='') + '/occurrences/' + quote(occurrence_date, safe=''), body={'scope': 'one', 'status': status})


@mcp.tool()
def list_projects(limit: int = 50, offset: int = 0):
    """List projects with bounded pagination."""
    return api_request('GET', '/projects', params={'limit': max(1, min(limit, 200)), 'offset': max(0, offset)})


@mcp.tool()
def get_calendar(from_at: str, to_at: str, limit: int = 50, offset: int = 0):
    """Read a calendar range using ISO 8601 timestamps with time zones."""
    return api_request('GET', '/calendar', params={'from_at': from_at, 'to_at': to_at, 'limit': max(1, min(limit, 200)), 'offset': max(0, offset)})


def main():
    mcp.run(transport='stdio')


if __name__ == '__main__':
    main()
