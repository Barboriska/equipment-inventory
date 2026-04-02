import { useState } from 'react'

function CreateUserModal({ isOpen, onClose, onSuccess }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [role, setRole] = useState('user')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    // Валидация
    if (!username.trim()) {
      setError('Введите имя пользователя')
      setLoading(false)
      return
    }

    if (username.length < 4) {
      setError('Имя пользователя должно быть минимум 4 символа')
      setLoading(false)
      return
    }

    if (!email.trim()) {
      setError('Введите email')
      setLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setError('Пароли не совпадают')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('Пароль должен быть не менее 6 символов')
      setLoading(false)
      return
    }

    try {
      const token = localStorage.getItem('token')
      
      // Verificar que el usuario está autenticado
      if (!token) {
        setError('Debe estar autenticado como administrador para crear usuarios')
        return
      }
      
      const response = await fetch('/api/auth/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          username,
          email,
          password,
          role
        })
      })

      if (!response.ok) {
        const data = await response.json()
        setError(data.detail || 'Ошибка при создании пользователя')
        return
      }

      const data = await response.json()
      setSuccess(`✓ Пользователь ${username} создан успешно`)
      
      // Очищаем форму
      setUsername('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
      setRole('user')

      // Вызываем callback успеха
      setTimeout(() => {
        onSuccess()
        handleClose()
      }, 1500)
    } catch (err) {
      setError('Ошибка подключения к серверу')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setUsername('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setRole('user')
    setError('')
    setSuccess('')
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-700/50 w-full max-w-md p-6 m-4">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-white">👤 Создать пользователя</h2>
          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-white text-2xl transition-all duration-300 hover:scale-110"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Имя пользователя</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Минимум 4 символа"
              className="input"
              disabled={loading}
              minLength="4"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@mail.com"
              className="input"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Минимум 6 символов"
              className="input"
              disabled={loading}
              minLength="6"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Подтвердите пароль</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Повторите пароль"
              className="input"
              disabled={loading}
              minLength="6"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Роль</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="input"
              disabled={loading}
            >
              <option value="user">Пользователь (только чтение)</option>
              <option value="admin">Администратор (полный доступ)</option>
            </select>
          </div>

          {error && (
            <div className="alert-danger text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="alert-success text-sm">
              {success}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 btn-secondary"
              disabled={loading}
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 btn-primary"
            >
              {loading ? 'Создание...' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateUserModal
