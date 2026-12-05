import { useState, useEffect, useMemo } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetClients,
    apiGetCurrencies,
    apiCreateClient,
    apiUpdateClient,
    apiDeleteClient,
} from '@/services/CrmService'

const Clients = () => {
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [selectedCurrency, setSelectedCurrency] = useState('ALL')
    const [selectedStatus, setSelectedStatus] = useState('ALL')

    // Modal state
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingClient, setEditingClient] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        company_name: '',
        email: '',
        phone: '',
        currency_code: 'USD',
        address: '',
        city: '',
        country: '',
        tax_id: '',
        payment_terms: 'Net 15',
        status: 'active',
        notes: '',
        portal_enabled: false,
        portal_password: '',
    })

    const fetchClients = async () => {
        try {
            setLoading(true)
            const [clientResp, currResp] = await Promise.all([
                apiGetClients({ search: search || undefined }),
                apiGetCurrencies(),
            ])
            setClients(Array.isArray(clientResp) ? clientResp : (clientResp?.clients || clientResp?.data || []))
            setCurrencies(Array.isArray(currResp) ? currResp : (currResp?.currencies || []))
        } catch (err) {
            console.error('Failed to fetch clients', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchClients()
    }, [])

    const handleOpenCreate = () => {
        setEditingClient(null)
        setFormData({
            name: '',
            company_name: '',
            email: '',
            phone: '',
            currency_code: 'USD',
            address: '',
            city: '',
            country: '',
            tax_id: '',
            payment_terms: 'Net 15',
            status: 'active',
            notes: '',
            portal_enabled: false,
            portal_password: '',
        })
        setDialogOpen(true)
    }

    const handleOpenEdit = (client) => {
        setEditingClient(client)
        setFormData({
            name: client.name || '',
            company_name: client.company_name || '',
            email: client.email || '',
            phone: client.phone || '',
            currency_code: client.currency_code || 'USD',
            address: client.address || '',
            city: client.city || '',
            country: client.country || '',
            tax_id: client.tax_id || '',
            payment_terms: client.payment_terms || 'Net 15',
            status: client.status || 'active',
            notes: client.notes || '',
            portal_enabled: !!client.portal_enabled,
            portal_password: '',
        })
        setDialogOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            const payload = {
                name: formData.name,
                company_name: formData.company_name || null,
                email: formData.email,
                phone: formData.phone || null,
                currency_code: formData.currency_code || 'USD',
                address: formData.address || null,
                city: formData.city || null,
                country: formData.country || null,
                tax_id: formData.tax_id || null,
                payment_terms: formData.payment_terms || 'Net 15',
                status: formData.status || 'active',
                notes: formData.notes || null,
                portal_enabled: !!formData.portal_enabled,
                ...(formData.portal_password ? { portal_password: formData.portal_password } : {}),
            }
            if (editingClient) {
                await apiUpdateClient(editingClient.id, payload)
            } else {
                await apiCreateClient(payload)
            }
            setDialogOpen(false)
            fetchClients()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to save client')
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this client?')) return
        try {
            await apiDeleteClient(id)
            fetchClients()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredClients = useMemo(() => {
        return (Array.isArray(clients) ? clients : []).filter((c) => {
            const matchesSearch =
                !search ||
                (c.name && c.name.toLowerCase().includes(search.toLowerCase())) ||
                (c.company_name && c.company_name.toLowerCase().includes(search.toLowerCase())) ||
                (c.email && c.email.toLowerCase().includes(search.toLowerCase()))
            const matchesCurrency = selectedCurrency === 'ALL' || c.currency_code === selectedCurrency
            const matchesStatus = selectedStatus === 'ALL' || c.status === selectedStatus
            return matchesSearch && matchesCurrency && matchesStatus
        })
    }, [clients, search, selectedCurrency, selectedStatus])

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Clients</h1>
                    <p className="lede">
                        {clients.length} accounts · client billing currency, outstanding invoices, and projects.
                    </p>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn btn--primary" onClick={handleOpenCreate}>
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New client
                    </button>
                </div>
            </div>

            {/* Pica Toolbar */}
            <div className="toolbar">
                <label className="search">
                    <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                    <span className="sr-only">Search clients</span>
                    <input
                        type="search"
                        placeholder="Search clients…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </label>

                <div className="chips" role="group" aria-label="Filter by currency">
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={selectedCurrency === 'ALL'}
                        onClick={() => setSelectedCurrency('ALL')}
                    >
                        All Currencies
                    </button>
                    {(Array.isArray(currencies) ? currencies : []).map((curr) => (
                        <button
                            key={curr.code}
                            type="button"
                            className="chip"
                            aria-pressed={selectedCurrency === curr.code}
                            onClick={() => setSelectedCurrency(curr.code)}
                        >
                            {curr.code}
                        </button>
                    ))}
                </div>

                <span className="toolbar-end t-sm t-3">
                    <span className="num">{filteredClients.length}</span> clients
                </span>
            </div>

            {/* Pica Clients Table Card */}
            <div className="card">
                {loading && clients.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                        <p className="t-sm t-3">Loading clients…</p>
                    </div>
                ) : filteredClients.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No clients match the selected criteria.</p>
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Client / Company</th>
                                    <th scope="col">Contact</th>
                                    <th scope="col">Currency</th>
                                    <th scope="col">Payment Terms</th>
                                    <th scope="col" className="num">Outstanding</th>
                                    <th scope="col">Status</th>
                                    <th scope="col" className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredClients.map((client) => {
                                    const initials = (client.company_name || client.name || 'CL')
                                        .substring(0, 2)
                                        .toUpperCase()

                                    return (
                                        <tr key={client.id}>
                                            <td>
                                                <span className="who">
                                                    <span className="avatar avatar--sm avatar--ink">{initials}</span>
                                                    <span>
                                                        <strong>{client.company_name || client.name}</strong>
                                                        <small className="t-3">{client.name}</small>
                                                    </span>
                                                </span>
                                            </td>
                                            <td>
                                                <div>
                                                    <span className="t-sm d-block">{client.email || '-'}</span>
                                                    <small className="t-3">{client.phone || ''}</small>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="badge badge--yellow">{client.currency_code}</span>
                                            </td>
                                            <td className="t-sm">{client.payment_terms || 'Net 15'}</td>
                                            <td className="num">
                                                {client.currency_code} {Number(client.outstanding || 0).toLocaleString()}
                                            </td>
                                            <td>
                                                <span className={`status ${client.status === 'active' ? 'is-good' : 'is-alert'}`}>
                                                    {client.status || 'active'}
                                                </span>
                                                {client.portal_enabled && (
                                                    <span className="badge ml-1" title="Client Portal Login Enabled">
                                                        Portal
                                                    </span>
                                                )}
                                            </td>
                                            <td className="ta-r">
                                                <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Edit Client"
                                                        onClick={() => handleOpenEdit(client)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Delete Client"
                                                        onClick={() => handleDelete(client.id)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Pica Native Client Modal */}
            {dialogOpen && (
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
                        <form onSubmit={handleSave}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingClient ? 'Edit Client Record' : 'New Client Record'}</h2>
                                    <p>Primary contact details, billing currency, and terms.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    <span className="sr-only">Close</span>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field">
                                    <label className="label">Company / Brand Name *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.company_name}
                                        onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                                        placeholder="e.g. Acme Studio LLC"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Contact Person *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. Sarah Miller"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Email Address *</label>
                                    <input
                                        className="control"
                                        type="email"
                                        required
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="client@example.com"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Phone / WhatsApp</label>
                                    <input
                                        className="control"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="+1 555-0199"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Billing Currency *</label>
                                    <PicaSelect
                                        value={formData.currency_code}
                                        onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                        options={(Array.isArray(currencies) ? currencies : []).map((curr) => ({
                                            value: curr.code,
                                            label: `${curr.code} (${curr.symbol}) - ${curr.name}`,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Payment Terms</label>
                                    <PicaSelect
                                        value={formData.payment_terms}
                                        onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                                        options={[
                                            { value: 'Due on Receipt', label: 'Due on Receipt' },
                                            { value: 'Net 7', label: 'Net 7 Days' },
                                            { value: 'Net 15', label: 'Net 15 Days' },
                                            { value: 'Net 30', label: 'Net 30 Days' },
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Country / Location</label>
                                    <input
                                        className="control"
                                        value={formData.country}
                                        onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                        placeholder="e.g. United States or India"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Tax / GST / VAT ID</label>
                                    <input
                                        className="control"
                                        value={formData.tax_id}
                                        onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                                        placeholder="Optional tax number"
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Notes / Project Retainer Terms</label>
                                    <textarea
                                        className="control"
                                        rows="3"
                                        value={formData.notes}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                        placeholder="Client preferences, payment preferences, or special rates…"
                                    />
                                </div>

                                <div className="field full inset" style={{ padding: 'var(--s-3) var(--s-4)' }}>
                                    <div className="row between mb-2">
                                        <strong className="t-sm">Client Portal Access</strong>
                                        <button
                                            type="button"
                                            className="btn btn--sm"
                                            onClick={() => {
                                                const url = `${window.location.origin}/client-portal/login`
                                                if (navigator.clipboard?.writeText) {
                                                    navigator.clipboard.writeText(url)
                                                } else {
                                                    window.prompt('Client Portal URL:', url)
                                                }
                                            }}
                                        >
                                            Copy Portal URL
                                        </button>
                                    </div>
                                    <label className="row gap-2 mb-3" style={{ cursor: 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            checked={!!formData.portal_enabled}
                                            onChange={(e) => setFormData({ ...formData, portal_enabled: e.target.checked })}
                                        />
                                        <span className="t-sm">Allow this client to sign in to the Client Portal</span>
                                    </label>
                                    {formData.portal_enabled && (
                                        <div className="field">
                                            <label className="label">
                                                Portal Password {editingClient?.has_portal_password ? '(leave blank to keep existing)' : '*'}
                                            </label>
                                            <div className="row gap-2">
                                                <input
                                                    type="text"
                                                    className="control grow"
                                                    required={formData.portal_enabled && !editingClient?.has_portal_password}
                                                    minLength={6}
                                                    value={formData.portal_password}
                                                    onChange={(e) => setFormData({ ...formData, portal_password: e.target.value })}
                                                    placeholder={editingClient?.has_portal_password ? 'Enter new password to reset...' : 'Set portal password (min 6 chars)'}
                                                />
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    onClick={() => {
                                                        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
                                                        let pwd = ''
                                                        for (let i = 0; i < 10; i++) pwd += chars[Math.floor(Math.random() * chars.length)]
                                                        setFormData({ ...formData, portal_password: pwd })
                                                    }}
                                                >
                                                    Generate
                                                </button>
                                            </div>
                                            <small className="t-xs t-3 d-block mt-1">
                                                Login URL: {window.location.origin}/client-portal/login · Email: {formData.email || 'client email'}
                                            </small>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="form-actions">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn--primary"
                                    disabled={submitting}
                                >
                                    {submitting ? 'Saving…' : editingClient ? 'Update Client' : 'Create Client'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Clients