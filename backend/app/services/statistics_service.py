"""
Сервис статистики для устройств
Оптимизированные SQL запросы с кэшированием
"""
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, Optional, List
from functools import lru_cache
import time

logger = logging.getLogger(__name__)

# Константы
WARRANTY_THRESHOLD_DAYS = 30  # Дней до истечения срока службы для предупреждения
CACHE_TTL_SECONDS = 300  # 5 минут кэш


class StatisticsCache:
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
            del self._cache[key]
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


# Глобальный кэш для статистики
statistics_cache = StatisticsCache()


def get_devices_statistics(db) -> Dict[str, Any]:
    """
    Получить статистику по устройствам с оптимизированными SQL запросами
    
    Использует GROUP BY вместо подсчета в Python
    Кэширует результат на 5 минут
    
    Args:
        db: Экземпляр базы данных
    
    Returns:
        Словарь со статистикой
    """
    cache_key = "devices_statistics"
    cached = statistics_cache.get(cache_key)
    
    if cached is not None:
        logger.debug("Statistics returned from cache")
        return cached
    
    start_time = time.time()
    
    try:
        # По типам устройств - один SQL запрос с GROUP BY
        db.cursor.execute('''
            SELECT dt.type_name, COUNT(d.id)
            FROM devices d
            LEFT JOIN device_types dt ON d.device_type_id = dt.id
            GROUP BY dt.type_name
        ''')
        by_type = {row[0]: row[1] for row in db.cursor.fetchall() if row[0]}
        
        # По статусам - один SQL запрос с GROUP BY
        db.cursor.execute('''
            SELECT status, COUNT(*)
            FROM devices
            WHERE status IS NOT NULL AND status != ''
            GROUP BY status
        ''')
        by_status = {row[0]: row[1] for row in db.cursor.fetchall()}
        
        # По операционным статусам - один SQL запрос с GROUP BY
        db.cursor.execute('''
            SELECT operational_status, COUNT(*)
            FROM devices
            WHERE operational_status IS NOT NULL AND operational_status != ''
            GROUP BY operational_status
        ''')
        operational_status = {row[0]: row[1] for row in db.cursor.fetchall()}
        
        # Общее количество
        db.cursor.execute('SELECT COUNT(*) FROM devices')
        total = db.cursor.fetchone()[0]
        
        # Истекающий срок службы - оптимизированный запрос
        threshold_date = (datetime.now() + timedelta(days=WARRANTY_THRESHOLD_DAYS)).strftime('%Y-%m-%d')
        today = datetime.now().strftime('%Y-%m-%d')
        
        db.cursor.execute('''
            SELECT COUNT(*)
            FROM devices
            WHERE warranty_until IS NOT NULL
              AND warranty_until != ''
              AND warranty_until >= ?
              AND warranty_until <= ?
        ''', (today, threshold_date))
        warranty_expires_soon = db.cursor.fetchone()[0]
        
        result = {
            "total": total,
            "by_type": by_type,
            "by_status": by_status,
            "by_operational_status": operational_status,
            "warranty_expires_soon": warranty_expires_soon
        }
        
        # Кэшируем результат
        statistics_cache.set(cache_key, result)
        
        elapsed = time.time() - start_time
        logger.info(f"Statistics computed in {elapsed:.3f}s")
        
        return result
        
    except Exception as e:
        logger.error(f"Error computing statistics: {e}")
        # Возвращаем пустую статистику при ошибке
        return {
            "total": 0,
            "by_type": {},
            "by_status": {},
            "by_operational_status": {},
            "warranty_expires_soon": 0
        }


def invalidate_statistics_cache():
    """Инвалидация кэша статистики"""
    statistics_cache.invalidate("devices_statistics")
    logger.debug("Statistics cache invalidated")


def get_cache_info() -> Dict[str, Any]:
    """Получить информацию о кэше"""
    return {
        "cache_size": len(statistics_cache._cache),
        "ttl_seconds": statistics_cache._ttl
    }
