import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { devicesAPI, kitsAPI } from '../api/client'
import { checkWarrantyStatus } from '../utils/warrantyHelper'
import { checkMaintenanceStatus } from '../utils/maintenanceHelper'
import NotificationModal from './NotificationModal'
import HelpModal from './HelpModal'

function Navbar({ user, onLogout, isAuthenticated, sidebarOpen: externalSidebarOpen, setSidebarOpen: externalSetSidebarOpen }) {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showAbout, setShowAbout] = useState(false)
  const [warrantyAttentionCount, setWarrantyAttentionCount] = useState(0)
  const [maintenanceOverdueCount, setMaintenanceOverdueCount] = useState(0)
  const [showStars, setShowStars] = useState(true)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const navigate = useNavigate()
  const abortControllerRef = useRef(null)

  // Используем внешнее состояние если передано, иначе локальное
  const effectiveSidebarOpen = externalSidebarOpen !== undefined ? externalSidebarOpen : sidebarOpen
  const effectiveSetSidebarOpen = externalSetSidebarOpen || setSidebarOpen

  // Применяем класс для отключения звёзд
  useEffect(() => {
    if (showStars) {
      document.body.classList.remove('no-stars')
    } else {
      document.body.classList.add('no-stars')
    }
  }, [showStars])

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        // Используем оптимизированный API для подсчёта устройств с истекающей гарантией
        const countResponse = await devicesAPI.getExpiringWarrantyCount(30)
        const count = countResponse.count || 0
        setWarrantyAttentionCount(count)
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Ошибка при подсчёте срока службы:', err)
        }
      }
    }

    const fetchMaintenanceCount = async () => {
      try {
        const response = await kitsAPI.getOverdueMaintenance()
        setMaintenanceOverdueCount(response.count || 0)
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Ошибка при подсчёте ТО:', err)
        }
      }
    }

    // Отменяем предыдущий запрос при повторном запуске эффекта
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const controller = new AbortController()
    abortControllerRef.current = controller

    // Обновляем счетчики только для администраторов
    if (isAuthenticated && user?.role === 'admin') {
      fetchCounts()
      fetchMaintenanceCount()
      // Обновляем реже - раз в 10 минут (было 5 минут)
      const interval = setInterval(() => {
        fetchCounts()
        fetchMaintenanceCount()
      }, 10 * 60 * 1000)
      return () => {
        clearInterval(interval)
        controller.abort()
      }
    }
  }, [isAuthenticated, user?.role])

  const handleLogout = () => {
    onLogout()
    navigate('/login')
  }

  const isActive = (path) => {
    return location.pathname === path
  }

  const isAdmin = user?.role === 'admin'

  const navItems = [
    { path: '/devices', label: 'Устройства', icon: '📱', badge: isAdmin ? warrantyAttentionCount : 0 },
    { path: '/kits', label: 'Комплекты', icon: '📦', badge: isAdmin ? maintenanceOverdueCount : 0 },
    { path: '/search', label: 'Поиск', icon: '🔍' },
    ...(isAdmin ? [
      { path: '/statistics', label: 'Статистика', icon: '📊' },
      { path: '/kits/statistics', label: 'Статистика комплектов', icon: '📈' },
    ] : []),
  ]

  return (
    <>
      {/* Sidebar */}
      <aside className={`sidebar ${effectiveSidebarOpen ? '' : 'w-20'}`}>
        <div className="sidebar-header">
          <Link to="/" className="flex items-center gap-3">
            <span className="text-2xl">📦</span>
            {effectiveSidebarOpen && (
              <span className="text-lg font-bold sidebar-logo-text">Inventory</span>
            )}
          </Link>
        </div>
        
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`sidebar-link ${isActive(item.path) ? 'active' : ''}`}
            >
              <span className="text-xl">{item.icon}</span>
              {effectiveSidebarOpen && (
                <>
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </>
              )}
            </Link>
          ))}
        </nav>

        {/* User section at bottom - fixed position */}
        <div className="fixed bottom-0 left-0 right-0 p-4 border-t border-slate-700 bg-slate-800 dark:bg-slate-900" style={{width: effectiveSidebarOpen ? '14rem' : '5rem'}}>
          {isAuthenticated && user && (
            <div className="flex items-center gap-3">
              <div className="avatar">
                {user.username.charAt(0).toUpperCase()}
              </div>
              {effectiveSidebarOpen && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold sidebar-user-name truncate">{user.username}</p>
                  <p className="text-xs sidebar-user-role">
                    {user.role === 'admin' ? '🛡️ Администратор' : '👤 Пользователь'}
                  </p>
                </div>
              )}
            </div>
          )}

          {!isAuthenticated && effectiveSidebarOpen && (
            <p className="text-sm sidebar-view-mode text-center">👁️ Просмотр</p>
          )}
        </div>
      </aside>

      {/* Header */}
      <header className="header">
        <div className="header-content">
          <div className="flex items-center gap-4">
            <button
              onClick={() => effectiveSetSidebarOpen(!effectiveSidebarOpen)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
            >
              {effectiveSidebarOpen ? '◀' : '▶'}
            </button>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications */}
            {isAdmin && (
              <button
                onClick={() => setShowNotifications(true)}
                className="relative p-2 rounded-lg hover:bg-slate-700 text-slate-300 transition-colors"
              >
                <span className="text-xl">🔔</span>
                {(warrantyAttentionCount + maintenanceOverdueCount) > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {warrantyAttentionCount + maintenanceOverdueCount}
                  </span>
                )}
              </button>
            )}

            {/* Toggle Stars button */}
            <button
              onClick={() => setShowStars(!showStars)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              title={showStars ? 'Отключить звёзды' : 'Включить звёзды'}
            >
              {showStars ? '✨' : '🌑'}
            </button>

            {/* Help button */}
            <button
              onClick={() => setShowHelp(true)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              title="Помощь / Инструкция"
            >
              ❓
            </button>

            {/* About button */}
            <button
              onClick={() => setShowAbout(true)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              title="О проекте"
            >
              ℹ️
            </button>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="btn-danger"
            >
              <span>🚪</span>
              <span>Выход</span>
            </button>
          </div>
        </div>
      </header>

      {/* About Modal */}
      {showAbout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowAbout(false)}
          />
          <div className="dashboard-card z-10 max-w-lg w-full p-8 animate-scale-in relative overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-2xl font-bold text-white">
                ℹ️ О проекте
              </h3>
              <button
                onClick={() => setShowAbout(false)}
                className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-slate-400"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-slate-300">
              <div className="p-4 bg-blue-900/20 rounded-xl border border-blue-700/30">
                <p className="font-semibold text-white mb-2">👨‍💻 Разработчики:</p>
                <p className="text-sm">Щербаков Е.Е., Кузьмин Н.С., Перцуков М.И.</p>
              </div>

              <div className="p-4 bg-green-900/20 rounded-xl border border-green-700/30">
                <p className="font-semibold text-white mb-2">📍 Место:</p>
                <p className="text-sm">2 отдел сл. "Р" г. Ставрополь</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-yellow-900/20 rounded-xl border border-yellow-700/30 text-center">
                  <p className="text-xs text-slate-400">Версия</p>
                  <p className="font-bold text-white">2.0.0</p>
                </div>
                <div className="p-3 bg-pink-900/20 rounded-xl border border-pink-700/30 text-center">
                  <p className="text-xs text-slate-400">Год</p>
                  <p className="font-bold text-white">{new Date().getFullYear()}</p>
                </div>
              </div>

              <div className="p-4 bg-indigo-900/20 rounded-xl border border-indigo-700/30">
                <p className="font-semibold text-white mb-2">📬 Контакты:</p>
                <p className="text-sm">Кабинет 729</p>
              </div>
            </div>

            <div className="mt-6 text-right">
              <button
                onClick={() => setShowAbout(false)}
                className="btn-primary px-6 py-3"
              >
                ✓ Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      {showNotifications && (
        <NotificationModal
          onClose={() => setShowNotifications(false)}
          isAdmin={user?.role === 'admin'}
        />
      )}

      {/* Help Modal */}
      {showHelp && (
        <HelpModal onClose={() => setShowHelp(false)} />
      )}
    </>
  )
}

export default Navbar
