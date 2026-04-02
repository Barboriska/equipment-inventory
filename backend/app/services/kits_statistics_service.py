"""
Сервис статистики для комплектов
Оптимизированные SQL запросы с кэшированием
"""
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, Optional
import time

logger = logging.getLogger(__name__)

# Константы
CACHE_TTL_SECONDS = 300  # 5 минут кэш (увеличено для стабильности)


class KitsStatisticsCache:
    """Простой кэш с временем жизни"""

    def __init__(self, ttl_seconds: int = CACHE_TTL_SECONDS):
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._ttl = ttl_seconds

    def get(self, key: str) -> Optional[Dict[str, Any]]:
        """Получение значения из кэша"""
        item = self._cache.get(key)
        if item is None:
            return None

        if datetime.now() > item['expires']:
            self._cache.pop(key, None)
            return None

        return item['value']

    def set(self, key: str, value: Dict[str, Any], ttl: Optional[int] = None):
        """Установка значения в кэш"""
        expires = datetime.now() + timedelta(seconds=ttl or self._ttl)
        self._cache[key] = {'value': value, 'expires': expires}

    def invalidate(self, key: str):
        """Удаление значения из кэша"""
        self._cache.pop(key, None)

    def clear(self):
        """Очистка всего кэша"""
        self._cache.clear()


# Глобальный кэш для статистики комплектов
kits_statistics_cache = KitsStatisticsCache()


def invalidate_kits_statistics_cache():
    """Инвалидация кэша статистики комплектов"""
    kits_statistics_cache.invalidate("kits_statistics")
    logger.debug("Kits statistics cache invalidated")
