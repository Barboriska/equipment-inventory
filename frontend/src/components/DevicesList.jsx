import React, { useState, useEffect, useMemo, useCallback, memo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { devicesAPI } from '../api/client'
import { exportDevicesToCSV, exportWarrantyAttentionToCSV } from '../utils/csvExport'
import { checkWarrantyStatus, getWarrantyTooltip } from '../utils/warrantyHelper'
import DataImportModal from './DataImportModal'
import ScrollToTop from './ScrollToTop'

const DEFAULT_PAGE_LIMIT = 20

// Мемоизированный компонент для индикатора гарантии
const WarrantyIndicator = memo(({ warranty_until }) => {
  const warrantyStatus = useMemo(() =>
    checkWarrantyStatus(warranty_until),
    [warranty_until]
  )

  if (!warranty_until) {
    return <span className="text-gray-400 text-xs">—</span>
  }

  // Убрали animate-pulse для производительности GPU
  return (
    <div className="flex items-center gap-2" title={getWarrantyTooltip(warranty_until)}>
      <span className={`inline-block w-3 h-3 rounded-full ${
        warrantyStatus.color === 'red' ? 'bg-red-500' :
        warrantyStatus.color === 'yellow' ? 'bg-yellow-500' :
        warrantyStatus.color === 'orange' ? 'bg-orange-500' :
        warrantyStatus.color === 'green' ? 'bg-green-500' :
        'bg-gray-400'
      }`}></span>
      <span className="text-xs">
        {new Date(warranty_until).toLocaleDateString('ru-RU')}
      </span>
    </div>
  )
})

// Skeleton loader для таблицы (упрощённый для производительности)
function TableSkeleton() {
  return (
    <div className="data-table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {['ID', 'Серийный номер', 'Тип', 'Модель', 'Цена', 'Драгметаллы', 'Дата приобретения', 'Срок службы', 'Статус', 'Исправность', 'Действия'].map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 10 }).map((_, i) => (
            <tr key={i}>
              {Array.from({ length: 11 }).map((_, j) => (
                <td key={j}>
                  <div className="h-4 bg-slate-700 rounded"></div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DevicesList({ isAuthenticated = false }) {
  const [page, setPage] = useState(0)
  const [limit] = useState(DEFAULT_PAGE_LIMIT)
  const [sortBy, setSortBy] = useState('warranty_until')
  const [sortOrder, setSortOrder] = useState('desc')
  const [isAdmin, setIsAdmin] = useState(false)
  const [token, setToken] = useState(null)
  const [showImportModal, setShowImportModal] = useState(false)
  const [showWarrantyAttention, setShowWarrantyAttention] = useState(false)

  const queryClient = useQueryClient()

  useEffect(() => {
    const userData = localStorage.getItem('user')
    const savedToken = localStorage.getItem('token')
    if (userData) {
      try {
        const user = JSON.parse(userData)
        setIsAdmin(user.role === 'admin')
        setToken(savedToken)
      } catch (e) {
        setIsAdmin(false)
      }
    }
  }, [])

  // React Query для загрузки устройств с серверной сортировкой
  const { data: devices = [], isLoading, error, isFetching, refetch } = useQuery({
    queryKey: ['devices', page, limit, sortBy, sortOrder, showWarrantyAttention],
    queryFn: async () => {
      if (showWarrantyAttention) {
        // Используем оптимизированный API для устройств с истекающей гарантией
        const response = await devicesAPI.getExpiringWarranty(30, page * limit, limit)
        return Array.isArray(response) ? response : []
      }
      const response = await devicesAPI.list(page * limit, limit, sortBy, sortOrder)
      return Array.isArray(response) ? response : []
    },
    staleTime: 1000 * 30, // 30 секунд
    gcTime: 1000 * 60 * 5, // 5 минут
  })

  // Обработчик сортировки с отправкой на сервер
  const handleSort = useCallback((field) => {
    setPage(0) // Сбрасываем на первую страницу при смене сортировки
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('desc')
    }
  }, [sortBy])

  const getSortIcon = useCallback((field) => {
    if (sortBy !== field) return ' ↕'
    return sortOrder === 'asc' ? ' ↑' : ' ↓'
  }, [sortBy, sortOrder])

  const handleDelete = useCallback(async (id) => {
    if (confirm('Вы уверены, что хотите удалить это устройство?')) {
      try {
        await devicesAPI.delete(id)
        queryClient.invalidateQueries({ queryKey: ['devices'] })
      } catch (err) {
        alert('Ошибка при удалении устройства')
      }
    }
  }, [queryClient])

  const handleDeleteAll = useCallback(async () => {
    if (!isAdmin || !token) {
      alert('Требуется авторизация с правами администратора')
      return
    }

    if (confirm('⚠️ ВЫ УВЕРЕНЫ? Это удалит ВСЕ устройства безвозвратно!')) {
      if (confirm('Это действие нельзя отменить. Продолжить?')) {
        try {
          await devicesAPI.deleteAll()
          queryClient.invalidateQueries({ queryKey: ['devices'] })
          setPage(0)
          alert('Все устройства успешно удалены')
        } catch (err) {
          const errorMessage = err.data?.detail || err.message || 'Неизвестная ошибка'
          alert('Ошибка при удалении всех устройств: ' + errorMessage)
        }
      }
    }
  }, [isAdmin, token, queryClient])

  const handleExport = useCallback(async () => {
    const result = await exportDevicesToCSV()
    if (!result.success) {
      alert(result.message)
    }
  }, [])

  const handleWarrantyAttention = useCallback(() => {
    setShowWarrantyAttention(prev => !prev)
    if (!showWarrantyAttention) {
      setPage(0)
    }
  }, [showWarrantyAttention])

  const handleExportWarrantyAttention = useCallback(() => {
    const result = exportWarrantyAttentionToCSV(devices)
    if (!result.success) {
      alert(result.message)
    }
  }, [devices])

  // Индикатор загрузки из React Query
  if (isLoading) {
    return <div className="text-center py-8"><div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div></div>
  }

  // Обработка ошибки из React Query
  if (error) {
    return <div className="text-red-600 bg-red-50 p-4 rounded">Ошибка при загрузке устройств</div>
  }

  return (
    <div className="px-2 md:px-0 animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">📱 Список устройств</h1>
        <p className="page-subtitle">Управление всем оборудованием в системе</p>
      </div>

      {isAdmin && (
        <div className="action-bar">
          <div className="flex gap-3 flex-wrap">
            <Link to="/devices/create" className="btn-success">
              <span>➕</span> Добавить устройство
            </Link>
            <button
              onClick={() => setShowImportModal(true)}
              className="btn-purple"
              title="Импорт из CSV"
            >
              📥 Импорт CSV
            </button>
            <button
              onClick={handleExport}
              className="btn-cyan"
              title="Экспорт в CSV"
            >
              📤 Экспорт CSV
            </button>
            <button
              onClick={handleWarrantyAttention}
              className={`${
                showWarrantyAttention
                  ? 'btn-danger'
                  : 'btn-warning'
              }`}
              title="Показать устройства с истёкшим или истекающим сроком службы"
            >
              ⚠️ Требует внимания
            </button>
          </div>
          <button
            onClick={handleDeleteAll}
            className="btn-danger"
            title="Удалить ВСЕ устройства"
          >
            🗑️ Удалить всё
          </button>
        </div>
      )}

      <DataImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        token={token}
        onImportSuccess={() => {
          setPage(0)
          refetch()
        }}
      />

      {showWarrantyAttention && (
        <div className="mb-4 alert-danger">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold">
                ⚠️ Показаны устройства с <strong>истёкшим</strong> или <strong>истекающим</strong> сроком службы (30 дней)
              </p>
              <p className="text-sm mt-1 opacity-80">
                Найдено: {devices.length} устройств
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleExportWarrantyAttention}
                className="btn-success text-sm"
                title="Экспортировать список в CSV"
              >
                📤 Экспорт CSV
              </button>
              <button
                onClick={handleWarrantyAttention}
                className="text-red-400 hover:text-red-300 font-semibold"
              >
                ✕ Сбросить
              </button>
            </div>
          </div>
        </div>
      )}

      {devices.length === 0 && !isLoading ? (
        <div className="empty-state">
          <div className="empty-state-icon">📦</div>
          <h3 className="empty-state-title">Нет устройств в инвентаре</h3>
          <p className="empty-state-text">Начните с добавления первого устройства</p>
          {isAdmin && (
            <Link to="/devices/create" className="btn-primary">
              ➕ Добавить первое устройство
            </Link>
          )}
        </div>
      ) : isLoading ? (
        <TableSkeleton />
      ) : (
        <div className="data-table-wrapper" style={{ position: 'relative', overflow: 'auto', maxHeight: '600px' }}>
          {/* Индикатор загрузки при пагинации/сортировке */}
          {isFetching && (
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-blue-500"></div>
              <span>Загрузка...</span>
            </div>
          )}

          <table className="data-table" style={{ position: 'relative' }}>
            <thead>
              <tr>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('id')}>
                  ID {getSortIcon('id')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('serial_number')}>
                  Серийный номер {getSortIcon('serial_number')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('device_type')}>
                  Тип {getSortIcon('device_type')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('model')}>
                  Модель {getSortIcon('model')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('price')}>
                  Цена (руб.) {getSortIcon('price')}
                </th>
                <th>Драгметаллы</th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('purchase_date')}>
                  Дата приобретения {getSortIcon('purchase_date')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('warranty_until')}>
                  Срок службы до {getSortIcon('warranty_until')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('status')}>
                  Статус {getSortIcon('status')}
                </th>
                <th className="cursor-pointer hover:text-blue-400" onClick={() => handleSort('operational_status')}>
                  Исправность {getSortIcon('operational_status')}
                </th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {devices.map(device => (
                <tr key={device.id}>
                  <td className="text-sm font-mono">{device.id}</td>
                  <td className="text-sm">{device.serial_number}</td>
                  <td className="text-sm">{device.device_type}</td>
                  <td className="text-sm">{device.model || '-'}</td>
                  <td className="text-sm">
                    {device.price ? device.price.toLocaleString('ru-RU') : '-'} {device.price ? '₽' : ''}
                  </td>
                  <td className="text-sm">
                    {device.precious_metals_content ? (device.precious_metals_content.length > 40 ? device.precious_metals_content.substring(0, 40) + '...' : device.precious_metals_content) : '-'}
                  </td>
                  <td className="text-sm">
                    {device.purchase_date ? new Date(device.purchase_date).toLocaleDateString('ru-RU') : '-'}
                  </td>
                  <td className="text-sm">
                    <WarrantyIndicator warranty_until={device.warranty_until} />
                  </td>
                  <td className="text-sm">
                    <span className="badge-info">
                      {device.status || 'Неизвестно'}
                    </span>
                  </td>
                  <td className="text-sm">
                    <span className={device.operational_status === 'Исправно' ? 'badge-success' : device.operational_status === 'Неисправно' ? 'badge-danger' : 'badge-slate'}>
                      {device.operational_status}
                    </span>
                  </td>
                  <td className="text-sm">
                    <div className="flex gap-2">
                      <Link to={`/devices/${device.id}`} className="btn-outline text-xs px-3 py-1.5">Просмотр</Link>
                      {isAdmin && (
                        <>
                          <Link to={`/devices/${device.id}/edit`} className="btn-outline text-xs px-3 py-1.5">Ред.</Link>
                          <button onClick={() => handleDelete(device.id)} className="btn-danger text-xs px-3 py-1.5">Удалить</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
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
              disabled={devices.length < limit}
              className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Следующая →
            </button>
          </div>
        </div>
      )}
      <ScrollToTop />
    </div>
  )
}

export default DevicesList
