import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router'
import { apiGetInvoice, apiGetCurrencies, apiMarkInvoicePaid, apiRecordInvoicePayment, apiDeleteInvoicePayment, apiShareInvoice } from '@/services/CrmService'
import { apiGetProfile } from '@/services/AuthService'
import { PiShareNetworkBold, PiCheckBold } from 'react-icons/pi'

const CURRENCY_SYMBOLS = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    CAD: 'CA$',
    AUD: 'AU$',
    SGD: 'SG$',
    JPY: '¥',
}

const formatDate = (dateStr) => {
    if (!dateStr) return '-'
    try {
        const d = new Date(dateStr)
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    } catch {
        return dateStr
    }
}

const InvoiceDetail = () => {
    const { id } = useParams()
    const navigate = useNavigate()

    const [invoice, setInvoice] = useState(null)
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [markingPaid, setMarkingPaid] = useState(false)
    const [shareCopied, setShareCopied] = useState(false)
    const [paymentModalOpen, setPaymentModalOpen] = useState(false)
    const [paymentSaving, setPaymentSaving] = useState(false)
    const [paymentForm, setPaymentForm] = useState({
        mode: 'percent',
        percentage: '50',
        amount: '',
        label: 'Advance Payment',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'Direct Bank Wire / UPI / Stripe',
        notes: '',
    })
    const [portalProfile, setPortalProfile] = useState(null)

    useEffect(() => {
        apiGetProfile().then((res) => {
            if (res?.profile) setPortalProfile(res.profile)
        }).catch(() => {})
    }, [])

    const handleShare = async () => {
        if (!invoice) return
        try {
            const res = await apiShareInvoice(invoice.id)
            const shareUrl = `${window.location.origin}${res.share_path}`
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl)
            } else {
                window.prompt('Copy shareable invoice link:', shareUrl)
            }
            setShareCopied(true)
            setTimeout(() => setShareCopied(false), 2500)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to generate share link')
        }
    }

    const fetchInvoiceData = async () => {
        try {
            setLoading(true)
            setError(null)
            const [invRes, currRes] = await Promise.all([
                apiGetInvoice(id),
                apiGetCurrencies().catch(() => []),
            ])
            setInvoice(invRes)
            setCurrencies(Array.isArray(currRes) ? currRes : [])
        } catch (err) {
            console.error('Failed to load invoice:', err)
            setError(err?.response?.data?.message || 'Invoice not found or could not be loaded.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (id) {
            fetchInvoiceData()
        }
    }, [id])

    const handleMarkPaid = async () => {
        if (!invoice) return
        try {
            setMarkingPaid(true)
            await apiMarkInvoicePaid(invoice.id)
            await fetchInvoiceData()
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to update invoice status')
        } finally {
            setMarkingPaid(false)
        }
    }

    const handleOpenPaymentModal = () => {
        const total = Number(invoice?.total || 0)
        const paid = Number(invoice?.amount_paid || 0)
        const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
        const existingPayments = invoice?.payments || []
        const isFirst = existingPayments.length === 0 && paid === 0
        setPaymentForm({
            mode: isFirst ? 'percent' : 'amount',
            percentage: isFirst ? '50' : '',
            amount: String(remaining),
            label: isFirst ? 'Advance Payment' : `Installment ${existingPayments.length + 1}`,
            payment_date: new Date().toISOString().split('T')[0],
            payment_method: invoice?.payment_method || 'Direct Bank Wire / UPI / Stripe',
            notes: '',
        })
        setPaymentModalOpen(true)
    }

    const handleRecordPayment = async (e) => {
        e.preventDefault()
        if (!invoice) return
        try {
            setPaymentSaving(true)
            const updated = await apiRecordInvoicePayment(invoice.id, {
                mode: paymentForm.mode,
                amount: paymentForm.mode === 'amount' ? parseFloat(paymentForm.amount) : undefined,
                percentage: paymentForm.mode === 'percent' ? parseFloat(paymentForm.percentage) : undefined,
                label: paymentForm.label,
                payment_date: paymentForm.payment_date,
                payment_method: paymentForm.payment_method,
                notes: paymentForm.notes,
            })
            setInvoice(updated)
            setPaymentModalOpen(false)
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to record payment')
        } finally {
            setPaymentSaving(false)
        }
    }

    const handleDeletePayment = async (paymentId) => {
        if (!invoice || !window.confirm('Remove this payment installment?')) return
        try {
            const updated = await apiDeleteInvoicePayment(invoice.id, paymentId)
            setInvoice(updated)
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to remove payment')
        }
    }

    const handlePrint = () => {
        window.print()
    }

    if (loading) {
        return (
            <div style={{ padding: 'var(--s-12)', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                <p className="t-sm t-3">Loading invoice {id}…</p>
            </div>
        )
    }

    if (error || !invoice) {
        return (
            <div style={{ padding: 'var(--s-8)', textAlign: 'center' }}>
                <div className="card" style={{ maxWidth: '32rem', margin: '0 auto', padding: 'var(--s-6)' }}>
                    <h2 className="t-md fw-6 mb-2">Invoice Not Found</h2>
                    <p className="t-sm t-3 mb-4">{error || 'This invoice does not exist or has been deleted.'}</p>
                    <button type="button" className="btn btn--primary" onClick={() => navigate('/invoices')}>
                        Back to Invoices
                    </button>
                </div>
            </div>
        )
    }

    const currObj = currencies.find((c) => c.code === invoice.currency_code)
    const exchangeRate = currObj ? parseFloat(currObj.exchange_rate) : 1.0
    const currencySymbol = CURRENCY_SYMBOLS[invoice.currency_code] || invoice.currency_code + ' '
    const isPaid = invoice.status === 'paid'
    const isOverdue = invoice.status === 'overdue'

    const subtotal = Number(invoice.subtotal || invoice.total || 0)
    const taxRate = Number(invoice.tax_rate || 0)
    const taxAmount = (subtotal * taxRate) / 100
    const discountAmount = Number(invoice.discount || 0)
    const grandTotal = Number(invoice.total || 0)
    const payments = invoice.payments || []
    const amountPaid = invoice.status === 'paid' && Number(invoice.amount_paid || 0) === 0
        ? grandTotal
        : Number(invoice.amount_paid || 0)
    const balanceDue = Math.max(0, Math.round((grandTotal - amountPaid) * 100) / 100)
    const convertedINR = grandTotal * exchangeRate

    return (
        <div>
            {/* Top Action Bar (hidden on print) */}
            <div className="page-head no-print">
                <div>
                    <nav className="top-crumbs mb-2" aria-label="Breadcrumb">
                        <ol className="crumbs">
                            <li><Link to="/invoices">Invoices</Link></li>
                            <li>{invoice.invoice_number}</li>
                        </ol>
                    </nav>
                    <h1>Invoice {invoice.invoice_number}</h1>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn" onClick={() => navigate('/invoices')}>
                        <svg className="icon" aria-hidden="true" style={{ transform: 'rotate(90deg)' }}><use href="#i-chevron-down"/></svg>
                        All invoices
                    </button>
                    <button type="button" className="btn" onClick={() => navigate(`/invoices?edit=${invoice.id}`)} title="Edit Invoice">
                        <svg className="icon" aria-hidden="true"><use href="#i-edit"/></svg>
                        Edit
                    </button>
                    <button type="button" className="btn" onClick={handleShare} title="Copy Public Share Link">
                        {shareCopied ? <PiCheckBold style={{ color: '#10B981' }} /> : <PiShareNetworkBold />}
                        {shareCopied ? 'Link Copied!' : 'Share Link'}
                    </button>
                    <button type="button" className="btn" onClick={handlePrint} title="Print Invoice">
                        <svg className="icon" aria-hidden="true"><use href="#i-printer"/></svg>
                        Print
                    </button>
                    <a
                        href={`/api/invoices/${invoice.id}/pdf`}
                        download
                        className="btn"
                        title="Download PDF"
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-download"/></svg>
                        Download PDF
                    </a>
                    {!isPaid && (
                        <>
                            <button
                                type="button"
                                className="btn"
                                onClick={handleOpenPaymentModal}
                            >
                                + Record Installment
                            </button>
                            <button
                                type="button"
                                className="btn btn--primary"
                                disabled={markingPaid}
                                onClick={handleMarkPaid}
                            >
                                <svg className="icon" aria-hidden="true"><use href="#i-check"/></svg>
                                {markingPaid ? 'Updating…' : 'Mark as Paid'}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Pica Native Printable Invoice Document */}
            <article className="card doc" aria-label={`Invoice ${invoice.invoice_number}`}>
                {/* Header: Brand Studio Info + Invoice Meta */}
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
                        <p className="mono fw-6">{invoice.invoice_number}</p>
                        <span className={`status ${isPaid ? 'is-good' : isOverdue ? 'is-alert' : 'is-wait'}`}>
                            {isPaid ? 'Paid in full' : isOverdue ? `Overdue · due ${formatDate(invoice.due_date)}` : `Sent · due ${formatDate(invoice.due_date)}`}
                        </span>
                    </div>
                </div>

                {/* Parties: Billed to + Details + Pay to */}
                <div className="doc-parties">
                    <div>
                        <strong>Billed to</strong>
                        <b>{invoice.client?.company_name || invoice.client?.name || 'Client Account'}</b>
                        {invoice.client?.company_name && invoice.client?.name && invoice.client.company_name !== invoice.client.name && (
                            <div>{invoice.client.name}</div>
                        )}
                        {invoice.client?.email && <div className="t-3">{invoice.client.email}</div>}
                        {invoice.client?.address ? <div>{invoice.client.address}</div> : <div className="t-3">Global Client Account</div>}
                    </div>
                    <div>
                        <strong>Details</strong>
                        Issued: {formatDate(invoice.issue_date)}<br />
                        Due: {formatDate(invoice.due_date)}<br />
                        Category: {invoice.category || 'Professional Deliverables'}<br />
                        {invoice.project ? `Project: ${invoice.project.name}` : 'Billing: Direct Contract / Retainer'}
                    </div>
                    <div>
                        <strong>Pay to / Remittance</strong>
                        {portalProfile?.studio_name || 'Freelancer Studio'}<br />
                        Currency: <span className="mono">{invoice.currency_code}</span><br />
                        Base Forex: <span className="mono">1 {invoice.currency_code} = ₹{exchangeRate.toFixed(2)} INR</span><br />
                        Reference: <span className="mono">{invoice.invoice_number}</span>
                    </div>
                </div>

                {/* Line Items Table */}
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
                            {(Array.isArray(invoice.items) && invoice.items.length > 0
                                ? invoice.items
                                : [
                                      {
                                          description: invoice.category || 'Professional Development Deliverables',
                                          quantity: 1,
                                          unit_price: invoice.total,
                                          total: invoice.total,
                                      },
                                  ]
                            ).map((item, idx) => (
                                <tr key={idx}>
                                    <td data-cell="primary">
                                        <strong>{item.description}</strong>
                                    </td>
                                    <td className="num" data-label="Qty">{Number(item.quantity).toFixed(2)}</td>
                                    <td className="num" data-label="Rate">{currencySymbol}{Number(item.unit_price).toFixed(2)}</td>
                                    <td className="num fw-6" data-label="Amount">{currencySymbol}{Number(item.total).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Totals Section with Grand Total Yellow Gradient */}
                <div className="totals">
                    <div>
                        <span className="t-3">Subtotal</span>
                        <span className="num">{currencySymbol}{subtotal.toFixed(2)}</span>
                    </div>
                    {taxRate > 0 && (
                        <div>
                            <span className="t-3">Tax ({taxRate}%)</span>
                            <span className="num">{currencySymbol}{taxAmount.toFixed(2)}</span>
                        </div>
                    )}
                    {discountAmount > 0 && (
                        <div>
                            <span className="t-3">Discount</span>
                            <span className="num">-{currencySymbol}{discountAmount.toFixed(2)}</span>
                        </div>
                    )}
                    {amountPaid > 0 && (
                        <>
                            <div>
                                <span className="t-3">Total Billed</span>
                                <span className="num">{currencySymbol}{grandTotal.toFixed(2)} {invoice.currency_code}</span>
                            </div>
                            <div>
                                <span className="t-3">Amount Paid</span>
                                <span className="num" style={{ color: '#10B981', fontWeight: 600 }}>
                                    -{currencySymbol}{amountPaid.toFixed(2)} {invoice.currency_code}
                                </span>
                            </div>
                        </>
                    )}
                    <div className="grand">
                        <span>{isPaid ? 'Total Paid' : 'Balance due'}</span>
                        <span className="num">{currencySymbol}{(isPaid ? grandTotal : balanceDue).toFixed(2)} {invoice.currency_code}</span>
                    </div>
                    <div className="mt-2" style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="t-3 t-xs">Take-Home (Net INR)</span>
                        <span className="num mono t-xs fw-6" style={{ color: 'var(--chart-ink)' }}>
                            ₹{convertedINR.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>

                {/* Installment / Payment History */}
                {payments.length > 0 && (
                    <div className="mt-6" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-4)' }}>
                        <strong className="t-sm d-block mb-3">Installment &amp; Payment History</strong>
                        <div className="table-scroll">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th scope="col" style={{ textAlign: 'left' }}>Date</th>
                                        <th scope="col" style={{ textAlign: 'left' }}>Installment</th>
                                        <th scope="col" style={{ textAlign: 'left' }}>Method</th>
                                        <th scope="col" className="num" style={{ textAlign: 'right' }}>Amount</th>
                                        <th scope="col" className="ta-r no-print" style={{ textAlign: 'right' }}>Remove</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payments.map((p) => (
                                        <tr key={p.id}>
                                            <td className="mono t-xs">{formatDate(p.payment_date)}</td>
                                            <td>
                                                <strong>{p.label || 'Payment'}</strong>
                                                {p.percentage && <span className="badge ml-2">{Number(p.percentage)}%</span>}
                                            </td>
                                            <td className="t-xs t-3">{p.payment_method || '—'}</td>
                                            <td className="num fw-6" style={{ textAlign: 'right' }}>{currencySymbol}{Number(p.amount).toFixed(2)} {invoice.currency_code}</td>
                                            <td className="ta-r no-print">
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Remove payment"
                                                    onClick={() => handleDeletePayment(p.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash" /></svg>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Footer Notes */}
                <p className="t-sm t-3 mt-6">
                    {invoice.notes ||
                        'Payment within agreed terms. Thank you for your partnership — questions regarding this invoice can be directed to billing@freelancer.studio.'}
                </p>
            </article>

            {/* Record Advance / Installment Payment Modal */}
            {paymentModalOpen && (
                <div
                    className="no-print"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 100,
                        display: 'grid',
                        placeItems: 'center',
                        padding: 'var(--s-4)',
                    }}
                    onClick={() => setPaymentModalOpen(false)}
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
                                        {invoice.invoice_number} · Balance Due:{' '}
                                        <strong>{invoice.currency_code} {balanceDue.toFixed(2)}</strong>
                                    </p>
                                </div>
                                <button type="button" className="icon-btn icon-btn--sm" onClick={() => setPaymentModalOpen(false)}>
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="chips" role="group">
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
                                        By Specific Amount ({invoice.currency_code})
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
                                            Calculated amount: <strong>{invoice.currency_code} {((grandTotal * (parseFloat(paymentForm.percentage) || 0)) / 100).toFixed(2)}</strong>
                                        </small>
                                    </div>
                                ) : (
                                    <div className="field">
                                        <label className="label">Payment Amount ({invoice.currency_code}) *</label>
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
                                        placeholder="e.g. Advance Payment (40%), Milestone 2"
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
                                <button type="button" className="btn" onClick={() => setPaymentModalOpen(false)}>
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

export default InvoiceDetail
