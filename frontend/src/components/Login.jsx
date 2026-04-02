import { useState } from 'react'

function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })

      if (!response.ok) {
        const data = await response.json()
        setError(data.detail || 'Ошибка при входе')
        return
      }

      const data = await response.json()

      localStorage.setItem('token', data.access_token)
      localStorage.setItem('user', JSON.stringify(data.user))

      window.location.href = '/'
    } catch (err) {
      setError('Ошибка подключения к серверу')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleViewAsGuest = () => {
    window.location.href = '/'
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Тёмный фон со звёздами как в приложении */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900"></div>
      
      {/* Звёзды */}
      <div className="absolute inset-0 opacity-30" style={{
        backgroundImage: `
          radial-gradient(2px 2px at 20px 30px, #ffffff, transparent),
          radial-gradient(2px 2px at 40px 70px, #ffffff, transparent),
          radial-gradient(1px 1px at 90px 40px, #ffffff, transparent),
          radial-gradient(2px 2px at 160px 120px, #ffffff, transparent),
          radial-gradient(1px 1px at 230px 80px, #ffffff, transparent),
          radial-gradient(2px 2px at 300px 150px, #ffffff, transparent),
          radial-gradient(1px 1px at 370px 60px, #ffffff, transparent),
          radial-gradient(2px 2px at 450px 180px, #ffffff, transparent)
        `,
        backgroundRepeat: 'repeat',
        backgroundSize: '500px 200px',
        animation: 'starsMove 100s linear infinite'
      }}></div>
      
      {/* Цветные пятна */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-600/30 rounded-full mix-blend-screen filter blur-3xl animate-blob"></div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/30 rounded-full mix-blend-screen filter blur-3xl animate-blob animation-delay-2000"></div>
        <div className="absolute bottom-0 left-1/2 w-96 h-96 bg-cyan-600/30 rounded-full mix-blend-screen filter blur-3xl animate-blob animation-delay-4000"></div>
      </div>

      <div className="relative z-10 w-full max-w-md mx-4">
        <div className="bg-slate-800/60 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-slate-700/50 animate-scale-in">
          {/* Логотип и заголовок */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mb-4 shadow-2xl shadow-blue-500/50 transform hover:scale-110 transition-transform duration-300">
              <span className="text-4xl">📦</span>
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-2">
              Inventory
            </h1>
            <p className="text-slate-400 text-sm">
              Система управления инвентарем оборудования
            </p>
          </div>

          {/* Форма входа */}
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <span>👤</span> Имя пользователя
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Введите имя пользователя"
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-700/50 bg-slate-900/50 backdrop-blur-sm text-white placeholder-slate-500 focus:ring-4 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200 text-sm"
                disabled={loading}
                required
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <span>🔒</span> Пароль
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-700/50 bg-slate-900/50 backdrop-blur-sm text-white placeholder-slate-500 focus:ring-4 focus:ring-blue-500/30 focus:border-blue-500 transition-all duration-200 text-sm"
                disabled={loading}
                required
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 px-4 py-3 rounded-xl text-sm animate-fade-in shadow-lg shadow-red-500/20" role="alert">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚠️</span>
                  <span>{error}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3.5 text-base font-semibold disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Вход...</span>
                </>
              ) : (
                <>
                  <span>🔑</span>
                  <span>Войти</span>
                </>
              )}
            </button>
          </form>

          {/* Разделитель */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-600/50"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-slate-800/60 text-slate-400">или</span>
            </div>
          </div>

          {/* Кнопка гостевого входа */}
          <button
            onClick={handleViewAsGuest}
            className="w-full btn-success py-3.5 text-base font-semibold shadow-xl flex items-center justify-center gap-2"
          >
            <span>👁️</span>
            <span>Войти для просмотра</span>
          </button>

          {/* Подсказка */}
          <div className="mt-6 p-4 bg-blue-900/20 rounded-xl border border-blue-700/30">
            <p className="text-xs text-slate-400 text-center">
              💡 <strong>Совет:</strong> Используйте гостевой вход для просмотра без возможности редактирования
            </p>
          </div>
        </div>

        {/* Информация о разработчиках */}
        <div className="text-center mt-6 text-slate-400/80 text-xs">
          <p>© {new Date().getFullYear()} 2 отдел сл. "Р" г. Ставрополь</p>
          <p className="mt-1">Разработчики: Щербаков Е.Е., Кузьмин Н.С., Перцуков М.И.</p>
        </div>
      </div>

      {/* CSS для анимаций */}
      <style>{`
        @keyframes blob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
        @keyframes starsMove {
          from { background-position: 0 0; }
          to { background-position: 0 1000px; }
        }
      `}</style>
    </div>
  )
}

export default Login
