"""Local storage configuration from environment variables."""
from __future__ import annotations

import os


class StorageConfig:
    root_path: str = os.getenv("STORAGE_ROOT_PATH", "./storage")
