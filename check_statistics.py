"""
Скрипт проверки статистики устройств и комплектов
"""
import sys
sys.path.insert(0, 'backend/app')

from database import EquipmentDatabase
from services.statistics_service import get_devices_statistics

# Подключаемся к базе
db = EquipmentDatabase("equipment_inventory.db")

print("=" * 60)
print("СТАТИСТИКА УСТРОЙСТВ")
print("=" * 60)

stats = get_devices_statistics(db)

print(f"Общее количество устройств: {stats['total']}")
print(f"\nПо типам устройств:")
for type_name, count in sorted(stats['by_type'].items()):
    print(f"  {type_name}: {count}")

print(f"\nПо статусам:")
for status, count in sorted(stats['by_status'].items()):
    print(f"  {status}: {count}")

print(f"\nПо операционным статусам:")
for op_status, count in sorted(stats['by_operational_status'].items()):
    print(f"  {op_status}: {count}")

print(f"\nИстекает гарантия (30 дней): {stats['warranty_expires_soon']}")

print("\n" + "=" * 60)
print("СТАТИСТИКА КОМПЛЕКТОВ")
print("=" * 60)

kits_stats = db.get_kits_statistics()

print(f"Общее количество комплектов: {kits_stats['total_kits']}")
print(f"Комплектов с устройствами: {kits_stats['kits_with_devices']}")
print(f"Комплектов без устройств: {kits_stats['kits_without_devices']}")
print(f"Всего устройств в комплектах: {kits_stats['total_devices_in_kits']}")
print(f"Среднее устройств на комплект: {kits_stats['average_devices_per_kit']}")

print(f"\nУстройства в комплектах по типам:")
for type_name, count in sorted(kits_stats['devices_by_type'].items()):
    print(f"  {type_name}: {count}")

print(f"\nУстройства в комплектах по статусам:")
for status, count in sorted(kits_stats['devices_by_status'].items()):
    print(f"  {status}: {count}")

if kits_stats['largest_kit']:
    print(f"\nКомплект с наибольшим количеством устройств: {kits_stats['largest_kit']['name']}")
    print(f"Количество устройств в нем: {kits_stats['largest_kit']['device_count']}")
else:
    print("\nНет комплектов с устройствами")

print(f"\nПросроченное ТО: {kits_stats['overdue_maintenance']}")

print("\n" + "=" * 60)
print("ПРОВЕРКА ЗАВЕРШЕНА")
print("=" * 60)

db.close()
