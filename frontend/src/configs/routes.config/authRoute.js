import { lazy } from 'react'

const authRoute = [
    {
        key: 'signIn',
        path: `/sign-in`,
        component: lazy(() => import('@/views/auth/SignIn')),
        authority: [],
    },
    {
        key: 'login',
        path: `/login`,
        component: lazy(() => import('@/views/auth/SignIn')),
        authority: [],
    },
    {
        key: 'forgotPassword',
        path: `/forgot-password`,
        component: lazy(() => import('@/views/auth/ForgotPassword')),
        authority: [],
    },
    {
        key: 'resetPassword',
        path: `/reset-password`,
        component: lazy(() => import('@/views/auth/ResetPassword')),
        authority: [],
    },
    {
        key: 'signUp',
        path: `/sign-up`,
        component: lazy(() => import('@/views/auth/SignIn')),
        authority: [],
    },
    {
        key: 'sharedInvoice',
        path: `/shared/invoice/:token`,
        component: lazy(() => import('@/views/crm/SharedInvoice')),
        authority: [],
    },
    {
        key: 'sharedWarranty',
        path: `/warranty/:token`,
        component: lazy(() => import('@/views/crm/SharedWarranty')),
        authority: [],
    },
    {
        key: 'clientPortalLogin',
        path: `/client-portal/login`,
        component: lazy(() => import('@/views/crm/ClientPortalLogin')),
        authority: [],
    },
    {
        key: 'clientPortalDashboard',
        path: `/client-portal`,
        component: lazy(() => import('@/views/crm/ClientPortalDashboard')),
        authority: [],
    },
]

export default authRoute
