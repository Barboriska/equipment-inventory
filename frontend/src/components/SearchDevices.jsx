import { useState } from 'react'
import { Link } from 'react-router-dom'
import { devicesAPI } from '../api/client'
import { checkWarrantyStatus } from '../utils/warrantyHelper'

function SearchDevices({ isAuthenticated = false }) {
  const [filters, setFilters] = useState({
    serial_number: '',
    device_type: '',
    status: '',
    operational_status: '',
    room_number: '',
    current_user: '',
    material_responsible: ''
  })
  const [warrantyFilter, setWarrantyFilter] = useState('all') // all, expired, expiringSoon, expiringMedium, active, noData
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFilters(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    setLoading(true)
    setSearched(true)

    try {
      // Фильтруем пустые значения и обрезаем пробелы
      const nonEmptyFilters = Object.fromEntries(
        Object.entries(filters)
          .map(([key, value]) => [key, value ? value.trim() : ''])
          .filter(([_, value]) => value !== '')
      )

      console.log('[SearchDevices] Отправка поиска:', nonEmptyFilters)
      console.log('[SearchDevices] Warranty filter:', warrantyFilter)

      const response = await devicesAPI.search(nonEmptyFilters)
      console.log('[SearchDevices] Ответ API:', response)
      
      let searchResults = Array.isArray(response) ? response : []

      // Применяем фильтр по сроку службы
      if (warrantyFilter !== 'all') {
        console.log('[SearchDevices] Фильтрация по гарантии:', warrantyFilter)
        searchResults = searchResults.filter(device => {
          if (!device.warranty_until) {
            return warrantyFilter === 'noData'
          }
          const status = checkWarrantyStatus(device.warranty_until)
          if (warrantyFilter === 'expired') return status.isExpired
          if (warrantyFilter === 'expiringSoon') return status.isExpiringSoon
          if (warrantyFilter === 'expiringMedium') return status.status === 'expiring-medium'
          if (warrantyFilter === 'active') return status.status === 'active'
          return true
        })
      }

      console.log('[SearchDevices] Результаты:', searchResults.length)
      setResults(searchResults)
    } catch (err) {
      console.error('Ошибка при поиске:', err)
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setFilters({
      serial_number: '',
      device_type: '',
      status: '',
      operational_status: '',
      room_number: '',
      current_user: '',
      material_responsible: ''
    })
    setWarrantyFilter('all')
    setResults([])
    setSearched(false)
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-white mb-6">Поиск устройств</h1>

      <div className="dashboard-card p-6 mb-6">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-bold mb-2">Серийный номер</label>
              <input
                type="text"
                name="serial_number"
                value={filters.serial_number}
                onChange={handleChange}
                className="input"
                placeholder="SN123..."
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Тип устройства</label>
              <input
                type="text"
                name="device_type"
                value={filters.device_type}
                onChange={handleChange}
                className="input"
                placeholder="Компьютер, Монитор..."
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Статус</label>
              <select
                name="status"
                value={filters.status}
                onChange={handleChange}
                className="input"
              >
                <option value="">Все</option>
                <option value="На складе">На складе</option>
                <option value="Выдано">Выдано</option>
                <option value="В кабинете">В кабинете</option>
                <option value="Списан">Списан</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Исправность</label>
              <select
                name="operational_status"
                value={filters.operational_status}
                onChange={handleChange}
                className="input"
              >
                <option value="">Все</option>
                <option value="Исправно">Исправно</option>
                <option value="Неисправно">Неисправно</option>
                <option value="На проверке">На проверке</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Номер кабинета</label>
              <input
                type="text"
                name="room_number"
                value={filters.room_number}
                onChange={handleChange}
                className="input"
                placeholder="12, 123..."
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Пользователь</label>
              <input
                type="text"
                name="current_user"
                value={filters.current_user}
                onChange={handleChange}
                className="input"
                placeholder="Иван Иванов"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Матответственный</label>
              <input
                type="text"
                name="material_responsible"
                value={filters.material_responsible}
                onChange={handleChange}
                className="input"
                placeholder="Петр Петров"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-2">Срок службы до</label>
              <select
                value={warrantyFilter}
                onChange={(e) => setWarrantyFilter(e.target.value)}
                className="input"
              >
                <option value="all">Все</option>
                <option value="expired">🔴 Истекла</option>
                <option value="expiringSoon">🟡 Истекает (30 дн.)</option>
                <option value="expiringMedium">🟠 Истекает (90 дн.)</option>
                <option value="active">🟢 Действует</option>
                <option value="noData">⚪ Нет данных</option>
              </select>
            </div>
          </div>

          <div className="flex space-x-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Поиск...' : 'Поиск'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn-secondary"
            >
              Сбросить
            </button>
          </div>
        </form>
      </div>

      {searched && (
        <div className="dashboard-card overflow-hidden">
          <div className="bg-slate-700/50 px-6 py-4 border-b border-slate-700/50">
            <p className="text-white font-semibold">
              Найдено {results.length} {results.length === 1 ? 'устройство' : 'устройств'}
            </p>
          </div>

          {results.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              По вашим критериям ничего не найдено
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-700/50">
                  <tr>
                    <th className="px-4 py-3 text-left text-slate-300">Серийный номер</th>
                    <th className="px-4 py-3 text-left text-slate-300">Тип</th>
                    <th className="px-4 py-3 text-left text-slate-300">Модель</th>
                    <th className="px-4 py-3 text-left text-slate-300">Статус</th>
                    <th className="px-4 py-3 text-left text-slate-300">Исправность</th>
                    <th className="px-4 py-3 text-left text-slate-300">Пользователь</th>
                    <th className="px-4 py-3 text-left text-slate-300">Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map(device => (
                    <tr key={device.id} className="border-t border-slate-700/30 hover:bg-slate-700/30">
                      <td className="px-4 py-3 text-sm text-white">{device.serial_number}</td>
                      <td className="px-4 py-3 text-sm text-white">{device.device_type}</td>
                      <td className="px-4 py-3 text-sm text-slate-300">{device.model || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-300">{device.status || '-'}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`px-2 py-1 rounded-xl text-xs ${
                          device.operational_status === 'Исправно' ? 'badge-success' :
                          device.operational_status === 'Неисправно' ? 'badge-danger' :
                          'badge-info'
                        }`}>
                          {device.operational_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-300">{device.current_user || '-'}</td>
                      <td className="px-4 py-3 text-sm">
                        <Link to={`/devices/${device.id}`} className="text-blue-400 hover:text-blue-300">Подробнее</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default SearchDevices
