import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router'
import { apiGetInvoice, apiGetCurrencies, apiMarkInvoicePaid, apiShareInvoice } from '@/services/CrmService'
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
                        <button
                            type="button"
                            className="btn btn--primary"
                            disabled={markingPaid}
                            onClick={handleMarkPaid}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-check"/></svg>
                            {markingPaid ? 'Updating…' : 'Mark as Paid'}
                        </button>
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
                    <div className="grand">
                        <span>Amount due</span>
                        <span className="num">{currencySymbol}{grandTotal.toFixed(2)} {invoice.currency_code}</span>
                    </div>
                    <div className="mt-2" style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="t-3 t-xs">Take-Home (Net INR)</span>
                        <span className="num mono t-xs fw-6" style={{ color: 'var(--chart-ink)' }}>
                            ₹{convertedINR.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>

                {/* Footer Notes */}
                <p className="t-sm t-3 mt-6">
                    {invoice.notes ||
                        'Payment within agreed terms. Thank you for your partnership — questions regarding this invoice can be directed to billing@freelancer.studio.'}
                </p>
            </article>
        </div>
    )
}

export default InvoiceDetail
