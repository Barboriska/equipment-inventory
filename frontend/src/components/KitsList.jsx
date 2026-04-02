import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { kitsAPI } from '../api/client'
import ScrollToTop from './ScrollToTop'

function KitsList({ isAuthenticated = false }) {
  const [kits, setKits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(0)
  const [limit] = useState(20)
  const [isAdmin, setIsAdmin] = useState(false)
  const [showOverdueMaintenance, setShowOverdueMaintenance] = useState(false)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    // Проверяем авторизацию
    const userData = localStorage.getItem('user')
    if (userData) {
      try {
        const user = JSON.parse(userData)
        setIsAdmin(user.role === 'admin')
      } catch (e) {
        setIsAdmin(false)
      }
    }
    
    // Отменяем предыдущий запрос при изменении страницы
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    
    const controller = new AbortController()
    abortControllerRef.current = controller
    fetchKits(controller)
    
    // Cleanup при размонтировании или изменении зависимостей
    return () => {
      controller.abort()
    }
  }, [page, limit])

  const fetchKits = async (abortController) => {
    try {
      setLoading(true)
      const response = await kitsAPI.list(page * limit, limit, abortController?.signal)
      // API interceptor уже возвращает data
      setKits(Array.isArray(response) ? response : [])
      setError(null)
    } catch (err) {
      // Игнорируем ошибки отмененных запросов
      if (err.name !== 'AbortError') {
        setError('Ошибка при загрузке комплектов')
        setKits([])
        console.error(err)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (confirm('Вы уверены, что хотите удалить этот комплект?')) {
      try {
        await kitsAPI.delete(id)
        setKits(kits.filter(k => k.id !== id))
      } catch (err) {
        alert('Ошибка при удалении комплекта')
        console.error(err)
      }
    }
  }

  const handleOverdueMaintenance = async () => {
    setShowOverdueMaintenance(!showOverdueMaintenance)
    if (!showOverdueMaintenance) {
      // Загружаем комплекты с просроченным ТО
      try {
        setLoading(true)
        const [overdueResponse, allKits] = await Promise.all([
          kitsAPI.getOverdueMaintenance(),
          kitsAPI.list(0, 1000)
        ])
        const overdueKits = overdueResponse.kits || []
        const filteredKits = allKits.filter(kit =>
          overdueKits.some(ok => ok.id === kit.id)
        )
        setKits(filteredKits)
        setPage(0)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Ошибка при загрузке комплектов')
          console.error(err)
        }
      } finally {
        setLoading(false)
      }
    } else {
      // Возвращаемся к обычному списку
      fetchKits()
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 shadow-lg shadow-blue-500/50"></div>
        <p className="text-slate-400 mt-4">Загрузка комплектов...</p>
      </div>
    )
  }

  if (error) {
    return <div className="alert-danger">{error}</div>
  }

  return (
    <div className="px-2 md:px-0 animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">📦 Комплекты оборудования</h1>
        <p className="page-subtitle">Управление комплектами оборудования</p>
      </div>

      {isAdmin && (
        <div className="action-bar">
          <div className="flex gap-3 flex-wrap">
            <Link
              to="/kits/create"
              className="btn-success"
            >
              ➕ Создать комплект
            </Link>
            <button
              onClick={handleOverdueMaintenance}
              className={`${
                showOverdueMaintenance
                  ? 'btn-danger'
                  : 'btn-warning'
              }`}
              title="Показать комплекты с просроченным ТО"
            >
              ⚠️ Требует внимания
            </button>
          </div>
        </div>
      )}

      {showOverdueMaintenance && (
        <div className="mb-4 alert-danger">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold">
                ⚠️ Показаны комплекты с <strong>просроченным ТО</strong>
              </p>
              <p className="text-sm mt-1 opacity-80">
                Найдено: {kits.length} комплектов
              </p>
            </div>
            <button
              onClick={handleOverdueMaintenance}
              className="text-red-400 hover:text-red-300 font-semibold"
            >
              ✕ Сбросить
            </button>
          </div>
        </div>
      )}

      {kits.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📦</div>
          <h3 className="empty-state-title">Нет созданных комплектов</h3>
          <p className="empty-state-text">Начните с создания первого комплекта</p>
          <Link to="/kits/create" className="btn-primary">
            ➕ Создать первый комплект
          </Link>
        </div>
      ) : (
        <div className="cards-grid">
          {kits.map(kit => (
            <div key={kit.id} className="dashboard-card">
              <h3 className="card-title">📦 {kit.name}</h3>

              {kit.template_name && (
                <p className="text-sm text-blue-400 mb-2">📋 {kit.template_name}</p>
              )}

              {kit.description && (
                <p className="text-slate-400 text-sm mb-3">{kit.description}</p>
              )}

              <div className="bg-gradient-to-r from-blue-900/30 to-purple-900/30 border border-blue-700/30 rounded-xl p-4 mb-4">
                <p className="text-sm text-slate-300">
                  <strong>Устройств в комплекте:</strong> <span className="text-blue-400 text-xl font-bold">{kit.device_count || 0}</span>
                </p>
              </div>

              {kit.created_by && (
                <p className="text-xs text-slate-500 mb-2">Создано: {kit.created_by}</p>
              )}

              {kit.last_updated && (
                <p className="text-xs text-slate-500 mb-4">Обновлено: {new Date(kit.last_updated).toLocaleString('ru-RU')}</p>
              )}

              <div className="flex gap-2">
                <Link
                  to={`/kits/${kit.id}`}
                  className="flex-1 btn-outline text-center text-sm"
                >
                  👁️ Просмотр
                </Link>
                {isAdmin && (
                  <>
                    <Link
                      to={`/kits/${kit.id}/edit`}
                      className="flex-1 btn-warning text-center text-sm"
                    >
                      ✏️ Ред.
                    </Link>
                    <button
                      onClick={() => handleDelete(kit.id)}
                      className="flex-1 btn-danger text-center text-sm"
                    >
                      🗑️ Удалить
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-between items-center">
        <button
          onClick={() => setPage(Math.max(0, page - 1))}
          disabled={page === 0}
          className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ← Предыдущая
        </button>
        <span className="text-slate-400">Страница {page + 1}</span>
        <button
          onClick={() => setPage(page + 1)}
          disabled={kits.length < limit}
          className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Следующая →
        </button>
      </div>
    </div>
  )
}

export default KitsList
