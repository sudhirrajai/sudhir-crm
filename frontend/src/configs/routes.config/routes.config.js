import { lazy } from 'react'
import authRoute from './authRoute'
import othersRoute from './othersRoute'

export const publicRoutes = [...authRoute]

export const protectedRoutes = [
    {
        key: 'home',
        path: '/home',
        component: lazy(() => import('@/views/pica/CrmDashboard')),
        authority: [],
    },
    {
        key: 'dashboard-crm',
        path: '/dashboard-crm',
        component: lazy(() => import('@/views/pica/CrmDashboard')),
        authority: [],
    },
    {
        key: 'dashboard-projects',
        path: '/dashboard-projects',
        component: lazy(() => import('@/views/pica/ProjectsDashboard')),
        authority: [],
    },
    {
        key: 'invoices',
        path: '/invoices',
        component: lazy(() => import('@/views/crm/Invoices')),
        authority: [],
    },
    {
        key: 'invoice-detail',
        path: '/invoice/:id',
        component: lazy(() => import('@/views/crm/InvoiceDetail')),
        authority: [],
    },
    {
        key: 'invoices-detail-alt',
        path: '/invoices/:id',
        component: lazy(() => import('@/views/crm/InvoiceDetail')),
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
        key: 'project-detail',
        path: '/projects/:id',
        component: lazy(() => import('@/views/crm/ProjectDetail')),
        authority: [],
    },
    {
        key: 'documents',
        path: '/documents',
        component: lazy(() => import('@/views/crm/Documents')),
        authority: [],
    },
    {
        key: 'files',
        path: '/files',
        component: lazy(() => import('@/views/crm/FileManager')),
        authority: [],
    },
    {
        key: 'hosting',
        path: '/hosting',
        component: lazy(() => import('@/views/crm/Hosting')),
        authority: [],
    },
    {
        key: 'currencies',
        path: '/currencies',
        component: lazy(() => import('@/views/crm/Currencies')),
        authority: [],
    },
    {
        key: 'settings',
        path: '/settings',
        component: lazy(() => import('@/views/crm/Settings')),
        authority: [],
    },
    {
        key: 'profile',
        path: '/profile',
        component: lazy(() => import('@/views/crm/Profile')),
        authority: [],
    },
    ...othersRoute,
]
