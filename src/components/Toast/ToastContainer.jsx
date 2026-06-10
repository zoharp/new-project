import { useContext } from 'react'
import { ToastContext } from '../../context/ToastContext'

export function ToastContainer() {
  const { toasts, removeToast } = useContext(ToastContext)

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`px-6 py-4 rounded-lg shadow-lg text-white flex items-start gap-3 animate-in fade-in slide-in-from-right-10 duration-200 ${
            toast.type === 'success'
              ? 'bg-green-500'
              : toast.type === 'error'
              ? 'bg-red-500'
              : toast.type === 'warning'
              ? 'bg-yellow-500'
              : 'bg-blue-500'
          }`}
        >
          <div className="flex-1">{toast.message}</div>
          <button
            onClick={() => removeToast(toast.id)}
            className="text-white hover:opacity-80 flex-shrink-0"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
