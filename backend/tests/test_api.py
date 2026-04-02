"""
Unit тесты для Equipment Inventory API
"""
import pytest
import os
import sys
from pathlib import Path
from datetime import datetime, timedelta

# Добавляем путь к приложению
sys.path.insert(0, str(Path(__file__).parent.parent / "app"))

from database import EquipmentDatabase
from auth import get_password_hash, verify_password, create_access_token, decode_token
from config import SECRET_KEY, ADMIN_PASSWORD
from services.statistics_service import get_devices_statistics, invalidate_statistics_cache


class TestDatabase:
    """Тесты для базы данных"""

    @pytest.fixture
    def db(self):
        """Создание тестовой базы данных"""
        test_db = EquipmentDatabase(":memory:")
        yield test_db
        test_db.close()

    def test_create_tables(self, db):
        """Проверка создания таблиц"""
        # Проверяем что таблица users существует
        db.cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")
        result = db.cursor.fetchone()
        assert result is not None

        # Проверяем что таблица devices существует
        db.cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='devices'")
        result = db.cursor.fetchone()
        assert result is not None

    def test_create_user(self, db):
        """Проверка создания пользователя"""
        hashed_pw = get_password_hash("test123")
        success = db.create_user("testuser", hashed_pw, "test@example.com")
        assert success is True

        # Проверяем что пользователь создан
        user = db.get_user_by_username("testuser")
        assert user is not None
        assert user['username'] == "testuser"
        assert user['email'] == "test@example.com"

    def test_get_user_by_username(self, db):
        """Проверка получения пользователя"""
        hashed_pw = get_password_hash("test123")
        db.create_user("findme", hashed_pw, "find@example.com")

        user = db.get_user_by_username("findme")
        assert user is not None
        assert user['username'] == "findme"

        # Пользователь не найден
        user_not_found = db.get_user_by_username("nonexistent")
        assert user_not_found is None

    def test_device_types(self, db):
        """Проверка типов устройств"""
        types = db.get_device_types()
        assert len(types) > 0

        # Проверяем стандартные типы
        type_names = [t['type_name'] for t in types]
        assert 'Компьютер' in type_names
        assert 'Сервер' in type_names


class TestAuth:
    """Тесты для аутентификации"""

    def test_password_hashing(self):
        """Проверка хеширования паролей"""
        password = "secure_password123"
        hashed = get_password_hash(password)

        # Хеш не должен совпадать с паролем
        assert hashed != password

        # Проверка пароля
        assert verify_password(password, hashed) is True
        assert verify_password("wrong_password", hashed) is False

    def test_access_token(self):
        """Проверка создания и декодирования токена"""
        data = {"sub": "testuser", "role": "admin"}
        token = create_access_token(data)

        assert token is not None
        assert len(token) > 0

        # Декодирование
        decoded = decode_token(token)
        assert decoded is not None
        assert decoded['username'] == "testuser"
        assert decoded['role'] == "admin"

    def test_expired_token(self):
        """Проверка истекшего токена"""
        from datetime import timedelta
        data = {"sub": "testuser", "role": "user"}
        token = create_access_token(data, expires_delta=timedelta(seconds=-1))

        # Токен должен быть невалидным
        decoded = decode_token(token)
        assert decoded is None


class TestConfig:
    """Тесты конфигурации"""

    def test_secret_key_not_default(self):
        """Проверка что SECRET_KEY не равен значению по умолчанию"""
        assert SECRET_KEY != "your-secret-key-change-in-production"

    def test_secret_key_length(self):
        """Проверка длины SECRET_KEY"""
        assert len(SECRET_KEY) >= 32


