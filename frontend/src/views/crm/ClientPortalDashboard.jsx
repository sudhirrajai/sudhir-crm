import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import PicaSprite from '@/components/pica/PicaSprite'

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
    const [activeTab, setActiveTab] = useState('overview') // 'overview' | 'projects' | 'invoices'
    const [drawerOpen, setDrawerOpen] = useState(false)
    const [isDark, setIsDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')
    const [selectedProject, setSelectedProject] = useState(null)
    const [projectDetail, setProjectDetail] = useState(null)
    const [loadingProject, setLoadingProject] = useState(false)

    const token = localStorage.getItem(PORTAL_TOKEN_KEY)

    const toggleTheme = () => {
        const nextDark = !isDark
        setIsDark(nextDark)
        const mode = nextDark ? 'dark' : 'light'
        document.documentElement.setAttribute('data-theme', mode)
        document.documentElement.classList.toggle('dark', nextDark)
        document.documentElement.classList.toggle('light', !nextDark)
    }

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
    const brandLogo = studio.brand_logo || ''
    const currCode = client.currency_code || invoices[0]?.currency_code || 'USD'
    const clientInitials = (client.company_name || client.name || 'CL').substring(0, 2).toUpperCase()
    const currentTabLabel = activeTab === 'overview' ? 'Overview' : activeTab === 'projects' ? 'Projects' : 'Invoices'

    const renderProjectsCard = () => (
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
    )

    const renderInvoicesCard = () => (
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
    )

    return (
        <>
            <PicaSprite />
            <a className="skip" href="#main">Skip to content</a>

            <div className="app">
                {/* Pica Sidebar */}
                <aside className={`sidebar ${drawerOpen ? 'is-open' : ''}`} id="sidebar" aria-label="Client portal navigation">
                    <div className="row between" style={{ paddingRight: 'var(--s-3)' }}>
                        <a
                            href="#overview"
                            className="brand"
                            onClick={(e) => {
                                e.preventDefault()
                                setActiveTab('overview')
                                setDrawerOpen(false)
                            }}
                        >
                            {brandLogo ? (
                                <img
                                    src={brandLogo}
                                    alt={brandName}
                                    style={{ width: '1.75rem', height: '1.75rem', borderRadius: '0.45rem', objectFit: 'contain' }}
                                />
                            ) : (
                                <span className="brand-mark" aria-hidden="true" />
                            )}
                            <span>{brandName}</span>
                        </a>
                        <button
                            type="button"
                            className="icon-btn icon-btn--sm sidebar-close-btn"
                            onClick={() => setDrawerOpen(false)}
                            aria-label="Close navigation"
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                        </button>
                    </div>

                    <nav className="nav" aria-label="Client Portal">
                        <p className="nav-label">Client Portal</p>
                        <button
                            type="button"
                            className="nav-link"
                            style={{ width: '100%', textAlign: 'left', border: 'none', background: activeTab === 'overview' ? 'var(--surface-2)' : 'transparent' }}
                            aria-current={activeTab === 'overview' ? 'page' : undefined}
                            onClick={() => {
                                setActiveTab('overview')
                                setDrawerOpen(false)
                            }}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-overview" /></svg>
                            <span>Overview</span>
                        </button>
                        <button
                            type="button"
                            className="nav-link"
                            style={{ width: '100%', textAlign: 'left', border: 'none', background: activeTab === 'projects' ? 'var(--surface-2)' : 'transparent' }}
                            aria-current={activeTab === 'projects' ? 'page' : undefined}
                            onClick={() => {
                                setActiveTab('projects')
                                setDrawerOpen(false)
                            }}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-folder" /></svg>
                            <span>Projects</span>
                            <span className="nav-count">{projects.length}</span>
                        </button>
                        <button
                            type="button"
                            className="nav-link"
                            style={{ width: '100%', textAlign: 'left', border: 'none', background: activeTab === 'invoices' ? 'var(--surface-2)' : 'transparent' }}
                            aria-current={activeTab === 'invoices' ? 'page' : undefined}
                            onClick={() => {
                                setActiveTab('invoices')
                                setDrawerOpen(false)
                            }}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-invoice" /></svg>
                            <span>Invoices</span>
                            <span className="nav-count">{invoices.length}</span>
                        </button>
                    </nav>

                    <div className="sidebar-foot" style={{ padding: 'var(--s-3)' }}>
                        <button type="button" className="btn btn--sm" style={{ width: '100%' }} onClick={handleLogout}>
                            Sign Out
                        </button>
                    </div>
                </aside>

                <div className="sidebar-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

                <div className="main">
                    {/* Pica Topbar */}
                    <header className="topbar">
                        <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setDrawerOpen(!drawerOpen)}
                            aria-label="Toggle navigation"
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-sidebar" /></svg>
                        </button>

                        <span className="brand">
                            {brandLogo ? (
                                <img
                                    src={brandLogo}
                                    alt={brandName}
                                    style={{ width: '1.75rem', height: '1.75rem', borderRadius: '0.45rem', objectFit: 'contain' }}
                                />
                            ) : (
                                <span className="brand-mark" aria-hidden="true" />
                            )}
                            <span>{brandName}</span>
                        </span>

                        <nav className="top-crumbs" aria-label="Breadcrumb">
                            <ol className="crumbs">
                                <li><span>Client Portal</span></li>
                                <li>{currentTabLabel}</li>
                            </ol>
                        </nav>

                        <div className="topbar-tools ml-auto">
                            <button
                                type="button"
                                className="icon-btn theme-switch"
                                onClick={toggleTheme}
                                aria-pressed={isDark}
                                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                            >
                                <svg className="icon icon-moon" aria-hidden="true"><use href="#i-moon" /></svg>
                                <svg className="icon icon-sun" aria-hidden="true"><use href="#i-sun" /></svg>
                                <span className="sr-only">Toggle dark mode</span>
                            </button>

                            <div className="me" style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)' }}>
                                <span className="avatar avatar--sm avatar--ink">{clientInitials}</span>
                                <div className="who">
                                    <strong>{client.company_name || client.name}</strong>
                                    <small>{client.email}</small>
                                </div>
                            </div>

                            <button type="button" className="btn btn--sm" onClick={handleLogout}>
                                Sign Out
                            </button>
                        </div>
                    </header>

                    {/* Main Page Content */}
                    <main className="page" id="main">
                        <div className="page-head">
                            <div>
                                <h1>Welcome, {client.name || client.company_name}</h1>
                                <p className="lede">
                                    {client.company_name ? `${client.company_name} · ` : ''}
                                    Track your active projects, work logs, and invoices.
                                </p>
                            </div>
                        </div>

                        {/* Pica KPI Grid */}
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

                        {activeTab === 'overview' && (
                            <div className="stack gap-6">
                                {renderProjectsCard()}
                                {renderInvoicesCard()}
                            </div>
                        )}
                        {activeTab === 'projects' && renderProjectsCard()}
                        {activeTab === 'invoices' && renderInvoicesCard()}
                    </main>

                    <footer className="foot">
                        <span>© {new Date().getFullYear()} {brandName} · Client Portal</span>
                    </footer>
                </div>
            </div>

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
        </>
    )
}

export default ClientPortalDashboard
