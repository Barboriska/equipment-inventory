import { useState, useEffect, useCallback } from 'react'
import { kitsAPI } from '../api/client'
import { useRefresh } from '../context/RefreshContext'
import ScrollToTop from './ScrollToTop'

function KitsStatistics({ isAuthenticated = false }) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { refreshCounter } = useRefresh()

  const fetchStatistics = useCallback(async () => {
    try {
      setLoading(true)
      const response = await kitsAPI.getStatistics()
      setStats(response)
      setError(null)
    } catch (err) {
      setError('Ошибка при загрузке статистики')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStatistics()
  }, [fetchStatistics, refreshCounter])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchStatistics()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [fetchStatistics])

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 shadow-lg shadow-blue-500/50"></div>
        <p className="text-slate-400 mt-4">Загрузка статистики...</p>
      </div>
    )
  }

  if (error) {
    return <div className="alert-danger">{error}</div>
  }

  if (!stats) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📊</div>
        <h3 className="empty-state-title">Нет данных</h3>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">📦 Статистика по комплектам</h1>
        <p className="page-subtitle">Аналитика и распределение комплектов</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">📦</div>
          <div>
            <p className="stat-label">Всего комплектов</p>
            <p className="stat-value text-blue-400">{stats.total_kits}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-green">✅</div>
          <div>
            <p className="stat-label">С устройствами</p>
            <p className="stat-value text-green-400">{stats.kits_with_devices}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-yellow">📝</div>
          <div>
            <p className="stat-label">Пустых</p>
            <p className="stat-value text-yellow-400">{stats.kits_without_devices}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-red">⚠️</div>
          <div>
            <p className="stat-label">Просрочено ТО</p>
            <p className={`stat-value ${stats.overdue_maintenance > 0 ? 'text-red-400' : 'text-green-400'}`}>{stats.overdue_maintenance}</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <div className="dashboard-card">
          <h2 className="card-title">📊 По типам устройств</h2>
          {stats.devices_by_type && Object.keys(stats.devices_by_type).length > 0 ? (
            <div className="space-y-2">
              {Object.entries(stats.devices_by_type).map(([type, count]) => {
                const maxCount = Math.max(...Object.values(stats.devices_by_type))
                const percentage = (count / maxCount) * 100
                return (
                  <div key={type}>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300 text-sm">{type}</span>
                      <span className="text-slate-400 text-sm font-semibold">{count}</span>
                    </div>
                    <div className="w-full bg-slate-700/50 rounded-full h-4">
                      <div className="bg-gradient-to-r from-blue-500 to-purple-600 h-4 rounded-full transition-all duration-300" style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : <p className="text-slate-500">Нет данных</p>}
        </div>

        <div className="dashboard-card">
          <h2 className="card-title">📋 По статусам</h2>
          {stats.devices_by_status && Object.keys(stats.devices_by_status).length > 0 ? (
            <div className="space-y-2">
              {Object.entries(stats.devices_by_status).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center pb-2 border-b border-slate-700/50">
                  <span className="text-slate-300">{status}</span>
                  <span className="badge-info">{count}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500">Нет данных</p>}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <div className="dashboard-card">
          <h2 className="card-title">🔧 По исправности</h2>
          {stats.devices_by_operational_status && Object.keys(stats.devices_by_operational_status).length > 0 ? (
            <div className="space-y-2">
              {Object.entries(stats.devices_by_operational_status).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center pb-2 border-b border-slate-700/50">
                  <span className="text-slate-300">{status}</span>
                  <span className={status === 'Исправно' ? 'badge-success' : 'badge-danger'}>{count}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500">Нет данных</p>}
        </div>

        <div className="dashboard-card">
          <h2 className="card-title">📈 Информация</h2>
          <div className="space-y-4 mt-4">
            <div className="bg-gradient-to-r from-blue-900/30 to-purple-900/30 border border-blue-700/30 rounded-xl p-4">
              <p className="text-slate-300"><strong>Среднее устройств:</strong> <span className="text-blue-400 font-bold">{stats.average_devices_per_kit}</span></p>
            </div>
            {stats.largest_kit && (
              <div className="bg-gradient-to-r from-green-900/30 to-emerald-900/30 border border-green-700/30 rounded-xl p-4">
                <p className="text-slate-300"><strong>Крупнейший:</strong> <span className="text-green-400 font-bold">{stats.largest_kit.name}</span> ({stats.largest_kit.device_count})</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="text-center">
        <button onClick={fetchStatistics} className="btn-primary px-8 py-3">🔄 Обновить статистику</button>
      </div>
      <ScrollToTop />
    </div>
  )
}

export default KitsStatistics