class TestDeviceOperations:
    """Тесты операций с устройствами"""

    @pytest.fixture
    def db(self):
        """Создание тестовой базы данных"""
        test_db = EquipmentDatabase(":memory:")
        # Добавляем тестовые данные
        yield test_db
        test_db.close()

    def test_add_device(self, db):
        """Проверка добавления устройства"""
        device_data = {
            'serial_number': 'TEST001',
            'inventory_number': 'INV001',
            'device_type_id': 1,
            'model': 'Test Model',
            'manufacturer': 'Test Manufacturer',
            'status': 'На складе',
            'operational_status': 'Исправно'
        }

        device_id = db.add_device(device_data)
        assert device_id is not None

        # Проверяем что устройство создано
        device = db.get_device_by_id(device_id)
        assert device is not None
        assert device['serial_number'] == 'TEST001'

    def test_update_device(self, db):
        """Проверка обновления устройства"""
        device_data = {
            'serial_number': 'TEST002',
            'device_type_id': 1,
            'model': 'Original Model',
            'status': 'На складе'
        }

        device_id = db.add_device(device_data)

        # Обновляем
        update_data = {'model': 'Updated Model', 'status': 'Выдано'}
        success = db.update_device(device_id, update_data)
        assert success is True

        # Проверяем обновления
        device = db.get_device_by_id(device_id)
        assert device['model'] == 'Updated Model'
        assert device['status'] == 'Выдано'

    def test_delete_device(self, db):
        """Проверка удаления устройства"""
        device_data = {
            'serial_number': 'TEST003',
            'device_type_id': 1,
            'model': 'To Delete',
        }

        device_id = db.add_device(device_data)
        assert device_id is not None

        # Удаляем
        success = db.delete_device(device_id)
        assert success is True

        # Проверяем что удалено
        device = db.get_device_by_id(device_id)
        assert device is None

    def test_search_devices(self, db):
        """Проверка поиска устройств"""
        # Добавляем тестовые устройства
        db.add_device({
            'serial_number': 'SEARCH001',
            'device_type_id': 1,
            'model': 'Searchable Model',
            'status': 'На складе'
        })

        db.add_device({
            'serial_number': 'SEARCH002',
            'device_type_id': 1,
            'model': 'Another Model',
            'status': 'Выдано'
        })

        # Поиск по серийному номеру
        results = db.search_devices(serial_number='SEARCH001')
        assert len(results) == 1
        assert results[0]['serial_number'] == 'SEARCH001'

        # Поиск по статусу
        results = db.search_devices(status='На складе')
        assert len(results) >= 1


class TestDevicesStatistics:
    """Тесты статистики устройств"""

    @pytest.fixture
    def db(self):
        """Создание тестовой базы данных с устройствами"""
        test_db = EquipmentDatabase(":memory:")
        
        # Добавляем тестовые устройства разных типов
        test_db.add_device({
            'serial_number': 'STAT001',
            'device_type_id': 1,  # Компьютер
            'model': 'Test PC',
            'status': 'На складе',
            'operational_status': 'Исправно'
        })
        
        test_db.add_device({
            'serial_number': 'STAT002',
            'device_type_id': 1,  # Компьютер
            'model': 'Test PC 2',
            'status': 'Выдано',
            'operational_status': 'Исправно'
        })
        
        test_db.add_device({
            'serial_number': 'STAT003',
            'device_type_id': 4,  # Принтер
            'model': 'Test Printer',
            'status': 'На складе',
            'operational_status': 'Неисправно'
        })
        
        # Устройство с истекающей гарантией (через 10 дней)
        soon_date = (datetime.now() + timedelta(days=10)).strftime('%Y-%m-%d')
        test_db.add_device({
            'serial_number': 'STAT004',
            'device_type_id': 2,  # Сервер
            'model': 'Test Server',
            'status': 'На складе',
            'operational_status': 'Исправно',
            'warranty_until': soon_date
        })
        
        yield test_db
        test_db.close()

    def test_total_devices_count(self, db):
        """Проверка общего количества устройств"""
        stats = get_devices_statistics(db)
        assert stats['total'] == 4

    def test_devices_by_type(self, db):
        """Проверка статистики по типам устройств"""
        stats = get_devices_statistics(db)
        by_type = stats['by_type']
        
        assert 'Компьютер' in by_type
        assert by_type['Компьютер'] == 2
        
        assert 'Принтер' in by_type
        assert by_type['Принтер'] == 1
        
        assert 'Сервер' in by_type
        assert by_type['Сервер'] == 1

    def test_devices_by_status(self, db):
        """Проверка статистики по статусам"""
        stats = get_devices_statistics(db)
        by_status = stats['by_status']
        
        assert 'На складе' in by_status
        assert by_status['На складе'] == 3
        
        assert 'Выдано' in by_status
        assert by_status['Выдано'] == 1

    def test_devices_by_operational_status(self, db):
        """Проверка статистики по операционным статусам"""
        stats = get_devices_statistics(db)
        by_op = stats['by_operational_status']
        
        assert 'Исправно' in by_op
        assert by_op['Исправно'] == 3
        
        assert 'Неисправно' in by_op
        assert by_op['Неисправно'] == 1

    def test_warranty_expires_soon(self, db):
        """Проверка устройств с истекающей гарантией"""
        stats = get_devices_statistics(db)
        
        # Должно быть 1 устройство с гарантией в ближайшие 30 дней
        assert stats['warranty_expires_soon'] == 1

    def test_statistics_caching(self, db):
        """Проверка кэширования статистики"""
        # Первый запрос - вычисление
        stats1 = get_devices_statistics(db)
        
        # Второй запрос - из кэша (должен быть быстрее)
        stats2 = get_devices_statistics(db)
        
        # Данные должны совпадать
        assert stats1['total'] == stats2['total']
        assert stats1['by_type'] == stats2['by_type']

    def test_empty_database_statistics(self, db):
        """Проверка статистики для пустой базы"""
        # Создаем новую пустую БД
        empty_db = EquipmentDatabase(":memory:")
        
        stats = get_devices_statistics(empty_db)
        
        assert stats['total'] == 0
        assert stats['by_type'] == {}
        assert stats['by_status'] == {}
        assert stats['warranty_expires_soon'] == 0
        
        empty_db.close()


