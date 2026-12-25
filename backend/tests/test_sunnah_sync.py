from unittest.mock import Mock

import pytest

from services import sunnah_index as index


def test_catalog_throttling_recovers_with_bounded_backoff(monkeypatch):
    request = Mock(side_effect=[index.Unavailable(429), {"data": []}, {"data": []}])
    monkeypatch.setattr(index, "_request", request)
    monkeypatch.setattr(index._session, "syncing", True, raising=False)
    monkeypatch.setattr(index._session, "next_request", 0, raising=False)
    clock = Mock(monotonic=Mock(return_value=1))
    monkeypatch.setattr(index, "time", clock)
    index.fetch()
    index.fetch("/books")
    clock.sleep.assert_any_call(65)
    assert clock.sleep.call_args.args[0] == pytest.approx(1.35)
    assert request.call_count == 3


def test_sync_does_not_retry_auth_errors_or_slow_reader(monkeypatch):
    request = Mock(side_effect=index.Unavailable(401))
    monkeypatch.setattr(index, "_request", request)
    monkeypatch.setattr(index, "_sync", lambda refresh: index.fetch())
    with pytest.raises(index.Unavailable):
        index.sync()
    assert not index._session.syncing
    assert request.call_count == 1
    request.side_effect = index.Unavailable(429)
    with pytest.raises(index.Unavailable):
        index.fetch()
    assert request.call_count == 2
