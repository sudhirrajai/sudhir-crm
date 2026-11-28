import { Suspense, useEffect } from 'react'
import { useLocation } from 'react-router'
import PicaLayout from '@/components/pica/PicaLayout'
import authRoute from '@/configs/routes.config/authRoute'
import { useAuth } from '@/auth'

const AUTH_PATHS = ['/sign-in', '/login', '/forgot-password', '/reset-password', '/sign-up']

const Layout = ({ children }) => {
    const location = useLocation()
    const { authenticated } = useAuth()

    const normalizedPath = location.pathname.replace(/\/+$/, '') || '/'
    const isAuthRoute =
        AUTH_PATHS.includes(normalizedPath) ||
        normalizedPath.startsWith('/shared/') ||
        authRoute.some((route) => route.path === normalizedPath)

    useEffect(() => {
        if (isAuthRoute || !authenticated) {
            document.body.classList.add('auth-page')
            document.body.classList.remove('nav-hidden')
        } else {
            document.body.classList.remove('auth-page')
        }
        return () => {
            document.body.classList.remove('auth-page')
        }
    }, [isAuthRoute, authenticated, normalizedPath])

    return (
        <Suspense
            fallback={
                <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span className="dot"></span>
                </div>
            }
        >
            {isAuthRoute || !authenticated ? (
                // Standalone full-page auth layout without dashboard chrome
                children
            ) : (
                // Authenticated dashboard workspace with sidebar and header
                <PicaLayout>{children}</PicaLayout>
            )}
        </Suspense>
    )
}

export default Layout