class TestKitsStatistics:
    """Тесты статистики комплектов"""

    @pytest.fixture
    def db(self):
        """Создание тестовой базы данных с комплектами"""
        test_db = EquipmentDatabase(":memory:")
        
        # Добавляем устройства
        device1_id = test_db.add_device({
            'serial_number': 'KIT_DEV001',
            'device_type_id': 1,
            'model': 'PC for Kit',
            'status': 'На складе'
        })
        
        device2_id = test_db.add_device({
            'serial_number': 'KIT_DEV002',
            'device_type_id': 4,
            'model': 'Printer for Kit',
            'status': 'На складе'
        })
        
        # Создаем комплекты
        test_db.cursor.execute('''
            INSERT INTO kits (name, description) VALUES (?, ?)
        ''', ('Тестовый комплект 1', 'Описание'))
        kit1_id = test_db.cursor.lastrowid
        
        test_db.cursor.execute('''
            INSERT INTO kits (name, description) VALUES (?, ?)
        ''', ('Тестовый комплект 2', 'Пустой комплект'))
        kit2_id = test_db.cursor.lastrowid
        
        # Добавляем устройства в первый комплект
        test_db.add_device_to_kit(kit1_id, device1_id, 1)
        test_db.add_device_to_kit(kit1_id, device2_id, 1)
        
        yield test_db
        test_db.close()

    def test_total_kits_count(self, db):
        """Проверка общего количества комплектов"""
        stats = db.get_kits_statistics()
        assert stats['total_kits'] == 2

    def test_kits_with_devices(self, db):
        """Проверка комплектов с устройствами"""
        stats = db.get_kits_statistics()

        # 1 комплект с устройствами
        assert stats['kits_with_devices'] == 1

        # 1 комплект без устройств
        assert stats['kits_without_devices'] == 1

    def test_total_devices_in_kits(self, db):
        """Проверка количества устройств в комплектах"""
        stats = db.get_kits_statistics()

        # В комплекте 2 устройства
        assert stats['total_devices_in_kits'] == 2

    def test_devices_by_type_in_kits(self, db):
        """Проверка типов устройств в комплектах"""
        stats = db.get_kits_statistics()
        by_type = stats['devices_by_type']
        
        # Проверяем что типы устройств присутствуют (зависит от device_type_id устройств)
        assert len(by_type) > 0
        # Компьютер (device_type_id=1) должен быть
        assert 'Компьютер' in by_type
        assert by_type['Компьютер'] == 1
        # Принтер (device_type_id=4) должен быть
        assert 'Принтер' in by_type
        assert by_type['Принтер'] == 1

    def test_devices_by_status_in_kits(self, db):
        """Проверка статусов устройств в комплектах"""
        stats = db.get_kits_statistics()
        by_status = stats['devices_by_status']
        
        # Проверяем что статусы присутствуют
        assert len(by_status) > 0
        # Статус "На складе" должен быть (оба устройства)
        assert 'На складе' in by_status
        assert by_status['На складе'] == 2

    def test_average_devices_per_kit(self, db):
        """Проверка среднего количества устройств"""
        stats = db.get_kits_statistics()
        
        # В среднем 2 устройства на комплект с устройствами (2 устройства / 1 комплект с устройствами)
        assert stats['average_devices_per_kit'] == 2.0

    def test_largest_kit(self, db):
        """Проверка комплекта с наибольшим количеством устройств"""
        stats = db.get_kits_statistics()
        
        assert stats['largest_kit'] is not None
        assert stats['largest_kit']['name'] == 'Тестовый комплект 1'
        assert stats['largest_kit']['device_count'] == 2


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
