import { useState, useEffect } from 'react'
import { useParams } from 'react-router'
import PicaSprite from '@/components/pica/PicaSprite'
import {
    PiShieldCheckFill,
    PiShieldWarningFill,
    PiPrinterBold,
    PiCalendarBlankBold,
    PiHardDrivesBold,
    PiCheckCircleFill,
    PiClockBold,
} from 'react-icons/pi'

const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })
}

const calcProgress = (startStr, endStr) => {
    if (!startStr || !endStr) return null
    const start = new Date(startStr).getTime()
    const end = new Date(endStr).getTime()
    const now = Date.now()
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null
    if (now <= start) return 0
    if (now >= end) return 100
    return Math.round(((now - start) / (end - start)) * 100)
}

const SharedWarranty = () => {
    const { token } = useParams()
    const [payload, setPayload] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true)
                setError(null)
                const res = await fetch(`/api/public/warranty/${token}`)
                const json = await res.json().catch(() => ({}))
                if (!res.ok) {
                    throw new Error(json?.message || 'Warranty link not found or expired.')
                }
                setPayload(json)
            } catch (err) {
                setError(err?.message || 'Warranty link not found or expired.')
            } finally {
                setLoading(false)
            }
        }
        if (token) load()
    }, [token])

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', background: 'var(--bg)' }}>
                <div className="card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '28rem', width: '100%' }}>
                    <div className="spinner" style={{ margin: '0 auto 1rem' }} />
                    <p className="t-sm t-3">Loading project warranty &amp; terms…</p>
                </div>
            </div>
        )
    }

    if (error || !payload?.project) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', background: 'var(--bg)' }}>
                <div className="card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '28rem', width: '100%' }}>
                    <PiShieldWarningFill style={{ fontSize: '2.2rem', color: '#EF4444', margin: '0 auto 0.75rem' }} />
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.4rem' }}>Warranty Unavailable</h2>
                    <p className="t-sm t-3">{error || 'This warranty link is invalid.'}</p>
                </div>
            </div>
        )
    }

    const { project, studio } = payload
    const w = project.warranty_summary || {}
    const studioName = studio?.company_name || studio?.studio_name || 'SR Digital Labs'
    const baseProgress = calcProgress(w.base_start_date, w.base_end_date)
    const hostingProgress = calcProgress(w.hosting_start_date, w.hosting_end_date)

    const statusBadge = (() => {
        if (w.overall_status === 'active') {
            return { label: 'Warranty Active', bg: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }
        }
        if (w.overall_status === 'scheduled') {
            return { label: `Scheduled (Starts ${formatDate(w.base_start_date)})`, bg: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' }
        }
        if (w.overall_status === 'hosting_required') {
            return { label: 'Hosting Plan Required for Code Warranty', bg: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }
        }
        if (w.overall_status === 'expired') {
            return { label: 'Warranty Expired', bg: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }
        }
        return { label: 'Pending Configuration', bg: 'var(--surface-3)', color: 'var(--text-2)' }
    })()

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: 'clamp(1rem, 3vw, 2.5rem) 1rem' }}>
            <PicaSprite />
            <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Header Card */}
                <header className="card" style={{ padding: 'clamp(1.15rem, 3vw, 1.75rem)' }}>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                        <div>
                            <div className="row gap-2" style={{ alignItems: 'center', marginBottom: '0.5rem' }}>
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        fontWeight: 800,
                                        fontSize: '0.9rem',
                                        color: 'var(--text)',
                                    }}
                                >
                                    <PiShieldCheckFill style={{ color: '#10B981', fontSize: '1.15rem' }} />
                                    {studioName}
                                </span>
                                <span className="pill" style={{ background: statusBadge.bg, color: statusBadge.color }}>
                                    {statusBadge.label}
                                </span>
                            </div>
                            <h1 style={{ fontSize: 'clamp(1.35rem, 3vw, 1.75rem)', fontWeight: 800, margin: 0, color: 'var(--text)' }}>
                                {project.name}
                            </h1>
                            <p className="t-sm t-3" style={{ marginTop: '0.35rem' }}>
                                Client: <strong style={{ color: 'var(--text)' }}>{project.client?.company_name || project.client?.name || 'Client'}</strong>
                                {w.effective_end_date && (
                                    <> · Covered through <strong style={{ color: 'var(--text)' }}>{formatDate(w.effective_end_date)}</strong></>
                                )}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="btn btn--sm no-print"
                            onClick={() => window.print()}
                        >
                            <PiPrinterBold /> Print / Save PDF
                        </button>
                    </div>
                </header>

                {/* Responsive Coverage Grid */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: '1rem',
                    }}
                >
                    {/* Base Project Warranty */}
                    <section className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            <div className="row gap-2" style={{ alignItems: 'center' }}>
                                <PiCalendarBlankBold style={{ color: 'var(--text-2)', fontSize: '1.1rem' }} />
                                <h2 className="card-title" style={{ margin: 0 }}>Project Warranty</h2>
                            </div>
                            <span
                                className="pill"
                                style={{
                                    background: w.base_active
                                        ? 'rgba(16, 185, 129, 0.14)'
                                        : w.overall_status === 'scheduled'
                                          ? 'rgba(59, 130, 246, 0.14)'
                                          : 'var(--surface-3)',
                                    color: w.base_active
                                        ? '#10B981'
                                        : w.overall_status === 'scheduled'
                                          ? '#3B82F6'
                                          : 'var(--text-2)',
                                }}
                            >
                                {w.base_active ? 'Active' : w.overall_status === 'scheduled' ? 'Scheduled' : w.base_end_date ? 'Ended' : 'Not Set'}
                            </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div style={{ background: 'var(--surface-2)', padding: '0.65rem 0.75rem', borderRadius: '8px' }}>
                                <div className="t-xs t-3">Start Date</div>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '0.15rem' }}>
                                    {formatDate(w.base_start_date)}
                                </div>
                            </div>
                            <div style={{ background: 'var(--surface-2)', padding: '0.65rem 0.75rem', borderRadius: '8px' }}>
                                <div className="t-xs t-3">End Date</div>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '0.15rem' }}>
                                    {formatDate(w.base_end_date)}
                                </div>
                            </div>
                        </div>

                        {baseProgress !== null && (
                            <div>
                                <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-3)', marginBottom: '0.3rem' }}>
                                    <span>Period Elapsed</span>
                                    <span>
                                        {w.base_days_left !== null && w.base_days_left >= 0
                                            ? `${w.base_days_left} day(s) remaining`
                                            : 'Completed'}
                                    </span>
                                </div>
                                <div style={{ height: '7px', borderRadius: '999px', background: 'var(--surface-3)', overflow: 'hidden' }}>
                                    <div style={{ width: `${baseProgress}%`, height: '100%', background: w.base_active ? '#10B981' : '#EF4444' }} />
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Dynamic Hosting Code Warranty */}
                    <section className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            <div className="row gap-2" style={{ alignItems: 'center' }}>
                                <PiHardDrivesBold style={{ color: 'var(--text-2)', fontSize: '1.1rem' }} />
                                <h2 className="card-title" style={{ margin: 0 }}>Code Warranty (Hosting Bonus)</h2>
                            </div>
                            {!w.hosting_warranty_enabled ? (
                                <span className="pill" style={{ background: 'var(--surface-3)', color: 'var(--text-3)' }}>Not Included</span>
                            ) : w.hosting_status === 'active' ? (
                                <span className="pill" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }}>Active</span>
                            ) : w.hosting_status === 'scheduled' ? (
                                <span className="pill" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' }}>Scheduled</span>
                            ) : w.hosting_status === 'requires_hosting' ? (
                                <span className="pill" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }}>Hosting Required</span>
                            ) : (
                                <span className="pill" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }}>Term Ended</span>
                            )}
                        </div>

                        {!w.hosting_warranty_enabled ? (
                            <p className="t-sm t-3" style={{ margin: 0 }}>
                                Additional hosting-linked code warranty is not enabled for this project.
                            </p>
                        ) : (
                            <>
                                <p className="t-sm" style={{ margin: 0, color: 'var(--text-2)', lineHeight: 1.5 }}>
                                    Includes a <strong>one-time {w.hosting_warranty_months}-month</strong> extended code warranty while your managed hosting plan with {studioName} remains active.
                                </p>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div style={{ background: 'var(--surface-2)', padding: '0.65rem 0.75rem', borderRadius: '8px' }}>
                                        <div className="t-xs t-3">Hosting Plan</div>
                                        <div style={{ fontWeight: 700, fontSize: '0.86rem', marginTop: '0.15rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                            {w.hosting_has_active_plan ? (
                                                <>
                                                    <PiCheckCircleFill style={{ color: '#10B981', flexShrink: 0 }} />
                                                    <span>{w.hosting_plan_name || 'Active Plan'}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <PiClockBold style={{ color: '#F59E0B', flexShrink: 0 }} />
                                                    <span>No Active Plan</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div style={{ background: 'var(--surface-2)', padding: '0.65rem 0.75rem', borderRadius: '8px' }}>
                                        <div className="t-xs t-3">Bonus Coverage Window</div>
                                        <div style={{ fontWeight: 700, fontSize: '0.86rem', marginTop: '0.15rem' }}>
                                            {w.hosting_start_date && w.hosting_end_date
                                                ? `${formatDate(w.hosting_start_date)} → ${formatDate(w.hosting_end_date)}`
                                                : `${w.hosting_warranty_months} months (one-time)`}
                                        </div>
                                    </div>
                                </div>

                                {hostingProgress !== null && w.hosting_has_active_plan && (
                                    <div>
                                        <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-3)', marginBottom: '0.3rem' }}>
                                            <span>Bonus Term Usage</span>
                                            <span>
                                                {w.hosting_days_left !== null && w.hosting_days_left >= 0
                                                    ? `${w.hosting_days_left} day(s) left`
                                                    : 'Term completed'}
                                            </span>
                                        </div>
                                        <div style={{ height: '7px', borderRadius: '999px', background: 'var(--surface-3)', overflow: 'hidden' }}>
                                            <div style={{ width: `${hostingProgress}%`, height: '100%', background: '#3B82F6' }} />
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>

                {/* Warranty Terms & Conditions */}
                <section className="card" style={{ padding: 'clamp(1.15rem, 3vw, 1.75rem)' }}>
                    <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Warranty Terms &amp; Code Coverage Policy</h2>
                    {project.warranty_terms ? (
                        <div
                            className="rich-text-content"
                            style={{ fontSize: '0.92rem', lineHeight: 1.65, color: 'var(--text-2)' }}
                            dangerouslySetInnerHTML={{ __html: project.warranty_terms }}
                        />
                    ) : (
                        <p className="t-sm t-3" style={{ margin: 0 }}>
                            No custom warranty terms have been added for this project yet.
                        </p>
                    )}
                </section>
            </div>
        </div>
    )
}

export default SharedWarranty
