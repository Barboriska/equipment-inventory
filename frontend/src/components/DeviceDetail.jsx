import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { devicesAPI } from '../api/client'
import { checkWarrantyStatus, getWarrantyTooltip } from '../utils/warrantyHelper'
import ScrollToTop from './ScrollToTop'

function DeviceDetail({ isAuthenticated = false, onDeviceChange }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [device, setDevice] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [showWarrantyWarning, setShowWarrantyWarning] = useState(false)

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
    fetchDeviceData()
  }, [id])

  const fetchDeviceData = async () => {
    try {
      setLoading(true)
      const deviceResponse = await devicesAPI.getById(id)
      setDevice(deviceResponse)
      
      const historyResponse = await devicesAPI.getHistory(id)
      setHistory(Array.isArray(historyResponse) ? historyResponse : [])

      setError(null)
      
      // Проверяем гарантию и показываем предупреждение если истекла
      if (deviceResponse.warranty_until) {
        const warrantyStatus = checkWarrantyStatus(deviceResponse.warranty_until)
        if (warrantyStatus.isExpired) {
          setShowWarrantyWarning(true)
        }
      }
    } catch (err) {
      setError('Ошибка при загрузке данных устройства')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (confirm('Вы уверены?')) {
      try {
        await devicesAPI.delete(id)
        // Триггерим обновление статистики
        if (onDeviceChange) {
          onDeviceChange()
        }
        navigate('/devices')
      } catch (err) {
        alert('Ошибка при удалении')
      }
    }
  }

  const handleDownloadQRCode = async () => {
    try {
      const blob = await devicesAPI.generateQRCode(id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `device_qrcode_${id}.png`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      alert('Ошибка при загрузке QR-кода')
      console.error(err)
    }
  }

  const handleDownloadTag = async () => {
    try {
      const blob = await devicesAPI.generateTag(id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `device_tag_${id}.docx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      const errorMessage = err.message || 'Ошибка при загрузке бирки'
      alert(`Ошибка при загрузке бирки: ${errorMessage}`)
      console.error('Tag generation error:', err)
    }
  }

  if (loading) {
    return <div className="text-center py-8"><div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div></div>
  }

  if (error) {
    return <div className="text-red-600 bg-red-50 p-4 rounded">{error}</div>
  }

  if (!device) {
    return <div className="text-center py-8 text-gray-500">Устройство не найдено</div>
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-white">{device.serial_number}</h1>
        <div className="space-x-2 flex flex-wrap gap-2">
          <button
            onClick={handleDownloadQRCode}
            className="btn-purple"
            title="Скачать QR-код устройства"
          >
            📱 QR-код
          </button>
          <button
            onClick={handleDownloadTag}
            className="bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-2 px-4 rounded-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 shadow-lg shadow-indigo-500/50"
            title="Скачать бирку в формате DOCX"
          >
            📄 Бирка
          </button>
          {isAdmin && (
            <>
              <button
                onClick={() => navigate(`/devices/${id}/edit`)}
                className="btn-primary"
              >
                Редактировать
              </button>
              <button
                onClick={handleDelete}
                className="btn-danger"
              >
                Удалить
              </button>
            </>
          )}
          <button
            onClick={() => navigate(-1)}
            className="btn-secondary"
          >
            Назад
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Основная информация */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Основная информация</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">ID</dt><dd className="text-white">{device.id}</dd></div>
            <div><dt className="font-semibold text-slate-400">Тип</dt><dd className="text-white">{device.device_type}</dd></div>
            <div><dt className="font-semibold text-slate-400">Модель</dt><dd className="text-white">{device.model || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Производитель</dt><dd className="text-white">{device.manufacturer || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Инвентарный номер</dt><dd className="text-white">{device.inventory_number || '-'}</dd></div>
          </dl>
        </div>

        {/* Стоимость и материалы */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Стоимость и материалы</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">Цена</dt><dd className="text-white font-semibold">
              {device.price ? `${device.price.toLocaleString('ru-RU')} ₽` : '-'}
            </dd></div>
            <div><dt className="font-semibold text-slate-400">Драгоценные металлы</dt><dd className="text-white">{device.precious_metals_content || '-'}</dd></div>
          </dl>
        </div>

        {/* Техническая информация */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Технические характеристики</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">Процессор</dt><dd className="text-white">{device.processor || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">ОЗУ</dt><dd className="text-white">{device.ram_gb ? `${device.ram_gb} ГБ` : '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Хранилище</dt><dd className="text-white">{device.storage_gb ? `${device.storage_gb} ГБ` : '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Спецификации</dt><dd className="text-white text-sm">{device.specifications || '-'}</dd></div>
          </dl>
        </div>

        {/* Статус и расположение */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Статус и расположение</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">Статус</dt><dd className="text-white">{device.status || 'Неизвестно'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Исправность</dt><dd className="text-white">{device.operational_status}</dd></div>
            <div><dt className="font-semibold text-slate-400">Кабинет</dt><dd className="text-white">{device.room_number || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Пользователь</dt><dd className="text-white">{device.current_user || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Матответственный</dt><dd className="text-white">{device.material_responsible || '-'}</dd></div>
          </dl>
        </div>

        {/* Сетевая информация */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Сетевая информация</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">IP адрес</dt><dd className="text-white font-mono text-sm">{device.ip_address || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">MAC адрес</dt><dd className="text-white font-mono text-sm">{device.mac_address || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Шкаф</dt><dd className="text-white">{device.cabinet_number || '-'}</dd></div>
          </dl>
        </div>

        {/* Даты */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Даты</h2>
          <dl className="space-y-3">
            <div><dt className="font-semibold text-slate-400">Приобретено</dt><dd className="text-white">{device.purchase_date || '-'}</dd></div>
            <div>
              <dt className="font-semibold text-slate-400">Срок службы до</dt>
              <dd className="text-white">
                {device.warranty_until ? (
                  <div className="flex items-center gap-2" title={getWarrantyTooltip(device.warranty_until)}>
                    {(() => {
                      const warrantyStatus = checkWarrantyStatus(device.warranty_until)
                      return (
                        <>
                          <span className={`inline-block w-4 h-4 rounded-full ${
                            warrantyStatus.color === 'red' ? 'bg-red-500 animate-pulse' :
                            warrantyStatus.color === 'yellow' ? 'bg-yellow-500 animate-pulse' :
                            warrantyStatus.color === 'orange' ? 'bg-orange-500' :
                            warrantyStatus.color === 'green' ? 'bg-green-500' :
                            'bg-gray-400'
                          }`}></span>
                          <span className={warrantyStatus.color === 'red' ? 'text-red-400 font-semibold' : ''}>
                            {new Date(device.warranty_until).toLocaleDateString('ru-RU')}
                          </span>
                          {warrantyStatus.isExpired && (
                            <span className="text-red-400 text-xs font-semibold">⚠️ Истекла</span>
                          )}
                          {warrantyStatus.isExpiringSoon && (
                            <span className="text-yellow-400 text-xs font-semibold">⚡ Скоро</span>
                          )}
                        </>
                      )
                    })()}
                  </div>
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </dd>
            </div>
            <div><dt className="font-semibold text-slate-400">Создано</dt><dd className="text-white text-sm">{device.created_date || '-'}</dd></div>
            <div><dt className="font-semibold text-slate-400">Обновлено</dt><dd className="text-white text-sm">{device.last_updated || '-'}</dd></div>
          </dl>
        </div>

        {/* Примечания */}
        <div className="dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">Примечания</h2>
          <p className="text-white whitespace-pre-wrap">{device.notes || '-'}</p>
        </div>
      </div>

      {/* История */}
      {history.length > 0 && (
        <div className="mt-6 dashboard-card">
          <h2 className="text-xl font-bold mb-4 text-white">История изменений</h2>
          <div className="space-y-3">
            {history.map(entry => (
              <div key={entry.id} className="border-l-4 border-blue-500 pl-4 py-2">
                <div className="font-semibold text-white">{entry.action}</div>
                <div className="text-sm text-slate-400">{entry.details}</div>
                <div className="text-xs text-slate-500">
                  {entry.changed_by} • {entry.changed_date}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Модальное окно предупреждения об истёкшем сроке службы */}
      {showWarrantyWarning && device?.warranty_until && (
        <div className="fixed inset-0 bg-black bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-700/50 max-w-md w-full p-6 animate-bounce-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="text-4xl">⚠️</div>
              <h3 className="text-xl font-bold text-red-400">Срок службы истек!</h3>
            </div>
            <div className="mb-4">
              <p className="text-slate-300 mb-2">
                Срок службы на это устройство <strong>истёк</strong>.
              </p>
              <div className="bg-red-900/20 border border-red-700/30 rounded-xl p-3">
                <p className="text-sm text-slate-300">
                  <strong>Дата окончания срока службы:</strong><br/>
                  {new Date(device.warranty_until).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </p>
                <p className="text-sm text-red-400 mt-2 font-semibold">
                  Прошло дней: {checkWarrantyStatus(device.warranty_until).daysUntilExpiry}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowWarrantyWarning(false)}
                className="flex-1 btn-secondary"
              >
                Закрыть
              </button>
              {isAdmin && (
                <button
                  onClick={() => navigate(`/devices/${id}/edit`)}
                  className="flex-1 btn-primary"
                >
                  Редактировать
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <ScrollToTop />
    </div>
  )
}

export default DeviceDetail
