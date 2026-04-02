import { useState, useEffect, useCallback } from 'react'
import { statisticsAPI, exportAPI, devicesAPI } from '../api/client'
import { checkWarrantyStatus } from '../utils/warrantyHelper'
import { useRefresh } from '../context/RefreshContext'
import ScrollToTop from './ScrollToTop'

function Statistics({ isAuthenticated = false }) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [warrantyStats, setWarrantyStats] = useState({
    expired: 0,
    expiringSoon: 0,
    expiringMedium: 0,
    active: 0,
    noData: 0
  })
  const { refreshCounter } = useRefresh()

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true)
      const response = await statisticsAPI.get()
      setStats(response)

      // Для точной статистики по гарантии используем getAll() который уже оптимизирован
      const allDevices = await devicesAPI.getAll()
      const devices = Array.isArray(allDevices) ? allDevices : []

      const warrantyCounts = {
        expired: 0,
        expiringSoon: 0,
        expiringMedium: 0,
        active: 0,
        noData: 0
      }

      devices.forEach(device => {
        if (!device.warranty_until) {
          warrantyCounts.noData++
        } else {
          const status = checkWarrantyStatus(device.warranty_until)
          if (status.isExpired) warrantyCounts.expired++
          else if (status.isExpiringSoon) warrantyCounts.expiringSoon++
          else if (status.status === 'expiring-medium') warrantyCounts.expiringMedium++
          else warrantyCounts.active++
        }
      })

      setWarrantyStats(warrantyCounts)
      setError(null)
    } catch (err) {
      setError('Ошибка при загрузке статистики')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats, refreshCounter])

  // Обновление при возврате на вкладку
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchStats()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [fetchStats])

  const handleExportCSV = async () => {
    try {
      const response = await exportAPI.csv()
      const element = document.createElement('a')
      element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(response.data))
      element.setAttribute('download', response.filename)
      element.style.display = 'none'
      document.body.appendChild(element)
      element.click()
      document.body.removeChild(element)
    } catch (err) {
      alert('Ошибка при экспорте')
    }
  }

  const handleExportJSON = async () => {
    try {
      const response = await exportAPI.json()
      const element = document.createElement('a')
      const file = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' })
      element.setAttribute('href', URL.createObjectURL(file))
      element.setAttribute('download', response.filename)
      element.style.display = 'none'
      document.body.appendChild(element)
      element.click()
      document.body.removeChild(element)
    } catch (err) {
      alert('Ошибка при экспорте')
    }
  }

  const handleExportExcel = async () => {
    try {
      const response = await exportAPI.excel()
      // Декодируем base64 данные
      const binaryStr = response.data
      const bytes = new Uint8Array(binaryStr.length)
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i)
      }
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const element = document.createElement('a')
      element.setAttribute('href', URL.createObjectURL(blob))
      element.setAttribute('download', response.filename)
      element.style.display = 'none'
      document.body.appendChild(element)
      element.click()
      document.body.removeChild(element)
    } catch (err) {
      alert('Ошибка при экспорте Excel')
      console.error(err)
    }
  }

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

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">📊 Статистика</h1>
        <p className="page-subtitle">Общая статистика по оборудованию</p>
      </div>

      <div className="action-bar">
        <button
          onClick={fetchStats}
          disabled={loading}
          className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          🔄 Обновить
        </button>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="btn-success"
          >
            📄 CSV
          </button>
          <button
            onClick={handleExportJSON}
            className="btn-success"
          >
            📄 JSON
          </button>
          <button
            onClick={handleExportExcel}
            className="btn-cyan"
          >
            📊 Excel
          </button>
        </div>
      </div>

      {/* Общая статистика */}
      <div className="dashboard-card mb-6">
        <div className="text-center">
          <div className="text-5xl font-bold text-blue-400 drop-shadow-lg">{stats?.total || 0}</div>
          <div className="text-slate-400 text-lg mt-2">Всего устройств в инвентаре</div>
        </div>
      </div>

      {/* Статистика по сроку службы */}
      <div className="dashboard-card mb-6">
        <h2 className="card-title">
          📋 Срок службы
        </h2>
        <div className="stats-grid grid-cols-5">
          <div className="stat-card bg-red-900/30 border-l-4 border-red-500">
            <div className="text-3xl font-bold text-red-400">{warrantyStats.expired}</div>
            <div className="text-sm text-slate-400 mt-1">Истек</div>
            <div className="text-xs text-red-400 mt-1">⚠️ Требует внимания</div>
          </div>
          <div className="stat-card bg-yellow-900/30 border-l-4 border-yellow-500">
            <div className="text-3xl font-bold text-yellow-400">{warrantyStats.expiringSoon}</div>
            <div className="text-sm text-slate-400 mt-1">Истекает (30 дн.)</div>
            <div className="text-xs text-yellow-400 mt-1">⚡ Скоро</div>
          </div>
          <div className="stat-card bg-orange-900/30 border-l-4 border-orange-500">
            <div className="text-3xl font-bold text-orange-400">{warrantyStats.expiringMedium}</div>
            <div className="text-sm text-slate-400 mt-1">Истекает (90 дн.)</div>
            <div className="text-xs text-orange-400 mt-1">📅 Внимание</div>
          </div>
          <div className="stat-card bg-green-900/30 border-l-4 border-green-500">
            <div className="text-3xl font-bold text-green-400">{warrantyStats.active}</div>
            <div className="text-sm text-slate-400 mt-1">Действует</div>
            <div className="text-xs text-green-400 mt-1">✅ OK</div>
          </div>
          <div className="stat-card bg-slate-700/30 border-l-4 border-slate-500">
            <div className="text-3xl font-bold text-slate-400">{warrantyStats.noData}</div>
            <div className="text-sm text-slate-400 mt-1">Нет данных</div>
            <div className="text-xs text-slate-500 mt-1">📝 Указать</div>
          </div>
        </div>
        <div className="mt-4 p-3 bg-blue-900/30 border border-blue-700/30 rounded-xl">
          <p className="text-sm text-slate-300">
            <strong>Всего учтено:</strong> {warrantyStats.expired + warrantyStats.expiringSoon + warrantyStats.expiringMedium + warrantyStats.active + warrantyStats.noData} устройств |
            <strong> Требуют внимания:</strong> <span className="text-red-400 font-semibold">{warrantyStats.expired + warrantyStats.expiringSoon}</span> устройств
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* По статусам */}
        <div className="dashboard-card">
          <h2 className="card-title">По статусам</h2>
          {stats && stats.by_status && Object.keys(stats.by_status).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(stats.by_status).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center pb-3 border-b border-slate-700/50">
                  <span className="text-slate-300">{status}</span>
                  <span className="badge-info">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">Нет данных</p>
          )}
        </div>

        {/* По исправности */}
        <div className="dashboard-card">
          <h2 className="card-title">По исправности</h2>
          {stats && stats.by_operational_status && Object.keys(stats.by_operational_status).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(stats.by_operational_status).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center pb-3 border-b border-slate-700/50">
                  <span className="text-slate-300">{status}</span>
                  <span className={status === 'Исправно' ? 'badge-success' : status === 'Неисправно' ? 'badge-danger' : 'badge-slate'}>
                    {count}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500">Нет данных</p>
          )}
        </div>

        {/* По типам */}
        <div className="dashboard-card md:col-span-2">
          <h2 className="card-title">По типам устройств</h2>
          {stats && stats.by_type && Object.keys(stats.by_type).length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(stats.by_type).map(([type, count]) => (
                <div key={type} className="bg-gradient-to-br from-blue-900/30 to-purple-900/30 border border-blue-700/30 rounded-xl p-4 text-center">
                  <div className="font-semibold text-slate-300 mb-2">{type}</div>
                  <div className="text-3xl font-bold text-blue-400">{count}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">Нет данных</p>
          )}
        </div>
      </div>

      {/* Графическое представление */}
      <div className="dashboard-card mt-6">
        <h2 className="card-title">Визуализация по типам</h2>
        {stats && stats.by_type && Object.keys(stats.by_type).length > 0 ? (
          <div className="space-y-3">
            {Object.entries(stats.by_type).map(([type, count]) => {
              const maxCount = Math.max(...Object.values(stats.by_type))
              const percentage = (count / maxCount) * 100
              return (
                <div key={type}>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-300 text-sm">{type}</span>
                    <span className="text-slate-400 text-sm">{count}</span>
                  </div>
                  <div className="w-full bg-slate-700/50 rounded-full h-6">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-purple-600 h-6 rounded-full transition-all duration-300 flex items-center justify-center text-white text-xs font-semibold"
                      style={{ width: `${percentage}%` }}
                    >
                      {percentage > 10 && `${Math.round(percentage)}%`}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-slate-500">Нет данных</p>
        )}
      </div>
      <ScrollToTop />
    </div>
  )
}

export default Statistics
