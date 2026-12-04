import io

import pytest
from fastapi import HTTPException
from PIL import Image

from freetrack.attachments import image_bytes
from freetrack import mcp_server


def test_image_is_decoded_and_metadata_removed():
    source = io.BytesIO()
    Image.new('RGB', (2, 2), 'red').save(source, format='PNG', exif=b'Exif\x00\x00secret')
    data, content_type = image_bytes(source.getvalue())
    assert content_type == 'image/png'
    with Image.open(io.BytesIO(data)) as image:
        assert image.size == (2, 2)
        assert 'exif' not in image.info
    with pytest.raises(HTTPException):
        image_bytes(b'<svg></svg>')


def test_image_applies_valid_exif_orientation():
    source = io.BytesIO()
    exif = Image.Exif()
    exif[274] = 6
    Image.new('RGB', (2, 3), 'red').save(source, format='JPEG', exif=exif)
    data, _ = image_bytes(source.getvalue())
    with Image.open(io.BytesIO(data)) as image:
        assert image.size == (3, 2)
        assert not image.getexif()


def test_mcp_rejects_remote_http_before_reading_token(monkeypatch):
    monkeypatch.setenv('FREETRACK_API_URL', 'http://example.com')
    monkeypatch.delenv('FREETRACK_TOKEN_FILE', raising=False)
    assert mcp_server.api_request('GET', '/tasks')['error']['code'] == 'configuration'
