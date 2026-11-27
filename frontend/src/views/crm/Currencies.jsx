import { useState, useEffect, useMemo } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetCurrencies,
    apiCreateCurrency,
    apiUpdateCurrency,
    apiDeleteCurrency,
    apiSetDefaultCurrency,
    apiGetClients,
    apiGetInvoices,
    apiGetProjects,
} from '@/services/CrmService'

const Currencies = () => {
    const [currencies, setCurrencies] = useState([])
    const [baseCurrency, setBaseCurrency] = useState(null)
    const [clients, setClients] = useState([])
    const [invoices, setInvoices] = useState([])
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    // Modal state for Add/Edit
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingCurrency, setEditingCurrency] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        code: '',
        symbol: '',
        name: '',
        exchange_rate: '1.0000',
        is_default: false,
    })

    // Quick Rate Edit Modal
    const [rateDialogOpen, setRateDialogOpen] = useState(false)
    const [rateCurrency, setRateCurrency] = useState(null)
    const [newRate, setNewRate] = useState('1.0000')

    // Live Profit & Expense Calculator state
    const [calcCurrencyCode, setCalcCurrencyCode] = useState('USD')
    const [calcRevenue, setCalcRevenue] = useState(1500)
    const [calcExpense, setCalcExpense] = useState(120)

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [currResp, clientResp, invResp, projResp] = await Promise.all([
                apiGetCurrencies(),
                apiGetClients(),
                apiGetInvoices(),
                apiGetProjects(),
            ])

            if (currResp && currResp.currencies) {
                setCurrencies(currResp.currencies)
                setBaseCurrency(currResp.base_currency)
                if (!calcCurrencyCode && currResp.currencies.length > 0) {
                    setCalcCurrencyCode(currResp.currencies.find(c => !c.is_default)?.code || currResp.currencies[0].code)
                }
            } else if (Array.isArray(currResp)) {
                setCurrencies(currResp)
                const base = currResp.find(c => c.is_default) || currResp[0]
                setBaseCurrency(base)
            }

            setClients(Array.isArray(clientResp) ? clientResp : (clientResp?.clients || clientResp?.data || []))
            setInvoices(Array.isArray(invResp) ? invResp : (invResp?.invoices || invResp?.data || []))
            setProjects(Array.isArray(projResp) ? projResp : (projResp?.projects || projResp?.data || []))
        } catch (err) {
            console.error('Error loading currencies', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleOpenCreate = () => {
        setEditingCurrency(null)
        setFormData({
            code: '',
            symbol: '',
            name: '',
            exchange_rate: '1.0000',
            is_default: false,
        })
        setDialogOpen(true)
    }

    const handleOpenEdit = (curr) => {
        setEditingCurrency(curr)
        setFormData({
            code: curr.code,
            symbol: curr.symbol,
            name: curr.name,
            exchange_rate: curr.exchange_rate,
            is_default: curr.is_default,
        })
        setDialogOpen(true)
    }

    const handleOpenQuickRate = (curr) => {
        setRateCurrency(curr)
        setNewRate(curr.exchange_rate)
        setRateDialogOpen(true)
    }

    const handleSaveCurrency = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            if (editingCurrency) {
                await apiUpdateCurrency(editingCurrency.id, formData)
            } else {
                await apiCreateCurrency(formData)
            }
            setDialogOpen(false)
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to save currency')
        } finally {
            setSubmitting(false)
        }
    }

    const handleSaveQuickRate = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            await apiUpdateCurrency(rateCurrency.id, {
                ...rateCurrency,
                exchange_rate: newRate,
            })
            setRateDialogOpen(false)
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to update exchange rate')
        } finally {
            setSubmitting(false)
        }
    }

    const handleSetDefault = async (id) => {
        try {
            await apiSetDefaultCurrency(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this currency?')) return
        try {
            await apiDeleteCurrency(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    // Calculator calculations
    const selectedCalcCurr = currencies.find(c => c.code === calcCurrencyCode) || currencies[0]
    const calcRate = selectedCalcCurr ? parseFloat(selectedCalcCurr.exchange_rate) : 1.0
    const calcRevenueInBase = (parseFloat(calcRevenue) || 0) * calcRate
    const calcExpenseInBase = (parseFloat(calcExpense) || 0) * calcRate
    const calcProfitInClient = (parseFloat(calcRevenue) || 0) - (parseFloat(calcExpense) || 0)
    const calcProfitInBase = calcRevenueInBase - calcExpenseInBase
    const calcMargin = calcRevenue > 0 ? Math.round((calcProfitInClient / calcRevenue) * 100) : 0

    const baseCode = baseCurrency?.code || 'INR'
    const baseSymbol = baseCurrency?.symbol || '₹'

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Currencies &amp; Exchange Rates</h1>
                    <p className="lede">
                        Manage base currency ({baseCode} {baseSymbol}), client billing rates, and live take-home profit calculations.
                    </p>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn btn--primary" onClick={handleOpenCreate}>
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        Add currency
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card card--accent kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Default Base Currency</span>
                            <span className="kpi-value">{baseCode} ({baseSymbol})</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-card"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">Base = 1.0000</span>
                        <span className="kpi-note">Used for all profit calculations</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Foreign Currencies</span>
                            <span className="kpi-value">{currencies.filter(c => !c.is_default).length}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-globe"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">{currencies.length} Total</span>
                        <span className="kpi-note">USD, EUR, GBP, AED, etc.</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Clients Utilizing FX</span>
                            <span className="kpi-value">{clients.length}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-users"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="status is-good">All accounts linked</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Total Invoices Logged</span>
                            <span className="kpi-value">{invoices.length}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="kpi-note">{projects.length} active deliverables</span>
                    </div>
                </section>
            </div>

            {/* Profit & Expense Margin Calculator Card */}
            <section className="card mt-6">
                <div className="card-head">
                    <div>
                        <h2 className="card-title">Live Take-Home Profit Calculator</h2>
                        <p className="card-sub">Simulate project revenue, hosting expenses, and take-home INR profit</p>
                    </div>
                </div>

                <div className="grid">
                    <div className="span-7 xl-12">
                        <div className="form-grid">
                            <div className="field">
                                <label className="label">Billing Currency</label>
                                <PicaSelect
                                    value={calcCurrencyCode}
                                    onChange={(e) => setCalcCurrencyCode(e.target.value)}
                                    options={currencies.map((curr) => ({
                                        value: curr.code,
                                        label: `${curr.code} (${curr.symbol}) - 1 ${curr.code} = ${parseFloat(curr.exchange_rate).toFixed(2)} ${baseCode}`,
                                    }))}
                                />
                            </div>

                            <div className="field">
                                <label className="label">Client Billed Revenue ({calcCurrencyCode})</label>
                                <input
                                    type="number"
                                    className="control"
                                    value={calcRevenue}
                                    onChange={(e) => setCalcRevenue(e.target.value)}
                                />
                            </div>

                            <div className="field">
                                <label className="label">VPS / Tool Expenses ({calcCurrencyCode})</label>
                                <input
                                    type="number"
                                    className="control"
                                    value={calcExpense}
                                    onChange={(e) => setCalcExpense(e.target.value)}
                                />
                            </div>

                            <div className="field">
                                <label className="label">Configured Rate</label>
                                <input
                                    className="control"
                                    disabled
                                    value={`1 ${calcCurrencyCode} = ${calcRate.toFixed(4)} ${baseCode}`}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="span-5 xl-12">
                        <div className="inset" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                                <span className="t-xs t-3 d-block uppercase fw-6 mb-2">Net Financial Projection</span>
                                <div className="row between mb-2">
                                    <span className="t-sm">Revenue ({baseCode}):</span>
                                    <strong className="num">₹{calcRevenueInBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                                </div>
                                <div className="row between mb-2">
                                    <span className="t-sm">Expense ({baseCode}):</span>
                                    <span className="num" style={{ color: 'var(--pink)' }}>-₹{calcExpenseInBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="row between mb-2">
                                    <span className="t-sm">Profit Margin:</span>
                                    <span className="badge badge--yellow">{calcMargin}%</span>
                                </div>
                            </div>

                            <div className="row between pt-3" style={{ borderTop: '1px solid var(--surface-3)' }}>
                                <span className="fw-6 t-sm">Take-Home Profit:</span>
                                <strong className="t-lg num" style={{ color: 'var(--chart-ink)' }}>
                                    ₹{calcProfitInBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </strong>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Currencies Table Card */}
            <section className="card mt-6">
                <div className="card-head">
                    <div>
                        <h2 className="card-title">Configured Currencies</h2>
                        <p className="card-sub">Exchange rates are pegged to {baseCode} (1.0000)</p>
                    </div>
                </div>

                <div className="table-scroll">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Name</th>
                                <th>Symbol</th>
                                <th className="num">Exchange Rate ({baseCode})</th>
                                <th>Default</th>
                                <th className="ta-r">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currencies.map((curr) => {
                                const rateNum = parseFloat(curr.exchange_rate)
                                return (
                                    <tr key={curr.id}>
                                        <td className="mono fw-6">
                                            <span className="badge badge--yellow">{curr.code}</span>
                                        </td>
                                        <td>{curr.name}</td>
                                        <td className="mono font-bold" style={{ fontSize: '1.1rem' }}>{curr.symbol}</td>
                                        <td className="num fw-6">
                                            1 {curr.code} = {rateNum.toFixed(4)} {baseCode}
                                        </td>
                                        <td>
                                            {curr.is_default ? (
                                                <span className="status is-good">Base Currency</span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    onClick={() => handleSetDefault(curr.id)}
                                                >
                                                    Make Base
                                                </button>
                                            )}
                                        </td>
                                        <td className="ta-r">
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    onClick={() => handleOpenQuickRate(curr)}
                                                >
                                                    Update Rate
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Currency"
                                                    onClick={() => handleOpenEdit(curr)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                {!curr.is_default && (
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Delete Currency"
                                                        onClick={() => handleDelete(curr.id)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Pica Native Currency Modal */}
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
                    <div className="modal" style={{ display: 'block', margin: 0 }}>
                        <form onSubmit={handleSaveCurrency}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingCurrency ? 'Edit Currency' : 'Add New Currency'}</h2>
                                    <p>Configure ISO currency code and conversion rate to {baseCode}.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field">
                                    <label className="label">ISO Currency Code *</label>
                                    <input
                                        className="control"
                                        required
                                        maxLength="3"
                                        value={formData.code}
                                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                        placeholder="e.g. USD, EUR, GBP"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Symbol *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.symbol}
                                        onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                                        placeholder="$, €, £, ₹"
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Currency Full Name *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. US Dollar"
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Exchange Rate to {baseCode} *</label>
                                    <input
                                        className="control"
                                        type="number"
                                        step="0.0001"
                                        required
                                        value={formData.exchange_rate}
                                        onChange={(e) => setFormData({ ...formData, exchange_rate: e.target.value })}
                                        placeholder="86.5000"
                                    />
                                    <span className="help">1 {formData.code || 'UNIT'} = {formData.exchange_rate || '1.0'} {baseCode}</span>
                                </div>
                            </div>

                            <div className="form-actions">
                                <button type="button" className="btn" onClick={() => setDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={submitting}>
                                    {submitting ? 'Saving…' : editingCurrency ? 'Update' : 'Add Currency'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quick Rate Modal */}
            {rateDialogOpen && (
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
                        <form onSubmit={handleSaveQuickRate}>
                            <div className="modal-head">
                                <div>
                                    <h2>Update Rate for {rateCurrency?.code}</h2>
                                    <p>Current conversion rate to base currency ({baseCode}).</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setRateDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="field mt-3">
                                <label className="label">1 {rateCurrency?.code} in {baseCode}</label>
                                <input
                                    className="control"
                                    type="number"
                                    step="0.0001"
                                    required
                                    value={newRate}
                                    onChange={(e) => setNewRate(e.target.value)}
                                />
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setRateDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={submitting}>
                                    {submitting ? 'Updating…' : 'Save Rate'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Currencies