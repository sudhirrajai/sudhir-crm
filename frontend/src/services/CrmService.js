import ApiService from './ApiService'

export async function apiGetDashboard() {
    return ApiService.fetchDataWithAxios({
        url: '/dashboard',
        method: 'get',
    })
}

export async function apiGetCurrencies() {
    const res = await ApiService.fetchDataWithAxios({
        url: '/currencies',
        method: 'get',
    })
    const list = Array.isArray(res) ? res : (res?.currencies || [])
    list.currencies = list
    list.base_currency = res?.base_currency || list.find((c) => c.is_default) || list[0]
    return list
}

export async function apiCreateCurrency(data) {
    return ApiService.fetchDataWithAxios({
        url: '/currencies',
        method: 'post',
        data,
    })
}

export async function apiUpdateCurrency(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/currencies/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteCurrency(id) {
    return ApiService.fetchDataWithAxios({
        url: `/currencies/${id}`,
        method: 'delete',
    })
}

export async function apiSetDefaultCurrency(id) {
    return ApiService.fetchDataWithAxios({
        url: `/currencies/${id}/set-default`,
        method: 'post',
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

export async function apiGetProjectTimeLogs(projectId, params) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/time-logs`,
        method: 'get',
        params,
    })
}

export async function apiCreateProjectTimeLog(projectId, data) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/time-logs`,
        method: 'post',
        data,
    })
}

export async function apiUpdateTimeLog(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/time-logs/${id}`,
        method: 'put',
        data,
    })
}

export async function apiPauseTimeLog(id) {
    return ApiService.fetchDataWithAxios({
        url: `/time-logs/${id}/pause`,
        method: 'post',
    })
}

export async function apiResumeTimeLog(id) {
    return ApiService.fetchDataWithAxios({
        url: `/time-logs/${id}/resume`,
        method: 'post',
    })
}

export async function apiStopTimeLog(id) {
    return ApiService.fetchDataWithAxios({
        url: `/time-logs/${id}/stop`,
        method: 'post',
    })
}

export async function apiDeleteTimeLog(id) {
    return ApiService.fetchDataWithAxios({
        url: `/time-logs/${id}`,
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

export async function apiShareInvoice(id) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${id}/share`,
        method: 'post',
    })
}

