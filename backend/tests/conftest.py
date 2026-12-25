"""Prerequisites for source comparisons that need the private API cache."""
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest


@pytest.fixture(scope="session")
def populated_sunnah_index():
    path = Path(__file__).resolve().parents[1] / ".cache/sunnah-v1.sqlite"
    if not path.is_file():
        pytest.skip("Sunnah index not installed")
    # Importing the reader creates the schema even on a clean CI runner.
    # A partially loaded index must still be tested and report missing records.
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
        if not db.execute("SELECT 1 FROM records LIMIT 1").fetchone():
            pytest.skip("Sunnah index is empty")
