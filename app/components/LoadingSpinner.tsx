interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  text?: string
  className?: string
  fullPage?: boolean
}

export default function LoadingSpinner({ 
  size = 'md', 
  text = 'Laden...', 
  className = '',
  fullPage = false 
}: LoadingSpinnerProps) {
  const containerClasses = fullPage 
    ? 'flex items-center justify-center min-h-screen bg-gray-50'
    : 'flex items-center justify-center h-96'

  const logoSizes = {
    sm: 'scale-50',
    md: 'scale-100', 
    lg: 'scale-150'
  }

  return (
    <div className={`${containerClasses} ${className}`}>
      <div className="text-center">
        {/* Fixclan Animated Logo */}
        <div className={`relative w-20 h-16 mx-auto ${logoSizes[size]}`}>
          {/* Element 1 - Largest */}
          <div 
            className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg"
            style={{
              width: '40px',
              height: '12px',
              top: '2px',
              left: '6px',
              animation: 'fixclanSpin 3s ease-in-out infinite',
              animationDelay: '0s',
              transformOrigin: 'center'
            }}
          />
          
          {/* Element 2 - Medium */}
          <div 
            className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg"
            style={{
              width: '34px',
              height: '11px',
              top: '18px',
              left: '9px',
              animation: 'fixclanSpin 3s ease-in-out infinite',
              animationDelay: '0.1s',
              transformOrigin: 'center'
            }}
          />
          
          {/* Element 3 - Smallest */}
          <div 
            className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg"
            style={{
              width: '26px',
              height: '10px',
              top: '34px',
              left: '12px',
              animation: 'fixclanSpin 3s ease-in-out infinite',
              animationDelay: '0.2s',
              transformOrigin: 'center'
            }}
          />
        </div>
        
        <h2 className="text-xl font-semibold text-gray-900 mt-4">{text}</h2>
        <p className="text-gray-600">Even geduld...</p>
      </div>
    </div>
  )
} 