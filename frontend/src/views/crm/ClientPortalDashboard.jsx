import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'

const PORTAL_TOKEN_KEY = 'client_portal_token'

const formatDurationShort = (secs) => {
    const s = Math.max(0, Math.floor(secs || 0))
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    if (h === 0) return `${m}m`
    return `${h}h ${m}m`
}

const ClientPortalDashboard = () => {
    const navigate = useNavigate()
    const [loading, setLoading] = useState(true)
    const [data, setData] = useState(null)
    const [activeTab, setActiveTab] = useState('projects') // 'projects' | 'invoices'
    const [selectedProject, setSelectedProject] = useState(null)
    const [projectDetail, setProjectDetail] = useState(null)
    const [loadingProject, setLoadingProject] = useState(false)

    const token = localStorage.getItem(PORTAL_TOKEN_KEY)

    const fetchDashboard = async () => {
        if (!token) {
            navigate('/client-portal/login', { replace: true })
            return
        }
        try {
            setLoading(true)
            const res = await fetch('/api/client-portal/dashboard', {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                },
            })
            if (res.status === 401) {
                localStorage.removeItem(PORTAL_TOKEN_KEY)
                navigate('/client-portal/login', { replace: true })
                return
            }
            const json = await res.json()
            setData(json)
        } catch (err) {
            console.error('Failed to load client dashboard', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchDashboard()
    }, [])

    const handleLogout = async () => {
        try {
            if (token) {
                await fetch('/api/client-portal/logout', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                })
            }
        } catch {
            // ignore
        } finally {
            localStorage.removeItem(PORTAL_TOKEN_KEY)
            navigate('/client-portal/login', { replace: true })
        }
    }

    const handleOpenProject = async (proj) => {
        setSelectedProject(proj)
        setProjectDetail(null)
        setLoadingProject(true)
        try {
            const res = await fetch(`/api/client-portal/projects/${proj.id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                },
            })
            if (res.ok) {
                setProjectDetail(await res.json())
            }
        } catch (err) {
            console.error(err)
        } finally {
            setLoadingProject(false)
        }
    }

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg)' }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                    <p className="t-sm t-3">Loading your portal…</p>
                </div>
            </div>
        )
    }

    const client = data?.client || {}
    const studio = data?.studio || {}
    const stats = data?.stats || {}
    const projects = data?.projects || []
    const invoices = data?.invoices || []
    const brandName = studio.business_name || 'SR Digital Labs'
    const currCode = client.currency_code || invoices[0]?.currency_code || 'USD'

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: 'var(--s-6) var(--s-4)' }}>
            <div style={{ maxWidth: '1160px', margin: '0 auto' }}>
                {/* Top Portal Header */}
                <header className="row between mb-6" style={{ flexWrap: 'wrap', gap: 'var(--s-4)' }}>
                    <div className="row gap-3">
                        {studio.brand_logo ? (
                            <img
                                src={studio.brand_logo}
                                alt={brandName}
                                style={{ width: '2.5rem', height: '2.5rem', borderRadius: '0.5rem', objectFit: 'contain' }}
                            />
                        ) : (
                            <span className="project-logo is-yellow">{brandName.substring(0, 2).toUpperCase()}</span>
                        )}
                        <div>
                            <strong className="d-block" style={{ fontSize: '1.1rem' }}>{brandName}</strong>
                            <span className="t-xs t-3">
                                Client Portal · {client.company_name || client.name}
                            </span>
                        </div>
                    </div>
                    <div className="row gap-2">
                        <span className="badge">{client.email}</span>
                        <button type="button" className="btn btn--sm" onClick={handleLogout}>
                            Sign Out
                        </button>
                    </div>
                </header>

                {/* KPI Summary */}
                <div className="grid kpi-row mb-6">
                    <section className="card kpi-card span-3 xl-6">
                        <span className="kpi-label">Total Projects</span>
                        <span className="kpi-value">{stats.total_projects || 0}</span>
                        <span className="t-xs t-3">{stats.active_projects || 0} active</span>
                    </section>
                    <section className="card kpi-card span-3 xl-6">
                        <span className="kpi-label">Invoices</span>
                        <span className="kpi-value">{stats.total_invoices || 0}</span>
                        <span className="t-xs t-3">Issued to your account</span>
                    </section>
                    <section className="card kpi-card span-3 xl-6">
                        <span className="kpi-label">Total Paid</span>
                        <span className="kpi-value">
                            {currCode} {Number(stats.total_paid || 0).toLocaleString()}
                        </span>
                        <span className="t-xs t-3">Settled in full</span>
                    </section>
                    <section className="card card--accent kpi-card span-3 xl-6">
                        <span className="kpi-label">Outstanding</span>
                        <span className="kpi-value">
                            {currCode} {Number(stats.total_outstanding || 0).toLocaleString()}
                        </span>
                        <span className="t-xs t-3">Pending payment</span>
                    </section>
                </div>

                {/* Navigation Tabs */}
                <div className="chips mb-4" role="tablist">
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={activeTab === 'projects'}
                        onClick={() => setActiveTab('projects')}
                    >
                        Projects ({projects.length})
                    </button>
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={activeTab === 'invoices'}
                        onClick={() => setActiveTab('invoices')}
                    >
                        Invoices ({invoices.length})
                    </button>
                </div>

                {/* Projects Tab */}
                {activeTab === 'projects' && (
                    <section className="card">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title">Your Projects</h2>
                                <p className="card-sub">Track progress, milestones, and logged work hours</p>
                            </div>
                        </div>
                        {projects.length === 0 ? (
                            <div style={{ padding: 'var(--s-8)', textAlign: 'center' }}>
                                <p className="t-sm t-3">No projects assigned to your account yet.</p>
                            </div>
                        ) : (
                            <div className="table-wrap">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th scope="col">Project</th>
                                            <th scope="col">Status</th>
                                            <th scope="col">Progress</th>
                                            <th scope="col">Logged Hours</th>
                                            <th scope="col">Timeline</th>
                                            <th scope="col" className="ta-r">Details</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {projects.map((p) => (
                                            <tr key={p.id}>
                                                <td>
                                                    <strong>{p.name}</strong>
                                                    {p.description && <small className="d-block t-3">{p.description}</small>}
                                                </td>
                                                <td>
                                                    <span className={`status ${p.status === 'completed' || p.status === 'in_progress' ? 'is-good' : 'is-wait'}`}>
                                                        {(p.status || '').replace('_', ' ')}
                                                    </span>
                                                </td>
                                                <td className="mono">{p.progress ?? 0}%</td>
                                                <td className="mono">{p.total_hours_logged || 0} h</td>
                                                <td className="mono t-xs">
                                                    {p.start_date ? new Date(p.start_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—'}
                                                    {' → '}
                                                    {p.deadline ? new Date(p.deadline).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                                </td>
                                                <td className="ta-r">
                                                    <button type="button" className="btn btn--sm" onClick={() => handleOpenProject(p)}>
                                                        View Details
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {/* Invoices Tab */}
                {activeTab === 'invoices' && (
                    <section className="card">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title">Your Invoices</h2>
                                <p className="card-sub">View itemized invoices or download PDFs</p>
                            </div>
                        </div>
                        {invoices.length === 0 ? (
                            <div style={{ padding: 'var(--s-8)', textAlign: 'center' }}>
                                <p className="t-sm t-3">No invoices issued to your account yet.</p>
                            </div>
                        ) : (
                            <div className="table-wrap">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th scope="col">Invoice #</th>
                                            <th scope="col">Category / Project</th>
                                            <th scope="col">Issue / Due Date</th>
                                            <th scope="col">Amount</th>
                                            <th scope="col">Status</th>
                                            <th scope="col" className="ta-r">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoices.map((inv) => (
                                            <tr key={inv.id}>
                                                <td className="mono fw-6">{inv.invoice_number}</td>
                                                <td>
                                                    <span className="badge">{inv.category || inv.project?.name || 'Service'}</span>
                                                </td>
                                                <td className="mono t-xs">
                                                    <div>{new Date(inv.issue_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                                    <div className="t-3">Due: {new Date(inv.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                                </td>
                                                <td className="num fw-6">
                                                    {inv.currency_code} {Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td>
                                                    <span className={`status ${inv.status === 'paid' ? 'is-good' : inv.status === 'overdue' ? 'is-alert' : 'is-wait'}`}>
                                                        {inv.status}
                                                    </span>
                                                </td>
                                                <td className="ta-r">
                                                    <div className="row gap-2" style={{ justifyContent: 'flex-end' }}>
                                                        {inv.share_token && (
                                                            <a
                                                                href={`/shared/invoice/${inv.share_token}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="btn btn--sm"
                                                            >
                                                                View
                                                            </a>
                                                        )}
                                                        <a
                                                            href={`/api/client-portal/invoices/${inv.id}/pdf?token=${encodeURIComponent(token || '')}`}
                                                            download
                                                            className="btn btn--sm btn--primary"
                                                        >
                                                            Download PDF
                                                        </a>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {/* Project Detail Modal */}
                {selectedProject && (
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
                        onClick={() => setSelectedProject(null)}
                    >
                        <div
                            className="modal modal--wide"
                            style={{ display: 'block', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-head">
                                <div>
                                    <h2>{selectedProject.name}</h2>
                                    <p>{selectedProject.description || 'Project progress, milestones, and work logs'}</p>
                                </div>
                                <button type="button" className="icon-btn icon-btn--sm" onClick={() => setSelectedProject(null)}>
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                {loadingProject ? (
                                    <p className="t-sm t-3" style={{ textAlign: 'center', padding: 'var(--s-4)' }}>Loading project details…</p>
                                ) : (
                                    <>
                                        {/* Milestones */}
                                        <div>
                                            <strong className="t-sm d-block mb-2">Milestones</strong>
                                            {(projectDetail?.milestones || []).length === 0 ? (
                                                <p className="t-xs t-3">No milestones defined yet.</p>
                                            ) : (
                                                <ul className="list">
                                                    {projectDetail.milestones.map((m) => (
                                                        <li key={m.id} className="row between">
                                                            <span>{m.title}</span>
                                                            <span className={`status ${m.status === 'reached' ? 'is-good' : 'is-wait'}`}>
                                                                {m.status}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>

                                        {/* Tasks */}
                                        <div>
                                            <strong className="t-sm d-block mb-2">Tasks</strong>
                                            {(projectDetail?.tasks || []).length === 0 ? (
                                                <p className="t-xs t-3">No tasks listed yet.</p>
                                            ) : (
                                                <ul className="list">
                                                    {projectDetail.tasks.map((t) => (
                                                        <li key={t.id} className="row between">
                                                            <span style={{ textDecoration: t.completed ? 'line-through' : 'none' }}>
                                                                {t.title}
                                                            </span>
                                                            <span className={`status ${t.completed ? 'is-good' : 'is-open'}`}>
                                                                {t.completed ? 'Done' : 'In Progress'}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>

                                        {/* Work Logs */}
                                        <div>
                                            <strong className="t-sm d-block mb-2">Work Logs</strong>
                                            {(projectDetail?.time_logs || []).length === 0 ? (
                                                <p className="t-xs t-3">No time logs recorded yet.</p>
                                            ) : (
                                                <ul className="list">
                                                    {projectDetail.time_logs.map((l) => (
                                                        <li key={l.id} className="row between">
                                                            <div>
                                                                <strong className="d-block">{l.task_description}</strong>
                                                                <span className="meta">{l.log_date}</span>
                                                            </div>
                                                            <span className="mono">{formatDurationShort(l.duration_seconds)}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn btn--primary" onClick={() => setSelectedProject(null)}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default ClientPortalDashboard
