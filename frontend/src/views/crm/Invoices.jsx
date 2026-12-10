import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetInvoices,
    apiGetClients,
    apiGetProjects,
    apiGetCurrencies,
    apiCreateInvoice,
    apiUpdateInvoice,
    apiDeleteInvoice,
    apiMarkInvoicePaid,
    apiRecordInvoicePayment,
    apiShareInvoice,
    apiGetProjectTimeLogs,
} from '@/services/CrmService'
import { apiGetProfile } from '@/services/AuthService'
import { PiShareNetworkBold, PiCheckBold } from 'react-icons/pi'

const INVOICE_STATUSES = [
    { key: 'ALL', label: 'All Statuses' },
    { key: 'paid', label: 'Paid', statusCls: 'is-good' },
    { key: 'partial', label: 'Partially Paid', statusCls: 'is-wait' },
    { key: 'sent', label: 'Sent / Pending', statusCls: 'is-wait' },
    { key: 'overdue', label: 'Overdue', statusCls: 'is-alert' },
    { key: 'draft', label: 'Draft', statusCls: 'is-open' },
]

const QUICK_CATEGORY_SUGGESTIONS = [
    'Web & App Development',
    'VPS Cloud Server Hosting',
    'Shared Web Hosting',
    'Monthly Maintenance Retainer',
    'Domain & SSL Management',
    'DevOps & Cloud Architecture',
    'Tech Consulting & Code Audit',
    'API Integration & Automation',
]

