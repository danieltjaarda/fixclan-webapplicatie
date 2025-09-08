'use client'

import React, { createContext, useContext, useState, ReactNode } from 'react'
import Toast, { ToastProps } from './Toast'

interface ToastContextType {
  showToast: (message: string, type: 'success' | 'error' | 'warning' | 'info', duration?: number) => void
  showSuccess: (message: string, duration?: number) => void
  showError: (message: string, duration?: number) => void
  showWarning: (message: string, duration?: number) => void
  showInfo: (message: string, duration?: number) => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export const useToast = () => {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

interface ToastProviderProps {
  children: ReactNode
}

interface ToastData {
  id: string
  message: string
  type: 'success' | 'error' | 'warning' | 'info'
  duration?: number
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastData[]>([])

  const generateId = () => Math.random().toString(36).substring(2, 9)

  const showToast = (
    message: string, 
    type: 'success' | 'error' | 'warning' | 'info', 
    duration = 4000
  ) => {
    const id = generateId()
    const newToast: ToastData = { id, message, type, duration }
    
    setToasts(prevToasts => [...prevToasts, newToast])
  }

  const removeToast = (id: string) => {
    setToasts(prevToasts => prevToasts.filter(toast => toast.id !== id))
  }

  const showSuccess = (message: string, duration?: number) => 
    showToast(message, 'success', duration)
  
  const showError = (message: string, duration?: number) => 
    showToast(message, 'error', duration)
  
  const showWarning = (message: string, duration?: number) => 
    showToast(message, 'warning', duration)
  
  const showInfo = (message: string, duration?: number) => 
    showToast(message, 'info', duration)

  const contextValue: ToastContextType = {
    showToast,
    showSuccess,
    showError,
    showWarning,
    showInfo
  }

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-[9999] space-y-3 pointer-events-none">
        {toasts.map((toast, index) => (
          <div 
            key={toast.id} 
            className="pointer-events-auto"
            style={{ 
              transform: `translateY(${index * 70}px)`,
              transition: 'transform 0.3s ease-in-out'
            }}
          >
            <Toast
              id={toast.id}
              message={toast.message}
              type={toast.type}
              duration={toast.duration}
              onRemove={removeToast}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
} 