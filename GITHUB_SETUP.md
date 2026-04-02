# ===================================
# Команды для загрузки на GitHub
# ===================================

# 1. Инициализация Git
git init

# 2. Добавление всех файлов
git add .

# 3. Первый коммит
git commit -m "Initial commit: Equipment Inventory System v2.4.0

- FastAPI backend with SQLite
- React 18 frontend with Vite
- Docker support
- JWT authentication
- Full CRUD operations
- Statistics and reporting
- Kits management
- QR codes and tags generation
- Optimized for performance"

# 4. Переименование ветки в main
git branch -M main

# 5. Привязка репозитория (ЗАМЕНИТЕ YOUR_USERNAME НА ВАШ ЛОГИН!)
git remote add origin https://github.com/YOUR_USERNAME/equipment-inventory.git

# 6. Проверка подключения
git remote -v

# 7. Отправка на GitHub
git push -u origin main

# ===================================
# Если уже есть репозиторий
# ===================================

# Обновление существующего
git add .
git commit -m "Update: Version 2.4.0 - Performance optimizations"
git push origin main

# ===================================
# Полезные команды
# ===================================

# Проверка статуса
git status

# История коммитов
git log --oneline

# Отмена изменений (до git add)
git checkout -- <file>

# Отмена изменений (после git add)
git reset HEAD <file>

# Просмотр изменений
git diff
