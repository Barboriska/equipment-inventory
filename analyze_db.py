import sqlite3

conn = sqlite3.connect('equipment_inventory.db')
cursor = conn.cursor()

print("=== ТАБЛИЦЫ В БАЗЕ ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = cursor.fetchall()
for table in tables:
    print(f"  - {table[0]}")

print("\n=== КОЛИЧЕСТВО ЗАПИСЕЙ В ТАБЛИЦАХ ===")
for table in tables:
    table_name = table[0]
    cursor.execute(f'SELECT COUNT(*) FROM {table_name}')
    count = cursor.fetchone()[0]
    print(f"  {table_name}: {count} записей")

print("\n=== КОМПЛЕКТЫ (kits) ===")
cursor.execute('SELECT id, name, description FROM kits')
for row in cursor.fetchall():
    print(f"  ID={row[0]}, name='{row[1]}', desc='{row[2]}'")

print("\n=== УСТРОЙСТВА В КОМПЛЕКТАХ (kit_devices) ===")
cursor.execute('SELECT kd.id, kd.kit_id, kd.device_id, kd.quantity, d.inventory_number FROM kit_devices kd LEFT JOIN devices d ON kd.device_id = d.id')
for row in cursor.fetchall():
    print(f"  ID={row[0]}, kit_id={row[1]}, device_id={row[2]}, qty={row[3]}, inv_number='{row[4]}'")

print("\n=== УСТРОЙСТВА (devices) - последние 20 ===")
cursor.execute('SELECT id, inventory_number, status, operational_status FROM devices ORDER BY id DESC LIMIT 20')
for row in cursor.fetchall():
    print(f"  ID={row[0]}, inv='{row[1]}', status='{row[2]}', operational='{row[3]}'")

print("\n=== ВСЕГО УСТРОЙСТВ ПО СТАТУСАМ ===")
cursor.execute("SELECT status, COUNT(*) FROM devices GROUP BY status")
for row in cursor.fetchall():
    print(f"  {row[0]}: {row[1]}")

print("\n=== ВСЕГО УСТРОЙСТВ ПО ИСПРАВНОСТИ ===")
cursor.execute("SELECT operational_status, COUNT(*) FROM devices GROUP BY operational_status")
for row in cursor.fetchall():
    print(f"  {row[0]}: {row[1]}")

conn.close()
