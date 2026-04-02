"""
Сервисы приложения
"""
from .statistics_service import (
    get_devices_statistics,
    invalidate_statistics_cache,
    statistics_cache,
    get_cache_info,
    WARRANTY_THRESHOLD_DAYS,
    CACHE_TTL_SECONDS
)
from .kits_statistics_service import (
    invalidate_kits_statistics_cache,
    kits_statistics_cache
)

__all__ = [
    "get_devices_statistics",
    "invalidate_statistics_cache",
    "statistics_cache",
    "get_cache_info",
    "WARRANTY_THRESHOLD_DAYS",
    "CACHE_TTL_SECONDS",
    "invalidate_kits_statistics_cache",
    "kits_statistics_cache"
]
