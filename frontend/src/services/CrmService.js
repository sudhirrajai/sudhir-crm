import ApiService from './ApiService'

export async function apiGetDashboard() {
    return ApiService.fetchDataWithAxios({
        url: '/dashboard',
        method: 'get',
    })
}

export async function apiGetCurrencies() {
    return ApiService.fetchDataWithAxios({
        url: '/currencies',
        method: 'get',
    })
}

export async function apiGetClients(params) {
    return ApiService.fetchDataWithAxios({
        url: '/clients',
        method: 'get',
        params,
    })
}

export async function apiGetClient(id) {
    return ApiService.fetchDataWithAxios({
        url: `/clients/${id}`,
        method: 'get',
    })
}

export async function apiCreateClient(data) {
    return ApiService.fetchDataWithAxios({
        url: '/clients',
        method: 'post',
        data,
    })
}

export async function apiUpdateClient(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/clients/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteClient(id) {
    return ApiService.fetchDataWithAxios({
        url: `/clients/${id}`,
        method: 'delete',
    })
}

export async function apiGetProjects(params) {
    return ApiService.fetchDataWithAxios({
        url: '/projects',
        method: 'get',
        params,
    })
}

export async function apiGetProject(id) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${id}`,
        method: 'get',
    })
}

export async function apiCreateProject(data) {
    return ApiService.fetchDataWithAxios({
        url: '/projects',
        method: 'post',
        data,
    })
}

export async function apiUpdateProject(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteProject(id) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${id}`,
        method: 'delete',
    })
}

export async function apiGetDeals() {
    return ApiService.fetchDataWithAxios({
        url: '/deals',
        method: 'get',
    })
}

export async function apiCreateDeal(data) {
    return ApiService.fetchDataWithAxios({
        url: '/deals',
        method: 'post',
        data,
    })
}

export async function apiUpdateDeal(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/deals/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteDeal(id) {
    return ApiService.fetchDataWithAxios({
        url: `/deals/${id}`,
        method: 'delete',
    })
}

export async function apiGetInvoices(params) {
    return ApiService.fetchDataWithAxios({
        url: '/invoices',
        method: 'get',
        params,
    })
}

export async function apiGetInvoice(id) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${id}`,
        method: 'get',
    })
}

export async function apiCreateInvoice(data) {
    return ApiService.fetchDataWithAxios({
        url: '/invoices',
        method: 'post',
        data,
    })
}

export async function apiUpdateInvoice(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteInvoice(id) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${id}`,
        method: 'delete',
    })
}

export async function apiMarkInvoicePaid(id) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${id}/mark-paid`,
        method: 'post',
    })
}
