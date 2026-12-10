import { useState, useEffect } from 'react'
import { useParams } from 'react-router'
import PicaSprite from '@/components/pica/PicaSprite'
import { apiGetPublicInvoice } from '@/services/CrmService'

const SharedInvoice = () => {
    const { token } = useParams()
    const [invoice, setInvoice] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true)
                setError(null)
                const data = await apiGetPublicInvoice(token)
                setInvoice(data)
            } catch (err) {
                setError(err?.response?.data?.message || 'Invoice link not found or expired.')
            } finally {
                setLoading(false)
            }
        }
        if (token) load()
    }, [token])

    const formatDate = (dateStr) => {
        if (!dateStr) return '-'
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        })
    }

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', background: 'var(--bg)' }}>
                <div className="card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '28rem', width: '100%' }}>
                    <div className="spinner" style={{ margin: '0 auto 1rem' }} />
                    <p className="t-sm t-3">Loading invoice…</p>
                </div>
            </div>
        )
    }

    if (error || !invoice) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', background: 'var(--bg)' }}>
                <div className="card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '30rem', width: '100%' }}>
                    <h2>Invoice Not Found</h2>
                    <p className="t-sm t-3 mt-2">{error || 'This shared invoice link is invalid.'}</p>
                </div>
            </div>
        )
    }

    const isPaid = invoice.status === 'paid'
    const isOverdue = invoice.status === 'overdue'
    const studioName = invoice.studio?.name || 'Freelancer Studio'
    const studioSub = invoice.studio?.tagline || invoice.studio?.job_title || 'Full-Stack Cloud & Software Architecture'
    const items = Array.isArray(invoice.items) && invoice.items.length > 0
        ? invoice.items
        : [{
            description: invoice.category || 'Professional Development Deliverables',
            quantity: 1,
            unit_price: invoice.total,
            total: invoice.total,
        }]

    return (
        <>
            <PicaSprite />
            <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: 'clamp(1rem, 3vw, 2.5rem) clamp(0.75rem, 3vw, 1.5rem)' }}>
                <div style={{ maxWidth: '54rem', margin: '0 auto' }}>
                    <div className="row between wrap gap-2 mb-4 no-print">
                        <span className="brand">
                            <span className="brand-mark" aria-hidden="true" />
                            <span>{studioName}</span>
                        </span>
                        <div className="row gap-2">
                            <button type="button" className="btn btn--sm" onClick={() => window.print()}>
                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-printer" /></svg>
                                Print
                            </button>
                            <a
                                href={`/api/public/invoices/${token}/pdf`}
                                download
                                className="btn btn--primary btn--sm"
                            >
                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-download" /></svg>
                                Download PDF
                            </a>
                        </div>
                    </div>

                    <article className="card doc" aria-label={`Invoice ${invoice.invoice_number}`}>
                        <div className="doc-head">
                            <div className="stack gap-2">
                                <span className="brand brand--doc">
                                    <span className="brand-mark" aria-hidden="true" />
                                    <span>{studioName}</span>
                                </span>
                                <p className="t-sm t-3">
                                    {studioSub}<br />
                                    {invoice.studio?.address && <>{invoice.studio.address}<br /></>}
                                    {invoice.studio?.email || ''}
                                    {invoice.studio?.phone ? `${invoice.studio?.email ? ' · ' : ''}${invoice.studio.phone}` : ''}
                                    {invoice.studio?.tax_id && <><br />Tax / GST ID: {invoice.studio.tax_id}</>}
                                </p>
                            </div>
                            <div className="ta-r stack gap-2">
                                <h2 className="doc-title">Invoice</h2>
                                <p className="mono fw-6">{invoice.invoice_number}</p>
                                <span className={`status ${isPaid ? 'is-good' : isOverdue ? 'is-alert' : 'is-wait'}`}>
                                    {isPaid
                                        ? 'Paid in full'
                                        : isOverdue
                                        ? `Overdue · due ${formatDate(invoice.due_date)}`
                                        : `Sent · due ${formatDate(invoice.due_date)}`}
                                </span>
                            </div>
                        </div>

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
                                {studioName}<br />
                                Currency: <span className="mono">{invoice.currency_code}</span><br />
                                Reference: <span className="mono">{invoice.invoice_number}</span>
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
                                    {items.map((item, idx) => (
                                        <tr key={idx}>
                                            <td data-cell="primary">
                                                <strong>{item.description}</strong>
                                            </td>
                                            <td className="num" data-label="Qty">{Number(item.quantity).toFixed(2)}</td>
                                            <td className="num" data-label="Rate">
                                                {invoice.currency_symbol || '$'}{Number(item.unit_price).toFixed(2)}
                                            </td>
                                            <td className="num fw-6" data-label="Amount">
                                                {invoice.currency_symbol || '$'}{Number(item.total).toFixed(2)}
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
                                    {invoice.currency_symbol || '$'}{Number(invoice.subtotal || invoice.total).toFixed(2)}
                                </span>
                            </div>
                            {Number(invoice.tax_rate) > 0 && (
                                <div>
                                    <span className="t-3">Tax ({invoice.tax_rate}%)</span>
                                    <span className="num">
                                        {invoice.currency_symbol || '$'}
                                        {((Number(invoice.subtotal || invoice.total) * Number(invoice.tax_rate)) / 100).toFixed(2)}
                                    </span>
                                </div>
                            )}
                            {Number(invoice.discount) > 0 && (
                                <div>
                                    <span className="t-3">Discount</span>
                                    <span className="num">
                                        -{invoice.currency_symbol || '$'}{Number(invoice.discount).toFixed(2)}
                                    </span>
                                </div>
                            )}
                            {Number(invoice.amount_paid || 0) > 0 && (
                                <>
                                    <div>
                                        <span className="t-3">Total Billed</span>
                                        <span className="num">
                                            {invoice.currency_symbol || '$'}{Number(invoice.total).toFixed(2)} {invoice.currency_code}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="t-3">Amount Paid</span>
                                        <span className="num" style={{ color: '#10B981', fontWeight: 600 }}>
                                            -{invoice.currency_symbol || '$'}{Number(invoice.amount_paid).toFixed(2)} {invoice.currency_code}
                                        </span>
                                    </div>
                                </>
                            )}
                            <div className="grand">
                                <span>{isPaid ? 'Total Paid' : 'Balance due'}</span>
                                <span className="num">
                                    {invoice.currency_symbol || '$'}
                                    {(isPaid ? Number(invoice.total) : Math.max(0, Number(invoice.total) - Number(invoice.amount_paid || 0))).toFixed(2)}{' '}
                                    {invoice.currency_code}
                                </span>
                            </div>
                        </div>

                        {(invoice.payments || []).length > 0 && (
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
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {invoice.payments.map((p) => (
                                                <tr key={p.id}>
                                                    <td className="mono t-xs">{formatDate(p.payment_date)}</td>
                                                    <td>
                                                        <strong>{p.label || 'Payment'}</strong>
                                                        {p.percentage && <span className="badge ml-2">{Number(p.percentage)}%</span>}
                                                    </td>
                                                    <td className="t-xs t-3">{p.payment_method || '—'}</td>
                                                    <td className="num fw-6" style={{ textAlign: 'right' }}>
                                                        {invoice.currency_symbol || '$'}{Number(p.amount).toFixed(2)} {invoice.currency_code}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        <p className="t-sm t-3 mt-6">
                            {invoice.notes || invoice.studio?.invoice_footer || 'Payment within agreed terms. Thank you for your business.'}
                        </p>
                    </article>
                </div>
            </div>
        </>
    )
}

export default SharedInvoice
