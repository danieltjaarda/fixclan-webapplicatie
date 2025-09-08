'use client'

import { createClient } from '@/lib/supabase/client'
import { redirect, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, createContext, useContext } from 'react'
import { ToastProvider } from '@/app/components/ToastProvider'
import RoleGuard from '@/app/components/RoleGuard'
import WorkflowTour from '@/app/components/WorkflowTour'

// Tour Context
interface TourContextType {
  startTour: () => void
  tourCompleted: boolean
}

const TourContext = createContext<TourContextType | undefined>(undefined)

export const useTour = () => {
  const context = useContext(TourContext)
  if (!context) {
    throw new Error('useTour must be used within TourContext')
  }
  return context
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [showTour, setShowTour] = useState(false) // Tour disabled
  const [tourCompleted, setTourCompleted] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    checkUser()
    checkTourStatus()
  }, [])

  const checkTourStatus = () => {
    const tourStatus = localStorage.getItem('fixclan-tour-completed')
    const tourInProgress = localStorage.getItem('tour-current-step')
    
    if (tourStatus === 'true') {
      setTourCompleted(true)
    } else {
      setTourCompleted(false)
      // Als tour al bezig was, hervat deze
      if (tourInProgress) {
        // setShowTour(true) // Tour disabled
      }
    }
  }

  const handleTourComplete = () => {
    setShowTour(false)
    setTourCompleted(true)
    localStorage.setItem('fixclan-tour-completed', 'true')
  }

  const handleTourClose = () => {
    setShowTour(false)
    // Clean up localStorage when tour is closed/skipped
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tour-current-step')
    }
  }

  const startTour = () => {
    // Tour disabled
    return
    setShowTour(true)
    setTourCompleted(false)
  }

  // Beheer dropdown state op basis van huidige pagina
  useEffect(() => {
    if (pathname.includes('/dashboard/producten')) {
      // Als we op een producten pagina zijn, open de dropdown
      setOpenDropdown('Producten')
    } else if (pathname.includes('/dashboard/email') || pathname.includes('/dashboard/instellingen')) {
      // Als we op een instellingen gerelateerde pagina zijn, open de dropdown
      setOpenDropdown('Instellingen')
    } else {
      // Anders sluit de dropdown
      setOpenDropdown(null)
    }
  }, [pathname])

  // Sluit mobile menu wanneer route verandert
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
    } else {
      setUser(user)
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const menuItems = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    {
      name: 'Nieuwe reparatie',
      href: '/dashboard/reparatie/nieuw',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      )
    },
    {
      name: 'Klanten',
      href: '/dashboard/klanten',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      )
    },
    {
      name: 'Producten',
      href: '/dashboard/producten',
      hasDropdown: true,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
      subItems: [
        {
          name: 'Categorieën',
          href: '/dashboard/producten/categorieen'
        },
        {
          name: 'Onderhoud',
          href: '/dashboard/producten/onderhoud'
        }
      ]
    },
    {
      name: 'Statistieken',
      href: '/dashboard/statistieken',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    {
      name: 'Facturen',
      href: '/dashboard/facturen',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    },
    {
      name: 'Berichtflows',
      href: '/dashboard/berichtflows',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      )
    },
    {
      name: 'Medewerkers',
      href: '/dashboard/medewerkers',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      )
    },
    {
      name: 'Uren',
      href: '/dashboard/uren',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      name: 'Agenda',
      href: '/dashboard/agenda',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    },
    {
      name: 'Integraties',
      href: '/dashboard/integraties',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      )
    },
    {
      name: 'Instellingen',
      href: '/dashboard/instellingen',
      hasDropdown: true,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      subItems: [
        {
          name: 'Reparatie Statussen',
          href: '/dashboard/instellingen/status-sets'
        },
        {
          name: 'E-mail Service',
          href: '/dashboard/email'
        }
      ]
    }
  ]

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/dashboard'
    }
    return pathname.startsWith(href)
  }

  const isMainActive = (href: string) => {
    // Voor hoofdmenu items met dropdown: alleen actief als exact op die pagina
    if (href === '/dashboard/producten') {
      return pathname === '/dashboard/producten'
    }
    if (href === '/dashboard/instellingen') {
      return pathname === '/dashboard/instellingen'
    }
    return isActive(href)
  }

  const SidebarContent = () => (
    <>
      <div className="p-6">
        <div className="flex items-center">
          <img 
            src="/faxclan (592 x 192 px).svg" 
            alt="Fixclan Logo" 
            className="h-14 w-auto"
          />
        </div>
      </div>
      
      <nav className="mt-2 px-3 flex-1 overflow-y-auto" data-tour="sidebar">
        {menuItems.map((item) => (
          <div key={item.href}>
            {(item as any).hasDropdown ? (
              <div className="relative">
                <button
                  onClick={() => {
                    // Navigeer naar de pagina
                    router.push(item.href)
                    // Toggle dropdown
                    setOpenDropdown(openDropdown === item.name ? null : item.name)
                  }}
                  className={`w-full flex items-center px-4 py-3 mb-1 text-sm font-medium rounded-lg transition-all duration-200 ${
                    isMainActive(item.href)
                      ? 'text-orange-600 bg-white border border-orange-500 shadow-sm'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                                  >
                  <span className={isMainActive(item.href) ? 'text-orange-600' : 'text-gray-500'}>
                    {item.icon}
                  </span>
                  <span className="ml-3">{item.name}</span>
                </button>
                
                {openDropdown === item.name && (
                  <div className="ml-4 mb-1">
                    {(item as any).subItems.map((subItem: any) => (
                      <Link
                        key={subItem.href}
                        href={subItem.href}
                        className={`flex items-center px-4 py-2 mb-1 text-sm rounded-lg transition-all duration-200 ${
                          pathname.startsWith(subItem.href)
                            ? 'bg-orange-100 text-orange-700 border-l-4 border-orange-500'
                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                      >
                        <span className="ml-6">{subItem.name}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link
                href={item.href}
                className={`flex items-center px-4 py-3 mb-1 text-sm font-medium rounded-lg transition-all duration-200 ${
                  isActive(item.href)
                    ? 'text-orange-600 bg-white border border-orange-500 shadow-sm'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                              >
                <span className={isActive(item.href) ? 'text-orange-600' : 'text-gray-500'}>
                  {item.icon}
                </span>
                <span className="ml-3">{item.name}</span>
              </Link>
            )}
          </div>
        ))}
      </nav>
      
      {/* User section at bottom */}
      <div className="p-4 border-t border-gray-100">
        <div className="flex items-center mb-4 p-2 rounded-lg bg-gray-50">
          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-full flex items-center justify-center shadow-md">
            <span className="text-white font-semibold">
              {user?.email?.[0]?.toUpperCase() || 'U'}
            </span>
          </div>
          <div className="ml-3 flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {user?.email}
            </p>
            <p className="text-xs text-gray-500">Online</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 hover:text-red-600 hover:border-red-200 transition-all duration-200"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Uitloggen
        </button>
      </div>
    </>
  )

  if (!user) return null

  return (
    <RoleGuard allowedRoles={['admin']}>
      <ToastProvider>
        <TourContext.Provider value={{ startTour, tourCompleted }}>
        <div className="h-screen bg-gray-50 flex overflow-hidden">
        {/* Mobile menu overlay */}
        {isMobileMenuOpen && (
          <div 
            className="fixed inset-0 z-40 lg:hidden animate-fadeIn"
                style={{
                  background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(147, 51, 234, 0.1) 100%)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)'
                }}
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar - Desktop (hidden on mobile) */}
        <aside className="hidden lg:flex w-64 bg-white shadow-lg flex-col h-full">
          <SidebarContent />
        </aside>

        {/* Sidebar - Mobile (slide-out) */}
        <aside className={`fixed top-0 left-0 z-50 w-64 h-full bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:hidden ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}>
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center">
              <img 
                src="/faxclan (592 x 192 px).svg" 
                alt="Fixclan Logo" 
                className="h-12 w-auto"
              />
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="flex flex-col h-full overflow-hidden">
            <nav className="mt-2 px-3 flex-1 overflow-y-auto">
              {menuItems.map((item) => (
                <div key={item.href}>
                  {(item as any).hasDropdown ? (
                    <div className="relative">
                      <button
                        onClick={() => {
                          // Navigeer naar de pagina
                          router.push(item.href)
                          // Toggle dropdown
                          setOpenDropdown(openDropdown === item.name ? null : item.name)
                        }}
                        className={`w-full flex items-center px-4 py-3 mb-1 text-sm font-medium rounded-lg transition-all duration-200 ${
                          isMainActive(item.href)
                            ? 'text-orange-600 bg-white border border-orange-500 shadow-sm'
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <span className={isMainActive(item.href) ? 'text-orange-600' : 'text-gray-500'}>
                          {item.icon}
                        </span>
                        <span className="ml-3">{item.name}</span>
                      </button>
                      
                      {openDropdown === item.name && (
                        <div className="ml-4 mb-1">
                          {(item as any).subItems.map((subItem: any) => (
                            <Link
                              key={subItem.href}
                              href={subItem.href}
                              className={`flex items-center px-4 py-2 mb-1 text-sm rounded-lg transition-all duration-200 ${
                                pathname.startsWith(subItem.href)
                                  ? 'bg-orange-100 text-orange-700 border-l-4 border-orange-500'
                                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                              }`}
                            >
                              <span className="ml-6">{subItem.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={item.href}
                      className={`flex items-center px-4 py-3 mb-1 text-sm font-medium rounded-lg transition-all duration-200 ${
                        isActive(item.href)
                          ? 'text-orange-600 bg-white border border-orange-500 shadow-sm'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <span className={isActive(item.href) ? 'text-orange-600' : 'text-gray-500'}>
                        {item.icon}
                      </span>
                      <span className="ml-3">{item.name}</span>
                    </Link>
                  )}
                </div>
              ))}
            </nav>
            
            {/* User section at bottom */}
            <div className="p-4 border-t border-gray-100">
              <div className="flex items-center mb-4 p-2 rounded-lg bg-gray-50">
                <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-full flex items-center justify-center shadow-md">
                  <span className="text-white font-semibold">
                    {user?.email?.[0]?.toUpperCase() || 'U'}
                  </span>
                </div>
                <div className="ml-3 flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {user?.email}
                  </p>
                  <p className="text-xs text-gray-500">Online</p>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 hover:text-red-600 hover:border-red-200 transition-all duration-200"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Uitloggen
              </button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Top bar - Fixed */}
          <header className="bg-white shadow-sm border-b border-gray-200 flex-shrink-0">
            <div className="px-4 lg:px-8 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {/* Mobile menu button */}
                  <button
                    onClick={() => setIsMobileMenuOpen(true)}
                    className="lg:hidden p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors mr-4"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                  </button>
                  
                                   <h2 className="text-xl font-semibold text-gray-800" data-tour="dashboard-title">
                   {pathname === '/dashboard' && 'Dashboard'}
                   {pathname.includes('/klanten') && 'Klanten'}
                   {pathname === '/dashboard/producten' && 'Producten'}
                   {pathname.includes('/producten/categorieen') && 'Categorieën'}
                   {pathname.includes('/reparatie/nieuw') && 'Nieuwe Reparatie'}
                   {pathname.includes('/statistieken') && 'Statistieken'}
                   {pathname.includes('/facturen') && 'Facturen'}
                   {pathname.includes('/berichtflows') && 'Berichtflows'}
                   {pathname.includes('/email-editor') && 'E-mail Templates'}
                   {pathname.includes('/medewerkers') && 'Medewerkers'}
                   {pathname.includes('/uren') && 'Uren'}
                   {pathname.includes('/agenda') && 'Agenda'}
                   {pathname.includes('/integraties') && 'Integraties'}
                   {pathname.includes('/instellingen') && 'Instellingen'}
                 </h2>
                </div>
                
                <div className="flex items-center space-x-2 lg:space-x-4">
                  <button className="p-2 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </button>
                  <button className="relative p-2 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    <span className="absolute top-0 right-0 h-2 w-2 bg-red-500 rounded-full"></span>
                  </button>
                </div>
              </div>
            </div>
          </header>
          
          {/* Page content - Scrollable */}
          <main className="flex-1 overflow-y-auto bg-gray-50">
            <div className="p-4 lg:p-8">
              <div className="max-w-7xl mx-auto">
                {children}
              </div>
            </div>
          </main>
        </div>
        </div>

        {/* Global Tour Component - DISABLED */}
        {false && (
          <WorkflowTour
            isOpen={showTour}
            onClose={handleTourClose}
            onComplete={handleTourComplete}
          />
        )}
        </TourContext.Provider>
      </ToastProvider>
    </RoleGuard>
  )
} 