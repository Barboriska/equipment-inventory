import { useState, useEffect } from 'react'
import { devicesAPI, kitsAPI } from '../api/client'
import { checkWarrantyStatus } from '../utils/warrantyHelper'
import { checkMaintenanceStatus } from '../utils/maintenanceHelper'
import { useNavigate } from 'react-router-dom'

function NotificationModal({ onClose, isAdmin = false }) {
  const navigate = useNavigate()
  const [warrantyDevices, setWarrantyDevices] = useState([])
  const [overdueKits, setOverdueKits] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Загружаем все устройства и фильтруем по гарантии
        const allDevices = await devicesAPI.list(0, 1000)
        const devices = Array.isArray(allDevices) ? allDevices : []
        const warrantyIssues = devices.filter(device => {
          if (!device.warranty_until) return false
          const status = checkWarrantyStatus(device.warranty_until)
          return status.isExpired || status.isExpiringSoon
        }).map(device => ({
          ...device,
          warrantyStatus: checkWarrantyStatus(device.warranty_until)
        }))
        setWarrantyDevices(warrantyIssues)

        // Загружаем комплекты с просроченным ТО только для администраторов
        if (isAdmin) {
          const overdueResponse = await kitsAPI.getOverdueMaintenance()
          const overdue = overdueResponse.kits || []
          
          // Получаем полную информацию о каждом комплекте
          const kitsWithDetails = await Promise.all(
            overdue.map(async (kit) => {
              const fullKit = await kitsAPI.getById(kit.id)
              const maintenanceStatus = checkMaintenanceStatus(kit.next_maintenance_date)
              return {
                ...fullKit,
                maintenanceStatus
              }
            })
          )
          setOverdueKits(kitsWithDetails)
        }
      } catch (err) {
        console.error('Ошибка при загрузке уведомлений:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [isAdmin])

  const handleNavigateToDevice = (deviceId) => {
    onClose()
    navigate(`/devices/${deviceId}`)
  }

  const handleNavigateToKit = (kitId) => {
    onClose()
    navigate(`/kits/${kitId}`)
  }

  // Для обычных пользователей: если нет уведомлений по гарантии, показываем пустое состояние
  if (!isAdmin && warrantyDevices.length === 0 && overdueKits.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        />
        <div className="dashboard-card z-10 max-w-md w-full p-8 animate-scale-in text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-xl font-bold text-white mb-2">Нет уведомлений</h3>
          <p className="text-slate-400">На данный момент нет устройств, требующих внимания</p>
          <button
            onClick={onClose}
            className="btn-primary mt-6"
          >
            ✓ Закрыть
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="dashboard-card z-10 max-w-4xl w-full p-6 animate-scale-in relative max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-6">
          <h3 className="text-2xl font-bold text-white">
            🔔 Уведомления
          </h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-slate-400"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Устройства с истекающим сроком службы */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">⚠️</span>
                <h4 className="text-lg font-bold text-white">
                  Устройства с истекающим сроком службы
                  {warrantyDevices.length > 0 && (
                    <span className="ml-2 px-2 py-1 bg-yellow-500 text-white text-xs rounded-full">
                      {warrantyDevices.length}
                    </span>
                  )}
                </h4>
              </div>

              {warrantyDevices.length === 0 ? (
                <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                  <p className="text-green-400">✓ Нет устройств с проблемным сроком службы</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {warrantyDevices.map(device => (
                    <div
                      key={device.id}
                      className={`p-3 rounded-xl border cursor-pointer transition hover:shadow-md ${
                        device.warrantyStatus.isExpired
                          ? 'bg-red-900/20 border-red-700/30 hover:bg-red-900/30'
                          : 'bg-yellow-900/20 border-yellow-700/30 hover:bg-yellow-900/30'
                      }`}
                      onClick={() => handleNavigateToDevice(device.id)}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-semibold text-white">
                            {device.model || 'Без модели'} - {device.serial_number}
                          </p>
                          <p className="text-sm text-slate-400">
                            {device.device_type} | Инв. №: {device.inventory_number || 'Н/Д'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${
                            device.warrantyStatus.isExpired
                              ? 'bg-red-500 text-white'
                              : 'bg-yellow-500 text-white'
                          }`}>
                            {device.warrantyStatus.label}
                          </span>
                          <p className="text-xs text-slate-400 mt-1">
                            {new Date(device.warranty_until).toLocaleDateString('ru-RU')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Комплекты с просроченным ТО (только для администраторов) */}
            {isAdmin && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-xl">🔧</span>
                  <h4 className="text-lg font-bold text-white">
                    Комплекты с просроченным ТО
                    {overdueKits.length > 0 && (
                      <span className="ml-2 px-2 py-1 bg-red-500 text-white text-xs rounded-full">
                        {overdueKits.length}
                      </span>
                    )}
                  </h4>
                </div>

                {overdueKits.length === 0 ? (
                  <div className="p-4 bg-green-900/20 border border-green-700/30 rounded-xl">
                    <p className="text-green-400">✓ Нет комплектов с просроченным ТО</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {overdueKits.map(kit => (
                      <div
                        key={kit.id}
                        className="p-3 rounded-xl border bg-red-900/20 border-red-700/30 cursor-pointer transition hover:bg-red-900/30 hover:shadow-md"
                        onClick={() => handleNavigateToKit(kit.id)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold text-white">{kit.name}</p>
                            <p className="text-sm text-slate-400">
                              Устройств: {kit.devices?.length || 0} | {kit.description || 'Без описания'}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="px-2 py-1 bg-red-500 text-white text-xs rounded font-semibold">
                              Просрочено
                            </span>
                            <p className="text-xs text-slate-400 mt-1">
                              След. ТО: {new Date(kit.next_maintenance_date).toLocaleDateString('ru-RU')}
                            </p>
                            {kit.maintenanceStatus && (
                              <p className="text-xs text-red-400 mt-1">
                                {kit.maintenanceStatus.daysUntilDue} дн. назад
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Итого */}
            <div className="pt-4 border-t border-slate-700">
              <div className="flex justify-between items-center">
                <p className="text-slate-400">
                  Всего требующих внимания:{' '}
                  <span className="text-white font-semibold">
                    {warrantyDevices.length + (isAdmin ? overdueKits.length : 0)}
                  </span>
                </p>
                <button
                  onClick={onClose}
                  className="btn-primary"
                >
                  ✓ Закрыть
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default NotificationModal
