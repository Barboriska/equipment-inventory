import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="text-center">
        <div className="text-6xl font-bold text-gray-300 mb-4">404</div>
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Страница не найдена</h1>
        <p className="text-gray-600 mb-6">Извините, запрашиваемая страница не существует.</p>
        <Link
          to="/devices"
          className="inline-block bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-6 rounded transition"
        >
          Вернуться на главную
        </Link>
      </div>
    </div>
  )
}

export default NotFound