const Invoices = () => {
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const [invoices, setInvoices] = useState([])
    const [clients, setClients] = useState([])
    const [projects, setProjects] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [baseCurrency, setBaseCurrency] = useState(null)
    const [loading, setLoading] = useState(true)

    // Filters
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [currencyFilter, setCurrencyFilter] = useState('ALL')
    const [searchFilter, setSearchFilter] = useState('')

    // Modal state for Create / Edit Invoice
    const [createDialogOpen, setCreateDialogOpen] = useState(false)
    const [editingInvoice, setEditingInvoice] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        client_id: '',
        project_id: '',
        category: 'Web & App Development',
        invoice_number: '',
        currency_code: 'USD',
        issue_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        tax_rate: 0,
        discount: 0,
        status: 'sent',
        payment_method: 'Direct Bank Wire / UPI / Stripe',
        notes: 'Thank you for your business. Please remit payment by the due date.',
        time_log_ids: [],
        items: [{ description: '', quantity: 1, unit_price: 0 }],
    })
    const [loadedTimeLogsCount, setLoadedTimeLogsCount] = useState(0)

    // Hourly Rate Helper
    const [showHourlyHelper, setShowHourlyHelper] = useState(false)
    const [hourlyTab, setHourlyTab] = useState('total_hours') // 'total_hours' | 'tasks' | 'date_range'
    const [hourlyRate, setHourlyRate] = useState(50)
    const [totalHoursInput, setTotalHoursInput] = useState(10)
    const [hourlyScope, setHourlyScope] = useState('Deliverables & Software Development')

    // Task-based hours state
    const [taskItems, setTaskItems] = useState([
        { title: 'Core Feature Development', hours: 6 },
        { title: 'API Integration & Testing', hours: 4 },
    ])

    // Date range & daily hours state
    const [rangeStartDate, setRangeStartDate] = useState(
        new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0]
    )
    const [rangeEndDate, setRangeEndDate] = useState(
        new Date().toISOString().split('T')[0]
    )
    const [dailyHours, setDailyHours] = useState(4)
    const [excludeWeekends, setExcludeWeekends] = useState(true)

    // Modal state for View/Print Invoice
    const [previewInvoice, setPreviewInvoice] = useState(null)
    const [copiedShareId, setCopiedShareId] = useState(null)
    const [portalProfile, setPortalProfile] = useState(null)

    // Record Payment / Installment Modal
    const [paymentModalInv, setPaymentModalInv] = useState(null)
    const [paymentSaving, setPaymentSaving] = useState(false)
    const [paymentForm, setPaymentForm] = useState({
        mode: 'percent', // 'percent' | 'amount'
        percentage: '50',
        amount: '',
        label: 'Advance Payment',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'Direct Bank Wire / UPI / Stripe',
        notes: '',
    })

    useEffect(() => {
        apiGetProfile().then((res) => {
            if (res?.profile) setPortalProfile(res.profile)
        }).catch(() => {})
    }, [])

    const handleShareInvoice = async (inv) => {
        try {
            const res = await apiShareInvoice(inv.id)
            const shareUrl = `${window.location.origin}${res.share_path}`
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl)
            } else {
                window.prompt('Copy shareable invoice link:', shareUrl)
            }
            setCopiedShareId(inv.id)
            setTimeout(() => setCopiedShareId(null), 2500)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to generate share link')
        }
    }

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [invResp, clientResp, projResp, currResp] = await Promise.all([
                apiGetInvoices(),
                apiGetClients(),
                apiGetProjects(),
                apiGetCurrencies(),
            ])
            setInvoices(Array.isArray(invResp) ? invResp : (invResp?.invoices || invResp?.data || []))
            setClients(Array.isArray(clientResp) ? clientResp : (clientResp?.clients || clientResp?.data || []))
            setProjects(Array.isArray(projResp) ? projResp : (projResp?.projects || projResp?.data || []))

            if (currResp && currResp.currencies) {
                setCurrencies(currResp.currencies)
                setBaseCurrency(currResp.base_currency)
            } else if (Array.isArray(currResp)) {
                setCurrencies(currResp)
                setBaseCurrency(currResp.find((c) => c.is_default) || currResp[0])
            }
        } catch (err) {
            console.error('Failed to fetch invoices', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleClientChange = (clientId) => {
        const client = clients.find((c) => String(c.id) === String(clientId))
        setFormData((prev) => ({
            ...prev,
            client_id: clientId,
            currency_code: client?.currency_code || prev.currency_code,
            project_id: '',
        }))
    }

    const handleProjectChange = async (projectId) => {
        const project = projects.find((p) => String(p.id) === String(projectId))
        if (project) {
            const isHourly = project.billing_type === 'hourly'
            const rate = parseFloat(project.rate) || 0
            if (rate > 0) setHourlyRate(rate)
            setHourlyScope(`${project.name} - Deliverables`)

            setFormData((prev) => ({
                ...prev,
                client_id: project.client_id || prev.client_id,
                project_id: projectId,
                currency_code: project.currency_code || prev.currency_code,
                category: project.name,
                time_log_ids: [],
            }))
            setLoadedTimeLogsCount(0)

            // Auto-load unbilled time logs for this project (when creating a new invoice)
            if (!editingInvoice) {
                try {
                    const res = await apiGetProjectTimeLogs(project.id, { unbilled: 1 })
                    const logs = res?.time_logs || []
                    if (logs.length > 0) {
                        const logItems = logs.map((l) => {
                            const hrs = Math.max(0.01, Math.round((Number(l.duration_seconds || 0) / 3600) * 100) / 100)
                            const dateStr = l.log_date ? String(l.log_date).split('T')[0] : ''
                            return {
                                description: `${l.task_description}${dateStr ? ` (${dateStr})` : ''}`,
                                quantity: hrs,
                                unit_price: rate,
                            }
                        })
                        setFormData((prev) => ({
                            ...prev,
                            project_id: projectId,
                            time_log_ids: logs.map((l) => l.id),
                            items: logItems,
                        }))
                        setLoadedTimeLogsCount(logs.length)
                        return
                    }
                } catch (err) {
                    console.error('Failed to fetch unbilled time logs', err)
                }
            }

            setFormData((prev) => ({
                ...prev,
                items:
                    prev.items.length === 1 && !prev.items[0].description
                        ? [
                              {
                                  description: isHourly
                                      ? `${project.name} - Hourly Development Tasks`
                                      : `${project.name} - Project Deliverable / Milestone`,
                                  quantity: isHourly ? 10 : 1,
                                  unit_price: rate,
                              },
                          ]
                        : prev.items,
            }))
            if (isHourly) setShowHourlyHelper(true)
        } else {
            setLoadedTimeLogsCount(0)
            setFormData((prev) => ({ ...prev, project_id: '', time_log_ids: [] }))
        }
    }

    // Hourly Calculator Handlers
    const handleApplyTotalHours = () => {
        const rate = parseFloat(hourlyRate) || 0
        const hrs = parseFloat(totalHoursInput) || 0
        const desc = `${hourlyScope || 'Project Work'} (${hrs} hrs @ ${formData.currency_code} ${rate}/hr)`

        setFormData((prev) => ({
            ...prev,
            items: [
                ...prev.items.filter((item) => item.description.trim() !== ''),
                {
                    description: desc,
                    quantity: hrs,
                    unit_price: rate,
                },
            ],
        }))
    }

    const handleApplyTaskHours = () => {
        const rate = parseFloat(hourlyRate) || 0
        const validTasks = taskItems.filter((t) => t.title.trim() && parseFloat(t.hours) > 0)
        if (validTasks.length === 0) return

        const newItems = validTasks.map((t) => ({
            description: `${t.title} (${t.hours} hrs @ ${formData.currency_code} ${rate}/hr)`,
            quantity: parseFloat(t.hours),
            unit_price: rate,
        }))

        setFormData((prev) => ({
            ...prev,
            items: [
                ...prev.items.filter((item) => item.description.trim() !== ''),
                ...newItems,
            ],
        }))
    }

    const calculatedDays = useMemo(() => {
        if (!rangeStartDate || !rangeEndDate) return 0
        const start = new Date(rangeStartDate)
        const end = new Date(rangeEndDate)
        if (start > end) return 0

        let count = 0
        const cur = new Date(start)
        while (cur <= end) {
            const day = cur.getDay()
            if (!excludeWeekends || (day !== 0 && day !== 6)) {
                count++
            }
            cur.setDate(cur.getDate() + 1)
        }
        return count
    }, [rangeStartDate, rangeEndDate, excludeWeekends])

    const calculatedTotalHours = calculatedDays * (parseFloat(dailyHours) || 0)

    const handleApplyDateRangeHours = () => {
        const rate = parseFloat(hourlyRate) || 0
        const desc = `${hourlyScope || 'Project Work'} - Period: ${rangeStartDate} to ${rangeEndDate} (${calculatedDays} days @ ${dailyHours} hrs/day = ${calculatedTotalHours} hrs)`

        setFormData((prev) => ({
            ...prev,
            items: [
                ...prev.items.filter((item) => item.description.trim() !== ''),
                {
                    description: desc,
                    quantity: calculatedTotalHours,
                    unit_price: rate,
                },
            ],
        }))
    }

    // Dynamic line item controls
    const handleAddItem = () => {
        setFormData((prev) => ({
            ...prev,
            items: [
                ...prev.items,
                { description: '', quantity: 1, unit_price: 0 },
            ],
        }))
    }

    const handleRemoveItem = (index) => {
        if (formData.items.length <= 1) return
        setFormData((prev) => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index),
        }))
    }

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items]
        newItems[index][field] = value
        setFormData((prev) => ({ ...prev, items: newItems }))
    }

    // Financial calculations
    const subtotal = formData.items.reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0
        const price = parseFloat(item.unit_price) || 0
        return sum + qty * price
    }, 0)

    const discount = parseFloat(formData.discount) || 0
    const taxRate = parseFloat(formData.tax_rate) || 0
    const taxAmount = Math.round((subtotal - discount) * (taxRate / 100) * 100) / 100
    const totalDue = Math.max(0, subtotal - discount + taxAmount)

    // Base currency conversion calculation
    const baseCode = baseCurrency?.code || 'INR'
    const baseSymbol = baseCurrency?.symbol || '₹'
    const selectedCurrencyObj = currencies.find((c) => c.code === formData.currency_code)
    const currencySymbol = selectedCurrencyObj?.symbol || '$'
    const exchangeRateToBase = selectedCurrencyObj ? parseFloat(selectedCurrencyObj.exchange_rate) : 1.0
    const convertedTotalBase = totalDue * exchangeRateToBase

    const handleOpenCreate = () => {
        setEditingInvoice(null)
        const invNum = `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`
        const initialClient = clients[0]
        setFormData({
            client_id: initialClient?.id || '',
            project_id: '',
            category: 'Web & App Development',
            invoice_number: invNum,
            currency_code: initialClient?.currency_code || 'USD',
            issue_date: new Date().toISOString().split('T')[0],
            due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
            tax_rate: 0,
            discount: 0,
            status: 'sent',
            payment_method: 'Direct Bank Wire / UPI / Stripe',
            notes: 'Thank you for your business. Please remit payment by the due date.',
            time_log_ids: [],
            items: [{ description: '', quantity: 1, unit_price: 0 }],
        })
        setLoadedTimeLogsCount(0)
        setShowHourlyHelper(false)
        setCreateDialogOpen(true)
    }

    const handleOpenEdit = (inv) => {
        setEditingInvoice(inv)
        setFormData({
            client_id: inv.client_id || '',
            project_id: inv.project_id || '',
            category: inv.category || 'Web & App Development',
            invoice_number: inv.invoice_number || '',
            currency_code: inv.currency_code || 'USD',
            issue_date: inv.issue_date ? String(inv.issue_date).split('T')[0] : new Date().toISOString().split('T')[0],
            due_date: inv.due_date ? String(inv.due_date).split('T')[0] : new Date().toISOString().split('T')[0],
            tax_rate: inv.tax_rate ?? 0,
            discount: inv.discount ?? 0,
            status: inv.status || 'sent',
            payment_method: inv.payment_method || 'Direct Bank Wire / UPI / Stripe',
            notes: inv.notes ?? '',
            items: Array.isArray(inv.items) && inv.items.length > 0
                ? inv.items.map((it) => ({
                    description: it.description || '',
                    quantity: it.quantity ?? 1,
                    unit_price: it.unit_price ?? 0,
                }))
                : [{ description: '', quantity: 1, unit_price: 0 }],
        })
        setShowHourlyHelper(false)
        setCreateDialogOpen(true)
    }

    useEffect(() => {
        const editId = searchParams.get('edit')
        const projectIdParam = searchParams.get('project_id')
        if (editId && invoices.length > 0) {
            const target = invoices.find((inv) => String(inv.id) === String(editId))
            if (target) {
                handleOpenEdit(target)
                searchParams.delete('edit')
                setSearchParams(searchParams, { replace: true })
            }
        } else if (projectIdParam && projects.length > 0 && !loading) {
            handleOpenCreate()
            setTimeout(() => {
                handleProjectChange(projectIdParam)
            }, 0)
            searchParams.delete('project_id')
            setSearchParams(searchParams, { replace: true })
        }
    }, [searchParams, invoices, projects, loading])

    const handleSaveInvoice = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            if (editingInvoice) {
                await apiUpdateInvoice(editingInvoice.id, formData)
            } else {
                await apiCreateInvoice(formData)
            }
            setCreateDialogOpen(false)
            setEditingInvoice(null)
            fetchAll()
        } catch (err) {
            alert(err?.response?.data?.message || `Failed to ${editingInvoice ? 'update' : 'create'} invoice`)
        } finally {
            setSubmitting(false)
        }
    }

    const handleMarkPaid = async (id) => {
        try {
            await apiMarkInvoicePaid(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const handleOpenPaymentModal = (inv) => {
        const total = Number(inv.total || 0)
        const paid = Number(inv.amount_paid || 0)
        const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
        const isFirst = (inv.payments || []).length === 0 && paid === 0
        setPaymentModalInv(inv)
        setPaymentForm({
            mode: isFirst ? 'percent' : 'amount',
            percentage: isFirst ? '50' : '',
            amount: String(remaining),
            label: isFirst ? 'Advance Payment' : `Installment ${(inv.payments || []).length + 1}`,
            payment_date: new Date().toISOString().split('T')[0],
            payment_method: inv.payment_method || 'Direct Bank Wire / UPI / Stripe',
            notes: '',
        })
    }

    const handleRecordPayment = async (e) => {
        e.preventDefault()
        if (!paymentModalInv) return
        try {
            setPaymentSaving(true)
            await apiRecordInvoicePayment(paymentModalInv.id, {
                mode: paymentForm.mode,
                amount: paymentForm.mode === 'amount' ? parseFloat(paymentForm.amount) : undefined,
                percentage: paymentForm.mode === 'percent' ? parseFloat(paymentForm.percentage) : undefined,
                label: paymentForm.label,
                payment_date: paymentForm.payment_date,
                payment_method: paymentForm.payment_method,
                notes: paymentForm.notes,
            })
            setPaymentModalInv(null)
            fetchAll()
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to record payment')
        } finally {
            setPaymentSaving(false)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this invoice?')) return
        try {
            await apiDeleteInvoice(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredInvoices = useMemo(() => {
        return (Array.isArray(invoices) ? invoices : []).filter((inv) => {
            const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter
            const matchesCurr = currencyFilter === 'ALL' || inv.currency_code === currencyFilter
            const matchesSearch =
                !searchFilter ||
                inv.invoice_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                (inv.category && inv.category.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (inv.client?.name && inv.client.name.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (inv.client?.company_name && inv.client.company_name.toLowerCase().includes(searchFilter.toLowerCase()))
            return matchesStatus && matchesCurr && matchesSearch
        })
    }, [invoices, statusFilter, currencyFilter, searchFilter])

    // Convert any amount on an invoice to the configured base currency (e.g. INR)
    const toBaseCurrency = (inv, rawAmount = inv.total) => {
        const currObj = currencies.find((c) => c.code === inv.currency_code)
        const rate = currObj ? parseFloat(currObj.exchange_rate) : 1.0
        return Number(rawAmount || 0) * rate
    }

    // KPI sums in base currency (accounting for partial/installment payments)
    const outstandingTotal = invoices
        .filter((i) => i.status === 'sent' || i.status === 'partial')
        .reduce((sum, i) => {
            const bal = Math.max(0, Number(i.total || 0) - Number(i.amount_paid || 0))
            return sum + toBaseCurrency(i, bal)
        }, 0)
    const overdueTotal = invoices
        .filter((i) => i.status === 'overdue')
        .reduce((sum, i) => {
            const bal = Math.max(0, Number(i.total || 0) - Number(i.amount_paid || 0))
            return sum + toBaseCurrency(i, bal)
        }, 0)
    const paidTotal = invoices
        .filter((i) => i.status === 'paid' || i.status === 'partial' || Number(i.amount_paid || 0) > 0)
        .reduce((sum, i) => {
            const paidAmt = i.status === 'paid' && Number(i.amount_paid || 0) === 0
                ? Number(i.total || 0)
                : Number(i.amount_paid || 0)
            return sum + toBaseCurrency(i, paidAmt)
        }, 0)

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Invoices</h1>
                    <p className="lede">
                        Client invoices for development deliverables, VPS servers, retainers and hourly contracts.
                    </p>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn btn--primary" onClick={handleOpenCreate}>
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New invoice
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card card--accent kpi-card span-4 xl-12" aria-label="Outstanding">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Outstanding ({baseCode})</span>
                            <span className="kpi-value">
                                {baseSymbol}{outstandingTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">{invoices.filter((i) => i.status === 'sent' || i.status === 'partial').length}</span>
                        <span className="kpi-note">invoices pending remittance</span>
                    </div>
                </section>

                <section className="card kpi-card span-4 xl-12" aria-label="Overdue">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Overdue ({baseCode})</span>
                            <span className="kpi-value">
                                {baseSymbol}{overdueTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-alert"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-down">{invoices.filter((i) => i.status === 'overdue').length}</span>
                        <span className="kpi-note">invoices past due date</span>
                    </div>
                </section>

                <section className="card kpi-card span-4 xl-12" aria-label="Paid, last 30 days">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Paid Revenue ({baseCode})</span>
                            <span className="kpi-value">
                                {baseSymbol}{paidTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-check"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">{invoices.filter((i) => i.status === 'paid').length}</span>
                        <span className="kpi-note">settled in full</span>
                    </div>
                </section>
            </div>

            {/* Invoices List Card */}
            <section className="card mt-6" aria-label="Invoices">
                <div className="toolbar">
                    <div className="chips" role="group" aria-label="Filter by status">
                        {INVOICE_STATUSES.map((st) => (
                            <button
                                key={st.key}
                                type="button"
                                className="chip"
                                aria-pressed={statusFilter === st.key}
                                onClick={() => setStatusFilter(st.key)}
                            >
                                {st.label}
                            </button>
                        ))}
                    </div>

                    <label className="search" style={{ marginLeft: 'auto' }}>
                        <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                        <span className="sr-only">Search invoices</span>
                        <input
                            type="search"
                            placeholder="Search invoices…"
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                        />
                    </label>

                    <div className="chips" role="group" aria-label="Filter by currency">
                        <button
                            type="button"
                            className="chip"
                            aria-pressed={currencyFilter === 'ALL'}
                            onClick={() => setCurrencyFilter('ALL')}
                        >
                            All Currencies
                        </button>
                        {(Array.isArray(currencies) ? currencies : []).map((curr) => (
                            <button
                                key={curr.code}
                                type="button"
                                className="chip"
                                aria-pressed={currencyFilter === curr.code}
                                onClick={() => setCurrencyFilter(curr.code)}
                            >
                                {curr.code}
                            </button>
                        ))}
                    </div>

                    <span className="toolbar-end t-sm t-3">
                        <span className="num">{filteredInvoices.length}</span> invoices
                    </span>
                </div>

                {loading && invoices.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                        <p className="t-sm t-3">Loading invoices…</p>
                    </div>
                ) : filteredInvoices.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No invoices match your filters.</p>
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Invoice #</th>
                                    <th scope="col">Category / Service</th>
                                    <th scope="col">Client</th>
                                    <th scope="col">Issue / Due Date</th>
                                    <th scope="col" className="num">Billed Amount</th>
                                    <th scope="col" className="num">Net INR (₹)</th>
                                    <th scope="col">Status</th>
                                    <th scope="col" className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredInvoices.map((inv) => {
                                    const invCurr = currencies.find((c) => c.code === inv.currency_code)
                                    const invRate = invCurr ? parseFloat(invCurr.exchange_rate) : 1.0
                                    const invBaseConverted = parseFloat(inv.total) * invRate
                                    const isPaid = inv.status === 'paid'

                                    return (
                                        <tr key={inv.id}>
                                            <td className="mono fw-6">
                                                <button
                                                    type="button"
                                                    style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: 'inherit' }}
                                                    onClick={() => navigate(`/invoice/${inv.id}`)}
                                                    title="View & Print Invoice"
                                                >
                                                    {inv.invoice_number}
                                                </button>
                                            </td>
                                            <td>
                                                <span className="badge">{inv.category || 'Deliverables'}</span>
                                            </td>
                                            <td>
                                                <span className="who">
                                                    <span className="avatar avatar--sm avatar--ink">
                                                        {(inv.client?.company_name || inv.client?.name || 'CL').substring(0, 2).toUpperCase()}
                                                    </span>
                                                    <span>
                                                        <strong>{inv.client?.company_name || inv.client?.name || 'Client'}</strong>
                                                        <small className="t-3">{inv.client?.email || ''}</small>
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="mono t-xs">
                                                <div>{new Date(inv.issue_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
                                                <div className="t-3">Due: {new Date(inv.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
                                            </td>
                                            <td className="num fw-6">
                                                <div>{inv.currency_code} {Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                {Number(inv.amount_paid || 0) > 0 && !isPaid && (
                                                    <small className="t-xs t-3 d-block">
                                                        Paid: {inv.currency_code} {Number(inv.amount_paid).toFixed(2)} · Bal: {inv.currency_code} {Math.max(0, Number(inv.total) - Number(inv.amount_paid)).toFixed(2)}
                                                    </small>
                                                )}
                                            </td>
                                            <td className="num" style={{ color: 'var(--chart-ink)', fontWeight: 600 }}>
                                                ₹{invBaseConverted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td>
                                                <span className={`status ${isPaid ? 'is-good' : inv.status === 'overdue' ? 'is-alert' : 'is-wait'}`}>
                                                    {inv.status}
                                                </span>
                                            </td>
                                            <td className="ta-r">
                                                <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Open & Print Invoice"
                                                        onClick={() => navigate(`/invoice/${inv.id}`)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-file"/></svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Edit Invoice"
                                                        onClick={() => handleOpenEdit(inv)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                    </button>
                                                    {!isPaid && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="btn btn--sm"
                                                                title="Record Advance / Installment Payment"
                                                                onClick={() => handleOpenPaymentModal(inv)}
                                                            >
                                                                + Pay
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="icon-btn icon-btn--sm"
                                                                title="Mark as Paid"
                                                                onClick={() => handleMarkPaid(inv.id)}
                                                            >
                                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-check"/></svg>
                                                            </button>
                                                        </>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Delete Invoice"
                                                        onClick={() => handleDelete(inv.id)}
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
            </section>

            {/* Pica Native Invoice Modal */}
            {createDialogOpen && (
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
                        <form onSubmit={handleSaveInvoice}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingInvoice ? `Edit Invoice ${editingInvoice.invoice_number}` : 'New Invoice'}</h2>
                                    <p>Multi-currency billing for projects, VPS subscriptions, retainers and hourly work.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => {
                                        setCreateDialogOpen(false)
                                        setEditingInvoice(null)
                                    }}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    <span className="sr-only">Close</span>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field full">
                                    <label className="label">Invoice Category / Service Title *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.category}
                                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        placeholder="e.g. VPS Hosting, Laravel Dev, AWS SysAdmin, Mobile App UI, etc."
                                    />
                                    <div className="chips mt-2" role="group">
                                        {QUICK_CATEGORY_SUGGESTIONS.map((tag) => (
                                            <button
                                                key={tag}
                                                type="button"
                                                className="chip"
                                                aria-pressed={formData.category === tag}
                                                onClick={() => setFormData({ ...formData, category: tag })}
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="field">
                                    <label className="label">Client *</label>
                                    <PicaSelect
                                        value={formData.client_id}
                                        onChange={(e) => handleClientChange(e.target.value)}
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
                                    <label className="label">Linked Project (Optional)</label>
                                    <PicaSelect
                                        value={formData.project_id}
                                        onChange={(e) => handleProjectChange(e.target.value)}
                                        options={[
                                            { value: '', label: '-- Standalone Service / Hosting --' },
                                            ...(Array.isArray(projects) ? projects : [])
                                                .filter((p) => !formData.client_id || String(p.client_id) === String(formData.client_id))
                                                .map((p) => ({
                                                    value: p.id,
                                                    label: `${p.name} (${p.billing_type === 'hourly' ? `Hourly @ ${p.rate}/hr` : 'Fixed'})`,
                                                })),
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Billing Currency *</label>
                                    <PicaSelect
                                        value={formData.currency_code}
                                        onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                        options={(Array.isArray(currencies) ? currencies : []).map((curr) => ({
                                            value: curr.code,
                                            label: `${curr.code} (${curr.symbol}) - 1 ${curr.code} = ${parseFloat(curr.exchange_rate).toFixed(2)} ${baseCode}`,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Invoice Number *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.invoice_number}
                                        onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Issue Date *</label>
                                    <input
                                        className="control"
                                        type="date"
                                        required
                                        value={formData.issue_date}
                                        onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Due Date *</label>
                                    <input
                                        className="control"
                                        type="date"
                                        required
                                        value={formData.due_date}
                                        onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        options={[
                                            { value: 'draft', label: 'Draft' },
                                            { value: 'sent', label: 'Sent / Pending' },
                                            { value: 'paid', label: 'Paid' },
                                            { value: 'overdue', label: 'Overdue' },
                                            { value: 'cancelled', label: 'Cancelled' },
                                        ]}
                                    />
                                </div>
                            </div>

                            {/* Hourly Calculator Toggle */}
                            <div className="row between mt-4" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-3)' }}>
                                <span className="t-sm fw-6">Hourly Rate &amp; Time Log Helper</span>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => setShowHourlyHelper(!showHourlyHelper)}
                                >
                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-calendar"/></svg>
                                    {showHourlyHelper ? 'Hide Calculator' : 'Use Calculator'}
                                </button>
                            </div>

                            {showHourlyHelper && (
                                <div className="inset mt-3">
                                    <div className="row between mb-3">
                                        <div className="chips">
                                            <button
                                                type="button"
                                                className="chip"
                                                aria-pressed={hourlyTab === 'total_hours'}
                                                onClick={() => setHourlyTab('total_hours')}
                                            >
                                                Option 1: Total Hours
                                            </button>
                                            <button
                                                type="button"
                                                className="chip"
                                                aria-pressed={hourlyTab === 'tasks'}
                                                onClick={() => setHourlyTab('tasks')}
                                            >
                                                Option 2: Task-by-Task
                                            </button>
                                            <button
                                                type="button"
                                                className="chip"
                                                aria-pressed={hourlyTab === 'date_range'}
                                                onClick={() => setHourlyTab('date_range')}
                                            >
                                                Option 3: Date Range
                                            </button>
                                        </div>
                                        <div className="row gap-2">
                                            <span className="t-xs t-3">Rate ({formData.currency_code}/hr):</span>
                                            <input
                                                type="number"
                                                className="control control--sm"
                                                style={{ width: '5rem' }}
                                                value={hourlyRate}
                                                onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                                            />
                                        </div>
                                    </div>

                                    {hourlyTab === 'total_hours' && (
                                        <div className="row gap-2">
                                            <input
                                                type="number"
                                                className="control control--sm"
                                                style={{ width: '6rem' }}
                                                placeholder="Hours"
                                                value={totalHoursInput}
                                                onChange={(e) => setTotalHoursInput(e.target.value)}
                                            />
                                            <input
                                                className="control control--sm"
                                                style={{ flex: 1 }}
                                                placeholder="Scope description"
                                                value={hourlyScope}
                                                onChange={(e) => setHourlyScope(e.target.value)}
                                            />
                                            <button type="button" className="btn btn--sm btn--primary" onClick={handleApplyTotalHours}>
                                                Apply
                                            </button>
                                        </div>
                                    )}

                                    {hourlyTab === 'tasks' && (
                                        <div>
                                            {taskItems.map((t, idx) => (
                                                <div key={idx} className="row gap-2 mb-2">
                                                    <input
                                                        className="control control--sm"
                                                        style={{ flex: 1 }}
                                                        value={t.title}
                                                        onChange={(e) => {
                                                            const newTasks = [...taskItems]
                                                            newTasks[idx].title = e.target.value
                                                            setTaskItems(newTasks)
                                                        }}
                                                    />
                                                    <input
                                                        type="number"
                                                        className="control control--sm"
                                                        style={{ width: '5rem' }}
                                                        value={t.hours}
                                                        onChange={(e) => {
                                                            const newTasks = [...taskItems]
                                                            newTasks[idx].hours = e.target.value
                                                            setTaskItems(newTasks)
                                                        }}
                                                    />
                                                </div>
                                            ))}
                                            <button type="button" className="btn btn--sm btn--primary mt-2" onClick={handleApplyTaskHours}>
                                                Apply Tasks
                                            </button>
                                        </div>
                                    )}

                                    {hourlyTab === 'date_range' && (
                                        <div className="row gap-2 wrap">
                                            <input
                                                type="date"
                                                className="control control--sm"
                                                value={rangeStartDate}
                                                onChange={(e) => setRangeStartDate(e.target.value)}
                                            />
                                            <span className="t-xs">to</span>
                                            <input
                                                type="date"
                                                className="control control--sm"
                                                value={rangeEndDate}
                                                onChange={(e) => setRangeEndDate(e.target.value)}
                                            />
                                            <span className="t-xs">Hours/day:</span>
                                            <input
                                                type="number"
                                                className="control control--sm"
                                                style={{ width: '4.5rem' }}
                                                value={dailyHours}
                                                onChange={(e) => setDailyHours(e.target.value)}
                                            />
                                            <button type="button" className="btn btn--sm btn--primary" onClick={handleApplyDateRangeHours}>
                                                Apply ({calculatedTotalHours} hrs)
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Itemized Line Items */}
                            <div className="mt-4" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-3)' }}>
                                {loadedTimeLogsCount > 0 && (
                                    <div className="alert mb-3">
                                        <span className="glyph">
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-check" /></svg>
                                        </span>
                                        <div>
                                            <strong>Auto-loaded {loadedTimeLogsCount} unbilled time log(s)</strong>
                                            <p>These logged tasks and hours will be marked as billed once you save this invoice.</p>
                                        </div>
                                    </div>
                                )}
                                <div className="row between mb-2">
                                    <strong className="t-sm">Itemized Billables</strong>
                                    <button type="button" className="btn btn--sm" onClick={handleAddItem}>
                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-plus"/></svg>
                                        Add item
                                    </button>
                                </div>

                                <div className="stack gap-2">
                                    {formData.items.map((item, idx) => (
                                        <div key={idx} className="row gap-2">
                                            <input
                                                className="control control--sm"
                                                style={{ flex: 2 }}
                                                placeholder="Service / Product Description"
                                                value={item.description}
                                                onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                                                required
                                            />
                                            <input
                                                type="number"
                                                step="any"
                                                className="control control--sm"
                                                style={{ width: '5rem' }}
                                                placeholder="Qty"
                                                value={item.quantity}
                                                onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                            />
                                            <input
                                                type="number"
                                                step="any"
                                                className="control control--sm"
                                                style={{ width: '6.5rem' }}
                                                placeholder="Rate"
                                                value={item.unit_price}
                                                onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                                            />
                                            <span className="num fw-6" style={{ width: '6rem', textAlign: 'right' }}>
                                                {currencySymbol}{((parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0)).toFixed(2)}
                                            </span>
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--sm"
                                                disabled={formData.items.length <= 1}
                                                onClick={() => handleRemoveItem(idx)}
                                            >
                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Notes / Description */}
                            <div className="field mt-4">
                                <label className="label">Invoice Description / Notes</label>
                                <textarea
                                    className="control"
                                    rows={3}
                                    placeholder="Add scope summary, payment instructions, bank/UPI details, or notes shown on the invoice & PDF..."
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                />
                            </div>

                            {/* Totals & Dual Currency */}
                            <div className="grid mt-4" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-3)' }}>
                                <div className="span-6 xl-12">
                                    <div className="inset">
                                        <strong className="t-xs t-3 d-block uppercase mb-1">Dual-Currency Base Conversion</strong>
                                        <div className="t-sm mb-1">Client Billed: <b className="num">{formData.currency_code} {totalDue.toFixed(2)}</b></div>
                                        <div className="t-sm mb-1">Configured Rate: <span className="mono">1 {formData.currency_code} = {exchangeRateToBase.toFixed(2)} {baseCode}</span></div>
                                        <div className="row between mt-3" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-2)' }}>
                                            <span className="t-xs fw-6">Take-Home (Net INR):</span>
                                            <strong className="t-md num" style={{ color: 'var(--chart-ink)' }}>
                                                ₹{convertedTotalBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="span-6 xl-12">
                                    <dl className="dl">
                                        <div><dt>Subtotal</dt><dd className="num">{currencySymbol}{subtotal.toFixed(2)}</dd></div>
                                        <div>
                                            <dt>Tax (%)</dt>
                                            <dd>
                                                <input
                                                    type="number"
                                                    className="control control--sm"
                                                    style={{ width: '4.5rem', textAlign: 'right' }}
                                                    value={formData.tax_rate}
                                                    onChange={(e) => setFormData({ ...formData, tax_rate: e.target.value })}
                                                />
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>Discount</dt>
                                            <dd>
                                                <input
                                                    type="number"
                                                    className="control control--sm"
                                                    style={{ width: '5.5rem', textAlign: 'right' }}
                                                    value={formData.discount}
                                                    onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                                                />
                                            </dd>
                                        </div>
                                        <div style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-2)' }}>
                                            <dt className="fw-6">Total Due</dt>
                                            <dd className="num fw-6" style={{ fontSize: 'var(--t-md)' }}>
                                                {currencySymbol}{totalDue.toFixed(2)} {formData.currency_code}
                                            </dd>
                                        </div>
                                    </dl>
                                </div>
                            </div>

                            <div className="form-actions mt-4">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => {
                                        setCreateDialogOpen(false)
                                        setEditingInvoice(null)
                                    }}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={submitting}>
                                    {submitting
                                        ? (editingInvoice ? 'Saving…' : 'Creating…')
                                        : (editingInvoice ? 'Save Changes' : 'Create & Issue Invoice')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Pica Native Invoice Print / Preview Modal */}
            {previewInvoice && (
                <div
                    className="doc-modal-overlay"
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
                    <div
                        className="modal modal--wide"
                        style={{
                            display: 'block',
                            margin: 0,
                            maxHeight: '92vh',
                            overflowY: 'auto',
                            padding: 0,
                            border: 'none',
                        }}
                    >
                        {/* Modal Action Bar (hidden on print) */}
                        <div
                            className="no-print row between"
                            style={{
                                padding: 'var(--s-3) var(--s-6)',
                                background: 'var(--surface-2)',
                                borderBottom: '1px solid var(--surface-3)',
                            }}
                        >
                            <span className="mono fw-6">{previewInvoice.invoice_number}</span>
                            <div className="row gap-2">
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => handleShareInvoice(previewInvoice)}
                                    title="Copy public shareable link"
                                >
                                    {copiedShareId === previewInvoice.id ? <PiCheckBold style={{ color: '#10B981' }} /> : <PiShareNetworkBold />}
                                    {copiedShareId === previewInvoice.id ? 'Link Copied!' : 'Share Link'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => navigate(`/invoice/${previewInvoice.id}`)}
                                >
                                    Open Full Page
                                </button>
                                <a
                                    href={`/api/invoices/${previewInvoice.id}/pdf`}
                                    download
                                    className="btn btn--sm btn--primary"
                                >
                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-download"/></svg>
                                    Download PDF
                                </a>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => window.print()}
                                >
                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-printer"/></svg>
                                    Print
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setPreviewInvoice(null)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    <span className="sr-only">Close</span>
                                </button>
                            </div>
                        </div>

                        {/* Pica Printable Document Structure */}
                        <article className="card doc" aria-label={`Invoice ${previewInvoice.invoice_number}`}>
                            <div className="doc-head">
                                <div className="stack gap-2">
                                    <span className="brand brand--doc">
                                        <span className="brand-mark" aria-hidden="true" />
                                        <span>{portalProfile?.studio_name || 'Freelancer Studio'}</span>
                                    </span>
                                    <p className="t-sm t-3">
                                        {portalProfile?.job_title || 'Full-Stack Cloud & Software Architecture'}<br />
                                        {portalProfile?.address && <>{portalProfile.address}<br /></>}
                                        {portalProfile?.business_email || 'billing@freelancer.studio'}
                                        {portalProfile?.phone ? ` · ${portalProfile.phone}` : ''}
                                        {portalProfile?.tax_id && <><br />Tax / GST ID: {portalProfile.tax_id}</>}
                                    </p>
                                </div>
                                <div className="ta-r stack gap-2">
                                    <h2 className="doc-title">Invoice</h2>
                                    <p className="mono fw-6">{previewInvoice.invoice_number}</p>
                                    <span
                                        className={`status ${
                                            previewInvoice.status === 'paid'
                                                ? 'is-good'
                                                : previewInvoice.status === 'overdue'
                                                ? 'is-alert'
                                                : 'is-wait'
                                        }`}
                                    >
                                        {previewInvoice.status === 'paid'
                                            ? 'Paid in full'
                                            : previewInvoice.status === 'overdue'
                                            ? `Overdue · due ${new Date(previewInvoice.due_date).toLocaleDateString()}`
                                            : `Sent · due ${new Date(previewInvoice.due_date).toLocaleDateString()}`}
                                    </span>
                                </div>
                            </div>

                            <div className="doc-parties">
                                <div>
                                    <strong>Billed to</strong>
                                    <b>{previewInvoice.client?.company_name || previewInvoice.client?.name || 'Client'}</b>
                                    {previewInvoice.client?.company_name &&
                                        previewInvoice.client?.name &&
                                        previewInvoice.client.company_name !== previewInvoice.client.name && (
                                            <div>{previewInvoice.client.name}</div>
                                        )}
                                    {previewInvoice.client?.email && <div className="t-3">{previewInvoice.client.email}</div>}
                                    {previewInvoice.client?.address ? (
                                        <div>{previewInvoice.client.address}</div>
                                    ) : (
                                        <div className="t-3">Global Client Account</div>
                                    )}
                                </div>
                                <div>
                                    <strong>Details</strong>
                                    Issued: {new Date(previewInvoice.issue_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}<br />
                                    Due: {new Date(previewInvoice.due_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}<br />
                                    Category: {previewInvoice.category || 'Professional Deliverables'}<br />
                                    {previewInvoice.project ? `Project: ${previewInvoice.project.name}` : 'Billing: Direct Milestone / Retainer'}
                                </div>
                                <div>
                                    <strong>Pay to / Remittance</strong>
                                    {portalProfile?.studio_name || 'Freelancer Studio'}<br />
                                    Currency: <span className="mono">{previewInvoice.currency_code}</span><br />
                                    Reference: <span className="mono">{previewInvoice.invoice_number}</span>
                                </div>
                            </div>

                            <div className="table-scroll">
                                <table className="table" data-cards>
                                    <thead>
                                        <tr>
                                            <th scope="col">Description</th>
                                            <th scope="col" className="num">Qty</th>
                                            <th scope="col" className="num">Rate</th>
                                            <th scope="col" className="num">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(Array.isArray(previewInvoice.items) && previewInvoice.items.length > 0
                                            ? previewInvoice.items
                                            : [
                                                  {
                                                      description: previewInvoice.category || 'Professional Development Deliverables',
                                                      quantity: 1,
                                                      unit_price: previewInvoice.total,
                                                      total: previewInvoice.total,
                                                  },
                                              ]
                                        ).map((item, idx) => (
                                            <tr key={idx}>
                                                <td data-cell="primary">
                                                    <strong>{item.description}</strong>
                                                </td>
                                                <td className="num" data-label="Qty">{Number(item.quantity).toFixed(2)}</td>
                                                <td className="num" data-label="Rate">
                                                    {previewInvoice.currency_symbol || '$'}{Number(item.unit_price).toFixed(2)}
                                                </td>
                                                <td className="num fw-6" data-label="Amount">
                                                    {previewInvoice.currency_symbol || '$'}{Number(item.total).toFixed(2)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="totals">
                                <div>
                                    <span className="t-3">Subtotal</span>
                                    <span className="num">
                                        {previewInvoice.currency_symbol || '$'}{Number(previewInvoice.subtotal || previewInvoice.total).toFixed(2)}
                                    </span>
                                </div>
                                {Number(previewInvoice.tax_rate) > 0 && (
                                    <div>
                                        <span className="t-3">Tax ({previewInvoice.tax_rate}%)</span>
                                        <span className="num">
                                            {previewInvoice.currency_symbol || '$'}
                                            {(
                                                (Number(previewInvoice.subtotal || previewInvoice.total) *
                                                    Number(previewInvoice.tax_rate)) /
                                                100
                                            ).toFixed(2)}
                                        </span>
                                    </div>
                                )}
                                {Number(previewInvoice.discount) > 0 && (
                                    <div>
                                        <span className="t-3">Discount</span>
                                        <span className="num">
                                            -{previewInvoice.currency_symbol || '$'}{Number(previewInvoice.discount).toFixed(2)}
                                        </span>
                                    </div>
                                )}
                                <div className="grand">
                                    <span>Amount due</span>
                                    <span className="num">
                                        {previewInvoice.currency_symbol || '$'}{Number(previewInvoice.total).toFixed(2)} {previewInvoice.currency_code}
                                    </span>
                                </div>
                            </div>

                            <p className="t-sm t-3 mt-6">
                                {previewInvoice.notes ||
                                    portalProfile?.invoice_footer ||
                                    'Payment within agreed terms. Thank you for your partnership.'}
                            </p>
                        </article>
                    </div>
                </div>
            )}

            {/* Record Advance / Installment Payment Modal */}
            {paymentModalInv && (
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
                    onClick={() => setPaymentModalInv(null)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(30rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleRecordPayment}>
                            <div className="modal-head">
                                <div>
                                    <h2>Record Payment / Installment</h2>
                                    <p>
                                        {paymentModalInv.invoice_number} · Balance Due:{' '}
                                        <strong>
                                            {paymentModalInv.currency_code}{' '}
                                            {Math.max(0, Number(paymentModalInv.total || 0) - Number(paymentModalInv.amount_paid || 0)).toFixed(2)}
                                        </strong>
                                    </p>
                                </div>
                                <button type="button" className="icon-btn icon-btn--sm" onClick={() => setPaymentModalInv(null)}>
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="chips" role="group" aria-label="Payment input mode">
                                    <button
                                        type="button"
                                        className="chip"
                                        aria-pressed={paymentForm.mode === 'percent'}
                                        onClick={() => setPaymentForm({ ...paymentForm, mode: 'percent' })}
                                    >
                                        By Percentage (%)
                                    </button>
                                    <button
                                        type="button"
                                        className="chip"
                                        aria-pressed={paymentForm.mode === 'amount'}
                                        onClick={() => setPaymentForm({ ...paymentForm, mode: 'amount' })}
                                    >
                                        By Specific Amount ({paymentModalInv.currency_code})
                                    </button>
                                </div>

                                {paymentForm.mode === 'percent' ? (
                                    <div className="field">
                                        <label className="label">Percentage of Invoice Total (%)</label>
                                        <div className="chips mb-2">
                                            {[25, 30, 40, 50, 100].map((pct) => (
                                                <button
                                                    key={pct}
                                                    type="button"
                                                    className="chip"
                                                    aria-pressed={String(paymentForm.percentage) === String(pct)}
                                                    onClick={() => setPaymentForm({ ...paymentForm, percentage: String(pct) })}
                                                >
                                                    {pct}%
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            max="100"
                                            required
                                            className="control"
                                            value={paymentForm.percentage}
                                            onChange={(e) => setPaymentForm({ ...paymentForm, percentage: e.target.value })}
                                        />
                                        <small className="t-xs t-3 d-block mt-1">
                                            Calculated amount: <strong>{paymentModalInv.currency_code} {((Number(paymentModalInv.total || 0) * (parseFloat(paymentForm.percentage) || 0)) / 100).toFixed(2)}</strong>
                                        </small>
                                    </div>
                                ) : (
                                    <div className="field">
                                        <label className="label">Payment Amount ({paymentModalInv.currency_code}) *</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            required
                                            className="control"
                                            value={paymentForm.amount}
                                            onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                            autoFocus
                                        />
                                    </div>
                                )}

                                <div className="field">
                                    <label className="label">Installment Label</label>
                                    <input
                                        type="text"
                                        className="control"
                                        placeholder="e.g. Advance Payment (40%), Milestone 2, Final Balance"
                                        value={paymentForm.label}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, label: e.target.value })}
                                    />
                                </div>

                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Payment Date</label>
                                        <input
                                            type="date"
                                            required
                                            className="control"
                                            value={paymentForm.payment_date}
                                            onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Method</label>
                                        <input
                                            type="text"
                                            className="control"
                                            value={paymentForm.payment_method}
                                            onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setPaymentModalInv(null)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={paymentSaving}>
                                    {paymentSaving ? 'Recording…' : 'Record Payment'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Invoices