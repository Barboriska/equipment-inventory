import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Navbar from './components/Navbar'
import Login from './components/Login'
import NotFound from './components/NotFound'
import { healthAPI } from './api/client'
import { RefreshProvider, useRefresh } from './context/RefreshContext'

// Code splitting для тяжелых компонентов
const DevicesList = lazy(() => import('./components/DevicesList'))
const DeviceDetail = lazy(() => import('./components/DeviceDetail'))
const DeviceCreate = lazy(() => import('./components/DeviceCreate'))
const DeviceEdit = lazy(() => import('./components/DeviceEdit'))
const Statistics = lazy(() => import('./components/Statistics'))
const KitsList = lazy(() => import('./components/KitsList'))
const KitDetail = lazy(() => import('./components/KitDetail'))
const KitCreate = lazy(() => import('./components/KitCreate'))
const KitEdit = lazy(() => import('./components/KitEdit'))
const KitsStatistics = lazy(() => import('./components/KitsStatistics'))
const SearchDevices = lazy(() => import('./components/SearchDevices'))

// Создаем query client один раз
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 10,    // 10 минут - данные считаются свежими
      gcTime: 1000 * 60 * 30,       // 30 минут - время жизни в кэше
      retry: 2,                      // Повторять запрос 2 раза при ошибке
      refetchOnWindowFocus: false,  // Не обновлять при фокусе окна
      refetchOnReconnect: true,     // Обновлять при восстановлении соединения
      refetchOnMount: false,        // Не обновлять при монтировании если есть кэш
    },
  },
})

// Loading fallback для code splitting
function LoadingFallback() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-slate-600 dark:text-slate-400">Загрузка...</p>
      </div>
    </div>
  )
}

// Public Route Component (можно просмотреть без логина)
function PublicRoute({ children }) {
  return children
}

// Protected Route Component (требует логина для редактирования)
function PrivateRoute({ children, isAuthenticated }) {
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

// Admin Only Route Component (требует логина с ролью admin)
function AdminRoute({ children, isAuthenticated, userRole }) {
  return isAuthenticated && userRole === 'admin' ? children : <Navigate to="/" replace />
}

// Main Content Component that uses useLocation
function MainContent({ isAuthenticated, user, handleLogout, token }) {
  const location = useLocation()
  const isLoginPage = location.pathname === '/login'
  const { refreshCounter, triggerRefresh } = useRefresh()
  const [sidebarOpen, setSidebarOpen] = useState(true)

  if (isLoginPage) {
    return (
      <div className="min-h-screen">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Navbar
        user={user}
        onLogout={handleLogout}
        isAuthenticated={isAuthenticated}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />
      <main className={`pt-16 transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-20'}`}>
        <div className="p-6">
          <Routes>
            <Route path="/" element={<PublicRoute><DevicesList isAuthenticated={isAuthenticated} /></PublicRoute>} />
            <Route path="/devices" element={<PublicRoute><DevicesList isAuthenticated={isAuthenticated} /></PublicRoute>} />
            <Route path="/devices/create" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><DeviceCreate onDeviceChange={triggerRefresh} /></AdminRoute>} />
            <Route path="/devices/:id" element={<PublicRoute><DeviceDetail isAuthenticated={isAuthenticated} onDeviceChange={triggerRefresh} /></PublicRoute>} />
            <Route path="/devices/:id/edit" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><DeviceEdit onDeviceChange={triggerRefresh} /></AdminRoute>} />
            <Route path="/search" element={<PublicRoute><SearchDevices isAuthenticated={isAuthenticated} /></PublicRoute>} />
            <Route path="/statistics" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><Statistics isAuthenticated={isAuthenticated} /></AdminRoute>} />
            <Route path="/kits" element={<PublicRoute><KitsList isAuthenticated={isAuthenticated} /></PublicRoute>} />
            <Route path="/kits/create" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><KitCreate onKitChange={triggerRefresh} /></AdminRoute>} />
            <Route path="/kits/statistics" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><KitsStatistics isAuthenticated={isAuthenticated} /></AdminRoute>} />
            <Route path="/kits/:id" element={<PublicRoute><KitDetail isAuthenticated={isAuthenticated} onKitChange={triggerRefresh} /></PublicRoute>} />
            <Route path="/kits/:id/edit" element={<AdminRoute isAuthenticated={isAuthenticated} userRole={user?.role}><KitEdit onKitChange={triggerRefresh} /></AdminRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function App() {
  const [isConnected, setIsConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)

  useEffect(() => {
    const checkConnection = async () => {
      try {
        // Увеличиваем таймаут для подключения
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 10000)

        await healthAPI.check(controller.signal)
        clearTimeout(timeoutId)
        setIsConnected(true)
      } catch (error) {
        setIsConnected(false)
      }

      // Проверяем авторизацию
      const savedToken = localStorage.getItem('token')
      const userData = localStorage.getItem('user')

      if (savedToken && userData) {
        try {
          setUser(JSON.parse(userData))
          setToken(savedToken)
          setIsAuthenticated(true)
        } catch (e) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          setIsAuthenticated(false)
        }
      }

      setLoading(false)
    }

    checkConnection()
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setIsAuthenticated(false)
    setUser(null)
    setToken(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Загрузка...</p>
        </div>
      </div>
    )
  }

  if (!isConnected) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-red-50 dark:bg-red-900/20">
        <div className="text-center p-8 bg-white dark:bg-slate-800 rounded-lg shadow-lg">
          <div className="text-5xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-red-600 dark:text-red-400 mb-4">Ошибка подключения</h1>
          <p className="text-gray-600 dark:text-gray-300 mb-4">Не удалось подключиться к API серверу.</p>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Убедитесь, что сервер FastAPI запущен на http://localhost:8089</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 btn-primary"
          >
            Попробовать снова
          </button>
        </div>
      </div>
    )
  }

  return (
    <Router>
      <QueryClientProvider client={queryClient}>
        <RefreshProvider>
          <Suspense fallback={<LoadingFallback />}>
            <MainContent isAuthenticated={isAuthenticated} user={user} handleLogout={handleLogout} token={token} />
          </Suspense>
        </RefreshProvider>
      </QueryClientProvider>
    </Router>
  )
}

export default App
