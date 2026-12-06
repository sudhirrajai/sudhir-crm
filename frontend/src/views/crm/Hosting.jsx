import { useState, useEffect, useMemo } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetHostingSubscriptions,
    apiCreateHostingSubscription,
    apiUpdateHostingSubscription,
    apiDeleteHostingSubscription,
    apiGenerateHostingInvoice,
    apiRenewHostingSubscription,
    apiGetServers,
    apiCreateServer,
    apiUpdateServer,
    apiDeleteServer,
    apiGetClients,
    apiGetCurrencies,
} from '@/services/CrmService'

const BILLING_CYCLES = [
    { value: 'monthly', label: 'Monthly' },
    { value: 'quarterly', label: 'Quarterly (3 Mo)' },
    { value: 'semi_annual', label: 'Semi-Annual (6 Mo)' },
    { value: 'annual', label: 'Annual (1 Year)' },
]

const PROVIDERS = ['Hetzner', 'DigitalOcean', 'AWS', 'Linode', 'OVHcloud', 'Vultr', 'Google Cloud', 'Custom']

const Hosting = () => {
    const [subscriptions, setSubscriptions] = useState([])
    const [servers, setServers] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [metrics, setMetrics] = useState(null)
    const [loading, setLoading] = useState(true)

    // Active View Tab: 'subscriptions' | 'margin_dashboard'
    const [activeTab, setActiveTab] = useState('subscriptions')

    // Filters
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [searchFilter, setSearchFilter] = useState('')

    // Subscription Modal
    const [subDialogOpen, setSubDialogOpen] = useState(false)
    const [editingSub, setEditingSub] = useState(null)
    const [subSubmitting, setSubSubmitting] = useState(false)
    const [subForm, setSubForm] = useState({
        client_id: '',
        server_id: '',
        service_name: 'Managed Cloud VPS & Web Stack',
        domain_name: '',
        billing_cycle: 'monthly',
        client_price: 25,
        provider_cost: 0,
        currency_code: 'USD',
        renewal_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        status: 'active',
        auto_invoice: true,
        notes: '',
    })

    // Server Node Modal
    const [serverDialogOpen, setServerDialogOpen] = useState(false)
    const [editingServer, setEditingServer] = useState(null)
    const [serverSubmitting, setServerSubmitting] = useState(false)
    const [serverForm, setServerForm] = useState({
        name: '',
        provider: 'Hetzner',
        ip_address: '',
        location: 'Falkenstein, DE',
        monthly_cost: 12,
        currency_code: 'EUR',
        status: 'running',
        purchase_date: new Date().toISOString().split('T')[0],
        expiry_date: '',
        specs: '4 vCPU, 8GB RAM, 160GB NVMe',
        notes: '',
    })

    const fetchAllData = async () => {
        try {
            setLoading(true)
            const [subsResp, srvsResp, clientsResp, currResp] = await Promise.all([
                apiGetHostingSubscriptions(),
                apiGetServers(),
                apiGetClients(),
                apiGetCurrencies(),
            ])

            if (subsResp) {
                setSubscriptions(Array.isArray(subsResp) ? subsResp : (subsResp.subscriptions || []))
                setMetrics(subsResp.metrics || null)
            }
            setServers(Array.isArray(srvsResp) ? srvsResp : (srvsResp?.servers || []))
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
            setCurrencies(Array.isArray(currResp) ? currResp : (currResp?.currencies || []))
        } catch (err) {
            console.error('Failed to load hosting data', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAllData()
    }, [])

    const handleOpenCreateSub = () => {
        setEditingSub(null)
        const firstClient = Array.isArray(clients) && clients.length > 0 ? clients[0] : null
        const firstServer = Array.isArray(servers) && servers.length > 0 ? servers[0] : null
        setSubForm({
            client_id: firstClient?.id || '',
            server_id: firstServer?.id || '',
            service_name: 'Managed Cloud VPS & Web Stack',
            domain_name: '',
            billing_cycle: 'monthly',
            client_price: 25,
            provider_cost: 0,
            currency_code: firstClient?.currency_code || 'USD',
            renewal_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
            status: 'active',
            auto_invoice: true,
            notes: '',
        })
        setSubDialogOpen(true)
    }

    const handleOpenEditSub = (sub) => {
        setEditingSub(sub)
        setSubForm({
            client_id: sub.client_id || '',
            server_id: sub.server_id || '',
            service_name: sub.service_name || '',
            domain_name: sub.domain_name || '',
            billing_cycle: sub.billing_cycle || 'monthly',
            client_price: sub.client_price || sub.price_charged || 0,
            provider_cost: sub.provider_cost || 0,
            currency_code: sub.currency_code || 'USD',
            renewal_date: sub.renewal_date ? sub.renewal_date.split('T')[0] : (sub.next_due_date ? sub.next_due_date.split('T')[0] : ''),
            status: sub.status || 'active',
            auto_invoice: sub.auto_invoice ?? true,
            notes: sub.notes || '',
        })
        setSubDialogOpen(true)
    }

    const handleSaveSub = async (e) => {
        e.preventDefault()
        try {
            setSubSubmitting(true)
            const payload = {
                client_id: subForm.client_id,
                server_id: subForm.server_id ? subForm.server_id : null,
                service_name: subForm.service_name,
                domain_name: subForm.domain_name || null,
                billing_cycle: subForm.billing_cycle,
                currency_code: subForm.currency_code,
                client_price: Number(subForm.client_price || subForm.price_charged || 0),
                provider_cost: subForm.provider_cost ? Number(subForm.provider_cost) : null,
                renewal_date: subForm.renewal_date ? subForm.renewal_date.split('T')[0] : null,
                status: subForm.status || 'active',
                auto_invoice: Boolean(subForm.auto_invoice),
                notes: subForm.notes || null,
            }
            if (editingSub) {
                await apiUpdateHostingSubscription(editingSub.id, payload)
            } else {
                await apiCreateHostingSubscription(payload)
            }
            setSubDialogOpen(false)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        } finally {
            setSubSubmitting(false)
        }
    }

    const handleGenerateInvoice = async (subId) => {
        try {
            const resp = await apiGenerateHostingInvoice(subId)
            alert(`Invoice #${resp.invoice?.invoice_number || 'created'} generated successfully!`)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        }
    }

    const handleRenewSub = async (subId) => {
        try {
            await apiRenewHostingSubscription(subId)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        }
    }

    const handleDeleteSub = async (id) => {
        if (!window.confirm('Delete this hosting subscription?')) return
        try {
            await apiDeleteHostingSubscription(id)
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    const handleOpenCreateServer = () => {
        setEditingServer(null)
        setServerForm({
            name: '',
            provider: 'Hetzner',
            ip_address: '',
            location: 'Falkenstein, DE',
            monthly_cost: 12,
            currency_code: 'EUR',
            status: 'running',
            purchase_date: new Date().toISOString().split('T')[0],
            expiry_date: '',
            specs: '4 vCPU, 8GB RAM, 160GB NVMe',
            notes: '',
        })
        setServerDialogOpen(true)
    }

    const handleOpenEditServer = (srv) => {
        setEditingServer(srv)
        setServerForm({
            name: srv.name || '',
            provider: srv.provider || 'Hetzner',
            ip_address: srv.ip_address || '',
            location: srv.location || '',
            monthly_cost: srv.monthly_cost || 0,
            currency_code: srv.currency_code || 'EUR',
            status: srv.status || 'running',
            purchase_date: srv.purchase_date ? String(srv.purchase_date).split('T')[0] : '',
            expiry_date: srv.expiry_date ? String(srv.expiry_date).split('T')[0] : '',
            specs: srv.specs || '',
            notes: srv.notes || '',
        })
        setServerDialogOpen(true)
    }

    const handleSaveServer = async (e) => {
        e.preventDefault()
        try {
            setServerSubmitting(true)
            const payload = {
                name: serverForm.name,
                provider: serverForm.provider,
                ip_address: serverForm.ip_address || null,
                location: serverForm.location || null,
                monthly_cost: Number(serverForm.monthly_cost || 0),
                currency_code: serverForm.currency_code,
                status: serverForm.status || 'running',
                purchase_date: serverForm.purchase_date || null,
                expiry_date: serverForm.expiry_date || null,
                specs: serverForm.specs || null,
                notes: serverForm.notes || null,
            }
            if (editingServer) {
                await apiUpdateServer(editingServer.id, payload)
            } else {
                await apiCreateServer(payload)
            }
            setServerDialogOpen(false)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        } finally {
            setServerSubmitting(false)
        }
    }

    const handleDeleteServer = async (id) => {
        if (!window.confirm('Delete this VPS server node?')) return
        try {
            await apiDeleteServer(id)
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredSubs = useMemo(() => {
        return (Array.isArray(subscriptions) ? subscriptions : []).filter((sub) => {
            const matchesStatus = statusFilter === 'ALL' || sub.status === statusFilter
            const matchesSearch =
                !searchFilter ||
                (sub.domain_name && sub.domain_name.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (sub.service_name && sub.service_name.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (sub.client?.name && sub.client.name.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (sub.client?.company_name && sub.client.company_name.toLowerCase().includes(searchFilter.toLowerCase()))
            return matchesStatus && matchesSearch
        })
    }, [subscriptions, statusFilter, searchFilter])

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>VPS &amp; Server Hosting</h1>
                    <p className="lede">
                        Track Hetzner &amp; DigitalOcean nodes, client shared hosting plans, recurring renewals, and net profit margins.
                    </p>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn" onClick={handleOpenCreateServer}>
                        <svg className="icon" aria-hidden="true"><use href="#i-server"/></svg>
                        Add VPS Server
                    </button>
                    <button type="button" className="btn btn--primary" onClick={handleOpenCreateSub}>
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New subscription
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card card--accent kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Monthly Inflow (INR)</span>
                            <span className="kpi-value">₹{Math.round(metrics?.monthly_revenue_base || metrics?.total_monthly_revenue_inr || 0).toLocaleString()}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">{(Array.isArray(subscriptions) ? subscriptions : []).length} Subscriptions</span>
                        <span className="kpi-note">billed across currencies</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Server Infrastructure Cost</span>
                            <span className="kpi-value">₹{Math.round(metrics?.monthly_cost_base || metrics?.total_monthly_cost_inr || 0).toLocaleString()}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-server"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-down">{(Array.isArray(servers) ? servers : []).length} Nodes</span>
                        <span className="kpi-note">Hetzner / DO hardware expense</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Net Monthly Profit</span>
                            <span className="kpi-value" style={{ color: 'var(--chart-ink)' }}>
                                ₹{Math.round(metrics?.monthly_net_profit_base || metrics?.net_monthly_profit_inr || 0).toLocaleString()}
                            </span>
                        </div>
                        <span className="badge badge--yellow" style={{ fontSize: '1rem', padding: '0.2rem 0.6rem' }}>
                            {metrics?.profit_margin_pct ?? metrics?.profit_margin_percent ?? 0}%
                        </span>
                    </div>
                    <div className="kpi-foot">
                        <span className="status is-good">Healthy Margin</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Renewals Due (30 Days)</span>
                            <span className="kpi-value">{metrics?.expiring_soon_count ?? metrics?.renewals_due_soon ?? 0}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-calendar"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="kpi-note">Automated invoice generation</span>
                    </div>
                </section>
            </div>

            {/* View Tabs */}
            <div className="row gap-2 mt-6 mb-3">
                <div className="chips">
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={activeTab === 'subscriptions'}
                        onClick={() => setActiveTab('subscriptions')}
                    >
                        🌐 Client Subscriptions ({(Array.isArray(subscriptions) ? subscriptions : []).length})
                    </button>
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={activeTab === 'margin_dashboard'}
                        onClick={() => setActiveTab('margin_dashboard')}
                    >
                        🖥️ Server Nodes &amp; Margins ({(Array.isArray(servers) ? servers : []).length})
                    </button>
                </div>
            </div>

            {/* TAB 1: Subscriptions Table */}
            {activeTab === 'subscriptions' && (
                <section className="card">
                    <div className="toolbar">
                        <label className="search">
                            <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                            <span className="sr-only">Search subscriptions</span>
                            <input
                                type="search"
                                placeholder="Search by domain, service or client…"
                                value={searchFilter}
                                onChange={(e) => setSearchFilter(e.target.value)}
                            />
                        </label>

                        <div className="chips" role="group">
                            <button
                                type="button"
                                className="chip"
                                aria-pressed={statusFilter === 'ALL'}
                                onClick={() => setStatusFilter('ALL')}
                            >
                                All Statuses
                            </button>
                            <button
                                type="button"
                                className="chip"
                                aria-pressed={statusFilter === 'active'}
                                onClick={() => setStatusFilter('active')}
                            >
                                Active
                            </button>
                            <button
                                type="button"
                                className="chip"
                                aria-pressed={statusFilter === 'past_due'}
                                onClick={() => setStatusFilter('past_due')}
                            >
                                Past Due
                            </button>
                        </div>

                        <span className="toolbar-end t-sm t-3">
                            <span className="num">{filteredSubs.length}</span> subscriptions
                        </span>
                    </div>

                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Service / Domain</th>
                                    <th>Client</th>
                                    <th>Server Node</th>
                                    <th>Cycle</th>
                                    <th className="num">Price Charged</th>
                                    <th>Next Due</th>
                                    <th>Status</th>
                                    <th className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSubs.map((sub) => (
                                    <tr key={sub.id}>
                                        <td>
                                            <span className="who">
                                                <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-globe"/></svg></span>
                                                <span>
                                                    <strong>{sub.domain_name || sub.service_name}</strong>
                                                    <small className="t-3">{(sub.plan_type || 'VPS').toUpperCase()} · {sub.service_name}</small>
                                                </span>
                                            </span>
                                        </td>
                                        <td>
                                            <div>
                                                <span className="t-sm d-block">{sub.client?.company_name || sub.client?.name || '-'}</span>
                                                <small className="t-3">{sub.client?.email || ''}</small>
                                            </div>
                                        </td>
                                        <td>
                                            {sub.server ? (
                                                <span className="badge">🖥️ {sub.server.name}</span>
                                            ) : (
                                                <span className="t-3 t-xs">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="t-sm capitalize">{sub.billing_cycle}</td>
                                        <td className="num fw-6">
                                            {sub.currency_code} {Number(sub.client_price || sub.price_charged || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="mono t-xs">
                                            {sub.renewal_date || sub.next_due_date ? new Date(sub.renewal_date || sub.next_due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                                        </td>
                                        <td>
                                            <span className={`status ${sub.status === 'active' ? 'is-good' : sub.status === 'expiring_soon' ? 'is-wait' : 'is-alert'}`}>
                                                {sub.status}
                                            </span>
                                        </td>
                                        <td className="ta-r">
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Subscription"
                                                    onClick={() => handleOpenEditSub(sub)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    title="Generate Invoice Now"
                                                    onClick={() => handleGenerateInvoice(sub.id)}
                                                >
                                                    Invoice
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    title="Renew One Cycle"
                                                    onClick={() => handleRenewSub(sub.id)}
                                                >
                                                    Renew
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Delete"
                                                    onClick={() => handleDeleteSub(sub.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* TAB 2: Server Nodes & Margin Breakdown */}
            {activeTab === 'margin_dashboard' && (
                <section className="card">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">VPS Server Infrastructure &amp; Margins</h2>
                            <p className="card-sub">Server hardware expenses vs hosting revenue generated</p>
                        </div>
                    </div>

                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Server Node</th>
                                    <th>Provider / Location</th>
                                    <th>Specs</th>
                                    <th>Purchase / Expiry</th>
                                    <th className="num">Server Cost / Mo</th>
                                    <th className="num">Hosted Subscriptions</th>
                                    <th className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(Array.isArray(servers) ? servers : []).map((srv) => (
                                    <tr key={srv.id}>
                                        <td>
                                            <span className="who">
                                                <span className="avatar avatar--sm avatar--ink">🖥️</span>
                                                <span>
                                                    <strong>{srv.name}</strong>
                                                    <small className="mono t-3">{srv.ip_address || 'No IP'}</small>
                                                </span>
                                            </span>
                                        </td>
                                        <td>
                                            <span className="badge badge--yellow">{srv.provider}</span>
                                            <span className="t-xs t-3 d-block mt-1">{srv.location}</span>
                                        </td>
                                        <td className="t-xs">{srv.specs || '-'}</td>
                                        <td className="mono t-xs">
                                            <div>Bought: {srv.purchase_date ? new Date(srv.purchase_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</div>
                                            <div className="t-3">Exp: {srv.expiry_date ? new Date(srv.expiry_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</div>
                                        </td>
                                        <td className="num fw-6" style={{ color: 'var(--pink)' }}>
                                            {srv.currency_code} {Number(srv.monthly_cost).toFixed(2)}
                                        </td>
                                        <td className="num">
                                            <span className="badge">{srv.subscriptions_count || (Array.isArray(srv.subscriptions) ? srv.subscriptions.length : 0)} Clients</span>
                                        </td>
                                        <td className="ta-r">
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Server Node"
                                                    onClick={() => handleOpenEditServer(srv)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Delete Server Node"
                                                    onClick={() => handleDeleteServer(srv.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* Subscription Modal */}
            {subDialogOpen && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 100,
                        display: 'grid',
                        placeItems: 'center',
                        padding: 'var(--s-4)',
                    }}
                >
                    <div className="modal modal--wide" style={{ display: 'block', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}>
                        <form onSubmit={handleSaveSub}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingSub ? 'Edit Hosting Subscription' : 'New Hosting Subscription'}</h2>
                                    <p>Bill clients for VPS slices, shared hosting, maintenance, or domains.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setSubDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field">
                                    <label className="label">Client *</label>
                                    <PicaSelect
                                        value={subForm.client_id}
                                        onChange={(e) => setSubForm({ ...subForm, client_id: e.target.value })}
                                        options={[
                                            { value: '', label: '-- Select Client --' },
                                            ...(Array.isArray(clients) ? clients : []).map((c) => ({
                                                value: c.id,
                                                label: `${c.company_name || c.name} (${c.currency_code})`,
                                            })),
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Hosted on Server Node</label>
                                    <PicaSelect
                                        value={subForm.server_id}
                                        onChange={(e) => setSubForm({ ...subForm, server_id: e.target.value })}
                                        options={[
                                            { value: '', label: '-- Standalone / External --' },
                                            ...(Array.isArray(servers) ? servers : []).map((s) => ({
                                                value: s.id,
                                                label: `${s.name} (${s.provider})`,
                                            })),
                                        ]}
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Service Name *</label>
                                    <input
                                        className="control"
                                        required
                                        value={subForm.service_name}
                                        onChange={(e) => setSubForm({ ...subForm, service_name: e.target.value })}
                                        placeholder="e.g. Managed VPS Cloud Server or Shared WordPress Hosting"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Domain Name (Optional)</label>
                                    <input
                                        className="control"
                                        value={subForm.domain_name}
                                        onChange={(e) => setSubForm({ ...subForm, domain_name: e.target.value })}
                                        placeholder="e.g. example.com"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Billing Cycle</label>
                                    <PicaSelect
                                        value={subForm.billing_cycle}
                                        onChange={(e) => setSubForm({ ...subForm, billing_cycle: e.target.value })}
                                        options={BILLING_CYCLES}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Price Charged to Client *</label>
                                    <div className="input-group">
                                        <span className="affix">{subForm.currency_code}</span>
                                        <input
                                            className="control"
                                            type="number"
                                            step="any"
                                            required
                                            value={subForm.client_price ?? subForm.price_charged ?? ''}
                                            onChange={(e) => setSubForm({ ...subForm, client_price: e.target.value, price_charged: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="field">
                                    <label className="label">Billing Currency *</label>
                                    <PicaSelect
                                        value={subForm.currency_code}
                                        onChange={(e) => setSubForm({ ...subForm, currency_code: e.target.value })}
                                        options={(Array.isArray(currencies) ? currencies : []).map((curr) => ({
                                            value: curr.code,
                                            label: `${curr.code} (${curr.symbol})`,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Renewal / Next Due Date *</label>
                                    <input
                                        className="control"
                                        type="date"
                                        required
                                        value={subForm.renewal_date ? subForm.renewal_date.split('T')[0] : (subForm.next_due_date ? subForm.next_due_date.split('T')[0] : '')}
                                        onChange={(e) => setSubForm({ ...subForm, renewal_date: e.target.value, next_due_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={subForm.status}
                                        onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}
                                        options={[
                                            { value: 'active', label: 'Active' },
                                            { value: 'expiring_soon', label: 'Expiring Soon' },
                                            { value: 'expired', label: 'Expired' },
                                            { value: 'suspended', label: 'Suspended' },
                                        ]}
                                    />
                                </div>
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setSubDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={subSubmitting}>
                                    {subSubmitting ? 'Saving…' : editingSub ? 'Update Subscription' : 'Save Subscription'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Server Node Modal */}
            {serverDialogOpen && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 100,
                        display: 'grid',
                        placeItems: 'center',
                        padding: 'var(--s-4)',
                    }}
                >
                    <div className="modal" style={{ display: 'block', margin: 0 }}>
                        <form onSubmit={handleSaveServer}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingServer ? 'Edit VPS Server Node' : 'Add VPS Server Node'}</h2>
                                    <p>Track hardware cost from Hetzner, DO, or AWS.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setServerDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field">
                                    <label className="label">Server Nickname *</label>
                                    <input
                                        className="control"
                                        required
                                        value={serverForm.name}
                                        onChange={(e) => setServerForm({ ...serverForm, name: e.target.value })}
                                        placeholder="e.g. Hetzner-NVMe-01"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Cloud Provider *</label>
                                    <PicaSelect
                                        value={serverForm.provider}
                                        onChange={(e) => setServerForm({ ...serverForm, provider: e.target.value })}
                                        options={PROVIDERS.map((p) => ({ value: p, label: p }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Server Monthly Cost *</label>
                                    <input
                                        className="control"
                                        type="number"
                                        step="any"
                                        required
                                        value={serverForm.monthly_cost}
                                        onChange={(e) => setServerForm({ ...serverForm, monthly_cost: e.target.value })}
                                        placeholder="12.00"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Currency *</label>
                                    <PicaSelect
                                        value={serverForm.currency_code}
                                        onChange={(e) => setServerForm({ ...serverForm, currency_code: e.target.value })}
                                        options={(Array.isArray(currencies) ? currencies : []).map((curr) => ({
                                            value: curr.code,
                                            label: `${curr.code} (${curr.symbol})`,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">IP Address</label>
                                    <input
                                        className="control"
                                        value={serverForm.ip_address}
                                        onChange={(e) => setServerForm({ ...serverForm, ip_address: e.target.value })}
                                        placeholder="e.g. 94.229.208.66"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={serverForm.status}
                                        onChange={(e) => setServerForm({ ...serverForm, status: e.target.value })}
                                        options={[
                                            { value: 'running', label: 'Running' },
                                            { value: 'maintenance', label: 'Maintenance' },
                                            { value: 'offline', label: 'Offline' },
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Purchase Date</label>
                                    <input
                                        type="date"
                                        className="control"
                                        value={serverForm.purchase_date}
                                        onChange={(e) => setServerForm({ ...serverForm, purchase_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Expiry / Renewal Date</label>
                                    <input
                                        type="date"
                                        className="control"
                                        value={serverForm.expiry_date}
                                        onChange={(e) => setServerForm({ ...serverForm, expiry_date: e.target.value })}
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Specs</label>
                                    <input
                                        className="control"
                                        value={serverForm.specs}
                                        onChange={(e) => setServerForm({ ...serverForm, specs: e.target.value })}
                                        placeholder="e.g. 4 vCPU, 8GB RAM, 160GB NVMe"
                                    />
                                </div>
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setServerDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={serverSubmitting}>
                                    {serverSubmitting ? 'Saving…' : editingServer ? 'Update Server Node' : 'Save Server Node'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Hosting