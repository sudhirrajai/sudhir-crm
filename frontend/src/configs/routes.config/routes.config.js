import { lazy } from 'react'
import authRoute from './authRoute'
import othersRoute from './othersRoute'

export const publicRoutes = [...authRoute]

export const protectedRoutes = [
    {
        key: 'home',
        path: '/home',
        component: lazy(() => import('@/views/Home')),
        authority: [],
    },
    {
        key: 'dashboards.project',
        path: '/dashboards/project',
        component: lazy(() => import('@/views/Home')),
        authority: [],
    },
    {
        key: 'invoices',
        path: '/invoices',
        component: lazy(() => import('@/views/crm/Invoices')),
        authority: [],
    },
    {
        key: 'pipelines',
        path: '/pipelines',
        component: lazy(() => import('@/views/crm/Pipelines')),
        authority: [],
    },
    {
        key: 'clients',
        path: '/clients',
        component: lazy(() => import('@/views/crm/Clients')),
        authority: [],
    },
    {
        key: 'projects',
        path: '/projects',
        component: lazy(() => import('@/views/crm/Projects')),
        authority: [],
    },
    {
        key: 'currencies',
        path: '/currencies',
        component: lazy(() => import('@/views/crm/Currencies')),
        authority: [],
    },
    ...othersRoute,
]