export async function apiGetPublicInvoice(token) {
    return ApiService.fetchDataWithAxios({
        url: `/public/invoices/${token}`,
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

export async function apiRecordInvoicePayment(invoiceId, data) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${invoiceId}/payments`,
        method: 'post',
        data,
    })
}

export async function apiDeleteInvoicePayment(invoiceId, paymentId) {
    return ApiService.fetchDataWithAxios({
        url: `/invoices/${invoiceId}/payments/${paymentId}`,
        method: 'delete',
    })
}

// VPS & Hosting Subscriptions Tracker
export async function apiGetHostingSubscriptions(params) {
    return ApiService.fetchDataWithAxios({
        url: '/hosting-subscriptions',
        method: 'get',
        params,
    })
}

export async function apiCreateHostingSubscription(data) {
    return ApiService.fetchDataWithAxios({
        url: '/hosting-subscriptions',
        method: 'post',
        data,
    })
}

export async function apiUpdateHostingSubscription(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/hosting-subscriptions/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteHostingSubscription(id) {
    return ApiService.fetchDataWithAxios({
        url: `/hosting-subscriptions/${id}`,
        method: 'delete',
    })
}

export async function apiGenerateHostingInvoice(id) {
    return ApiService.fetchDataWithAxios({
        url: `/hosting-subscriptions/${id}/generate-invoice`,
        method: 'post',
    })
}

export async function apiRenewHostingSubscription(id) {
    return ApiService.fetchDataWithAxios({
        url: `/hosting-subscriptions/${id}/renew`,
        method: 'post',
    })
}

// Server & VPS Infrastructure Nodes
export async function apiGetServers() {
    return ApiService.fetchDataWithAxios({
        url: '/servers',
        method: 'get',
    })
}

export async function apiCreateServer(data) {
    return ApiService.fetchDataWithAxios({
        url: '/servers',
        method: 'post',
        data,
    })
}

export async function apiUpdateServer(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/servers/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteServer(id) {
    return ApiService.fetchDataWithAxios({
        url: `/servers/${id}`,
        method: 'delete',
    })
}

// Document & Proposal Creator (BRD, Proposals, SOW, Timelines)
export async function apiGetDocumentTypes() {
    return ApiService.fetchDataWithAxios({
        url: '/documents/types',
        method: 'get',
    })
}

export async function apiCreateDocumentType(data) {
    return ApiService.fetchDataWithAxios({
        url: '/documents/types',
        method: 'post',
        data,
    })
}

export async function apiGetDocuments(params) {
    return ApiService.fetchDataWithAxios({
        url: '/documents',
        method: 'get',
        params,
    })
}

export async function apiGetDocument(id) {
    return ApiService.fetchDataWithAxios({
        url: `/documents/${id}`,
        method: 'get',
    })
}

export async function apiCreateDocument(data) {
    return ApiService.fetchDataWithAxios({
        url: '/documents',
        method: 'post',
        data,
    })
}

export async function apiUpdateDocument(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/documents/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteDocument(id) {
    return ApiService.fetchDataWithAxios({
        url: `/documents/${id}`,
        method: 'delete',
    })
}

export async function apiGetDocumentTemplates() {
    return ApiService.fetchDataWithAxios({
        url: '/documents/templates',
        method: 'get',
    })
}

export async function apiUploadDocumentImage(formData) {
    return ApiService.fetchDataWithAxios({
        url: '/documents/upload-image',
        method: 'post',
        data: formData,
        headers: { 'Content-Type': 'multipart/form-data' },
    })
}

// File & Folder Manager (Project & Client Assets)
export async function apiGetFiles(params) {
    return ApiService.fetchDataWithAxios({
        url: '/files',
        method: 'get',
        params,
    })
}

export async function apiCreateFolder(data) {
    return ApiService.fetchDataWithAxios({
        url: '/files/folders',
        method: 'post',
        data,
    })
}

export async function apiUpdateFolder(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/files/folders/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteFolder(id) {
    return ApiService.fetchDataWithAxios({
        url: `/files/folders/${id}`,
        method: 'delete',
    })
}

export async function apiUploadFile(formData) {
    return ApiService.fetchDataWithAxios({
        url: '/files/upload',
        method: 'post',
        data: formData,
        headers: { 'Content-Type': 'multipart/form-data' },
    })
}

export async function apiUpdateFile(id, data) {
    return ApiService.fetchDataWithAxios({
        url: `/files/${id}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteFile(id) {
    return ApiService.fetchDataWithAxios({
        url: `/files/${id}`,
        method: 'delete',
    })
}

// AI Agent & Studio Settings APIs
export async function apiGetAiSettings() {
    return ApiService.fetchDataWithAxios({
        url: '/settings/ai',
        method: 'get',
    })
}

export async function apiUpdateAiSettings(data) {
    return ApiService.fetchDataWithAxios({
        url: '/settings/ai',
        method: 'post',
        data,
    })
}

export async function apiTestAiConnection(data) {
    return ApiService.fetchDataWithAxios({
        url: '/ai/test-connection',
        method: 'post',
        data,
    })
}

export async function apiGenerateAiDocument(data) {
    return ApiService.fetchDataWithAxios({
        url: '/ai/generate-document',
        method: 'post',
        data,
    })
}

// Project Tracker Integration (tracker.vmcore.in)
export async function apiGetTrackerSettings() {
    return ApiService.fetchDataWithAxios({
        url: '/tracker/settings',
        method: 'get',
    })
}

export async function apiConnectTracker(data) {
    return ApiService.fetchDataWithAxios({
        url: '/tracker/connect',
        method: 'post',
        data,
    })
}

export async function apiSyncAllTracker() {
    return ApiService.fetchDataWithAxios({
        url: '/tracker/sync-all',
        method: 'post',
    })
}

export async function apiGetProjectTrackerBoard(projectId) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/tracker`,
        method: 'get',
    })
}

export async function apiCreateTrackerIssue(projectId, data) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/tracker/issues`,
        method: 'post',
        data,
    })
}

export async function apiUpdateTrackerIssue(projectId, issueId, data) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/tracker/issues/${issueId}`,
        method: 'put',
        data,
    })
}

export async function apiDeleteTrackerIssue(projectId, issueId) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/tracker/issues/${issueId}`,
        method: 'delete',
    })
}

export async function apiGetTrackerComments(issueId) {
    return ApiService.fetchDataWithAxios({
        url: `/tracker/issues/${issueId}/comments`,
        method: 'get',
    })
}

export async function apiAddTrackerComment(issueId, content) {
    return ApiService.fetchDataWithAxios({
        url: `/tracker/issues/${issueId}/comments`,
        method: 'post',
        data: { content },
    })
}

export async function apiDeleteTrackerComment(commentId) {
    return ApiService.fetchDataWithAxios({
        url: `/tracker/comments/${commentId}`,
        method: 'delete',
    })
}

export async function apiUploadTrackerAttachment(formData) {
    return ApiService.fetchDataWithAxios({
        url: '/tracker/upload',
        method: 'post',
        data: formData,
        headers: { 'Content-Type': 'multipart/form-data' },
    })
}

export async function apiShareProjectWarranty(projectId) {
    return ApiService.fetchDataWithAxios({
        url: `/projects/${projectId}/warranty/share`,
        method: 'post',
    })
}
