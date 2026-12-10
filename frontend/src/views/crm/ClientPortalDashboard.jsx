import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import PicaSprite from '@/components/pica/PicaSprite'
import NativeFileViewer, { getFileDownloadUrl } from './components/NativeFileViewer'
import { PiEyeBold } from 'react-icons/pi'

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
    const [viewerFile, setViewerFile] = useState(null)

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
            if (json?.studio?.business_name) {
                document.title = `${json.studio.business_name} · Client Portal`
            }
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
                <div className="table-scroll">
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
                <div className="table-scroll">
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
                                        <div>{inv.currency_code} {Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                        {Number(inv.amount_paid || 0) > 0 && inv.status !== 'paid' && (
                                            <small className="t-xs t-3 d-block">
                                                Paid: {inv.currency_code} {Number(inv.amount_paid).toFixed(2)} · Bal: {inv.currency_code} {Math.max(0, Number(inv.total) - Number(inv.amount_paid)).toFixed(2)}
                                            </small>
                                        )}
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

            <div className="app" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
                {/* Pica Sidebar */}
                <aside className={`sidebar ${drawerOpen ? 'is-open' : ''}`} id="sidebar" aria-label="Client portal navigation">
                    <div className="row between" style={{ paddingRight: 'var(--s-3)' }}>
                        <a
                            href="#overview"
                            className="brand"
                            onClick={(e) => {
                                e.preventDefault()
                                setSelectedProject(null)
                                setProjectDetail(null)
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
                            aria-current={!selectedProject && activeTab === 'overview' ? 'page' : undefined}
                            onClick={() => {
                                setSelectedProject(null)
                                setProjectDetail(null)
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
                            style={{ width: '100%', textAlign: 'left', border: 'none', background: (selectedProject || activeTab === 'projects') ? 'var(--surface-2)' : 'transparent' }}
                            aria-current={(selectedProject || activeTab === 'projects') ? 'page' : undefined}
                            onClick={() => {
                                setSelectedProject(null)
                                setProjectDetail(null)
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
                            style={{ width: '100%', textAlign: 'left', border: 'none', background: !selectedProject && activeTab === 'invoices' ? 'var(--surface-2)' : 'transparent' }}
                            aria-current={!selectedProject && activeTab === 'invoices' ? 'page' : undefined}
                            onClick={() => {
                                setSelectedProject(null)
                                setProjectDetail(null)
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
                                {selectedProject ? (
                                    <>
                                        <li>
                                            <a
                                                href="#projects"
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    setSelectedProject(null)
                                                    setProjectDetail(null)
                                                    setActiveTab('projects')
                                                }}
                                            >
                                                Projects
                                            </a>
                                        </li>
                                        <li>{selectedProject.name}</li>
                                    </>
                                ) : (
                                    <li>{currentTabLabel}</li>
                                )}
                            </ol>
                        </nav>

                        <div className="topbar-tools ml-auto" style={{ gap: 'var(--s-2)', flexShrink: 0 }}>
                            <button
                                type="button"
                                className="icon-btn theme-switch"
                                style={{ display: 'inline-grid' }}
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

                            <button type="button" className="btn btn--sm hide-sm" onClick={handleLogout}>
                                Sign Out
                            </button>
                        </div>
                    </header>

                    {/* Main Page Content */}
                    <main className="page" id="main">
                        {selectedProject ? (
                            (() => {
                                const p = projectDetail || selectedProject
                                const pInitials = (p.name || 'PR').substring(0, 2).toUpperCase()
                                const pIsHourly = p.billing_type === 'hourly'
                                const pTasks = p.tasks || []
                                const pMilestones = p.milestones || []
                                const pDoneTasks = pTasks.filter((t) => t.completed).length
                                const pProgress = pTasks.length > 0 ? Math.round((pDoneTasks / pTasks.length) * 100) : (p.progress ?? 0)
                                const pReached = pMilestones.filter((m) => m.status === 'reached').length
                                const pInvoices = p.invoices || []
                                const pTotalBilled = pInvoices.reduce((acc, inv) => acc + Number(inv.total || 0), 0)
                                const pTimeLogs = p.time_logs || []
                                const pDocs = p.documents || []
                                const pFiles = p.files || []
                                const pStatusBadge = {
                                    in_progress: 'is-good',
                                    completed: 'is-good',
                                    review: 'is-wait',
                                    not_started: 'is-open',
                                    on_hold: 'is-alert',
                                }[p.status] || 'is-open'

                                return (
                                    <div className="project-detail-view">
                                        {/* Top Navigation & Actions */}
                                        <div className="row between mb-4 no-print" style={{ flexWrap: 'wrap', gap: 'var(--s-3)' }}>
                                            <button
                                                type="button"
                                                className="link row gap-1"
                                                style={{ background: 'none', border: 'none', padding: 0 }}
                                                onClick={() => {
                                                    setSelectedProject(null)
                                                    setProjectDetail(null)
                                                }}
                                            >
                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-chevron-left" /></svg>
                                                <span>Back to all projects</span>
                                            </button>
                                            <button type="button" className="btn" onClick={() => window.print()}>
                                                <svg className="icon" aria-hidden="true"><use href="#i-download" /></svg>
                                                Print / PDF Report
                                            </button>
                                        </div>

                                        {/* Pica Page Head */}
                                        <div className="page-head">
                                            <div>
                                                <h1 className="row gap-3">
                                                    <span className="project-logo is-yellow">{pInitials}</span>
                                                    <span>{p.name}</span>
                                                </h1>
                                                <p className="lede">
                                                    Client: <strong>{client.company_name || client.name}</strong> ·{' '}
                                                    {p.start_date
                                                        ? `Started ${new Date(p.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                                                        : 'Date not set'}{' '}
                                                    ·{' '}
                                                    {p.deadline
                                                        ? `Due ${new Date(p.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                                                        : 'No deadline'}
                                                </p>
                                            </div>
                                            <div className="page-actions">
                                                <span className={`status ${pStatusBadge}`}>
                                                    {(p.status || '').replace('_', ' ').toUpperCase()}
                                                </span>
                                                <span className="chips">
                                                    <span className="chip" style={{ background: 'var(--surface-2)' }}>
                                                        {pIsHourly
                                                            ? `Hourly @ ${p.currency_code} ${p.rate}/hr`
                                                            : `Fixed Budget: ${p.currency_code} ${Number(p.budget || 0).toLocaleString()}`}
                                                    </span>
                                                </span>
                                            </div>
                                        </div>

                                        {/* Status Banner */}
                                        <div className="alert mb-6">
                                            <span className="glyph">
                                                <svg className="icon icon--sm" aria-hidden="true">
                                                    <use href={pProgress === 100 ? '#i-check' : '#i-info'} />
                                                </svg>
                                            </span>
                                            <div>
                                                <strong>
                                                    {pProgress === 100
                                                        ? 'Project Deliverable Completed: 100% of tasks executed and ready for final sign-off'
                                                        : `Project Status: ${pProgress}% Completed (${pDoneTasks} of ${pTasks.length} tasks closed)`}
                                                </strong>
                                                <p>
                                                    {p.description ||
                                                        `${pTasks.length - pDoneTasks} open tasks remaining. ${pReached} of ${pMilestones.length} milestones verified.`}
                                                </p>
                                            </div>
                                        </div>

                                        {/* KPI Cards Row */}
                                        <div className="grid kpi-row mb-6">
                                            <section className="card kpi-card span-3 xl-6">
                                                <div className="row between">
                                                    <span className="kpi-label">Task Progress</span>
                                                    <span className="kpi-aside">{pDoneTasks} / {pTasks.length} tasks</span>
                                                </div>
                                                <span className="kpi-value">{pProgress}%</span>
                                                <div className="kpi-visual">
                                                    <span className="bar" style={{ '--v': `${pProgress}%`, '--c': 'var(--chart-ink)' }}><span /></span>
                                                </div>
                                            </section>

                                            <section className="card kpi-card span-3 xl-6">
                                                <div className="row between">
                                                    <span className="kpi-label">{pIsHourly ? 'Total Invoiced' : 'Budget Billed'}</span>
                                                    <span className="kpi-aside">
                                                        {pIsHourly ? 'Hourly billing' : `of ${p.currency_code} ${Number(p.budget || 0).toLocaleString()}`}
                                                    </span>
                                                </div>
                                                <span className="kpi-value">{p.currency_code} {pTotalBilled.toLocaleString()}</span>
                                                <div className="kpi-visual">
                                                    <span
                                                        className="bar"
                                                        style={{
                                                            '--v': `${p.budget > 0 ? Math.min(100, Math.round((pTotalBilled / p.budget) * 100)) : 100}%`,
                                                            '--c': 'var(--yellow)',
                                                        }}
                                                    ><span /></span>
                                                </div>
                                            </section>

                                            <section className="card kpi-card span-3 xl-6">
                                                <span className="kpi-label">Logged Hours</span>
                                                <span className="kpi-value">{p.total_hours_logged || 0} h</span>
                                                <span className="t-xs t-2">
                                                    {pIsHourly
                                                        ? `Accrued: ${p.currency_code} ${(Number(p.total_hours_logged || 0) * Number(p.rate || 0)).toLocaleString()}`
                                                        : 'Fixed contract deliverable'}
                                                </span>
                                            </section>

                                            <section className="card kpi-card span-3 xl-6">
                                                <span className="kpi-label">Milestones</span>
                                                <span className="kpi-value">{pReached} / {pMilestones.length}</span>
                                                <span className="t-xs t-2">Verified deliverables</span>
                                            </section>
                                        </div>

                                        {loadingProject ? (
                                            <div className="card mb-6" style={{ padding: 'var(--s-8)', textAlign: 'center' }}>
                                                <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                                                <p className="t-sm t-3">Loading full project breakdown…</p>
                                            </div>
                                        ) : (
                                            <>
                                                {/* Milestones & Tasks Grid */}
                                                <div className="grid mb-6">
                                                    <section className="card span-6 xl-12">
                                                        <div className="card-head">
                                                            <div>
                                                                <h2 className="card-title">Milestones</h2>
                                                                <p className="card-sub">Key deliverables and target dates</p>
                                                            </div>
                                                        </div>
                                                        {pMilestones.length === 0 ? (
                                                            <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No milestones defined yet.</p>
                                                        ) : (
                                                            <ul className="list">
                                                                {pMilestones.map((m) => (
                                                                    <li key={m.id} className="row between">
                                                                        <div>
                                                                            <strong className="d-block">{m.title}</strong>
                                                                            {m.target_date && <span className="meta">Target: {m.target_date}</span>}
                                                                        </div>
                                                                        <span className={`status ${m.status === 'reached' ? 'is-good' : m.status === 'in_progress' ? 'is-wait' : 'is-open'}`}>
                                                                            {(m.status || 'pending').replace('_', ' ')}
                                                                        </span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </section>

                                                    <section className="card span-6 xl-12">
                                                        <div className="card-head">
                                                            <div>
                                                                <h2 className="card-title">Tasks</h2>
                                                                <p className="card-sub">Implementation checklist & status</p>
                                                            </div>
                                                        </div>
                                                        {pTasks.length === 0 ? (
                                                            <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No tasks listed yet.</p>
                                                        ) : (
                                                            <ul className="list">
                                                                {pTasks.map((t) => (
                                                                    <li key={t.id} className="row between">
                                                                        <div>
                                                                            <strong className="d-block" style={{ textDecoration: t.completed ? 'line-through' : 'none' }}>
                                                                                {t.title}
                                                                            </strong>
                                                                            <span className="meta">
                                                                                {t.category || 'Task'}{t.due_date ? ` · Due ${t.due_date}` : ''}
                                                                            </span>
                                                                            {t.description && (
                                                                                <div
                                                                                    className="t-xs t-2 mt-1"
                                                                                    style={{ lineHeight: 1.45 }}
                                                                                    dangerouslySetInnerHTML={{ __html: t.description }}
                                                                                />
                                                                            )}
                                                                        </div>
                                                                        <span className={`status ${t.completed ? 'is-good' : 'is-open'}`}>
                                                                            {t.completed ? 'Done' : 'Open'}
                                                                        </span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </section>
                                                </div>

                                                {/* Documents & Files Grid */}
                                                <div className="grid mb-6">
                                                    <section className="card span-6 xl-12">
                                                        <div className="card-head">
                                                            <div>
                                                                <h2 className="card-title">Project Documents & BRD</h2>
                                                                <p className="card-sub">Specifications, requirements & proposals</p>
                                                            </div>
                                                        </div>
                                                        {pDocs.length === 0 ? (
                                                            <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No documents linked yet.</p>
                                                        ) : (
                                                            <ul className="list">
                                                                {pDocs.map((doc) => (
                                                                    <li key={doc.id} className="row between">
                                                                        <div>
                                                                            <strong className="d-block">{doc.title}</strong>
                                                                            <span className="meta">
                                                                                {doc.doc_type?.toUpperCase()} · v{doc.version || '1.0'} · {doc.status}
                                                                            </span>
                                                                        </div>
                                                                        <a
                                                                            href={`/api/documents/${doc.id}/pdf`}
                                                                            download
                                                                            className="btn btn--sm no-print"
                                                                        >
                                                                            Download PDF
                                                                        </a>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </section>

                                                    <section className="card span-6 xl-12">
                                                        <div className="card-head">
                                                            <div>
                                                                <h2 className="card-title">Project Files & Attachments</h2>
                                                                <p className="card-sub">Shared assets, designs & deliverables</p>
                                                            </div>
                                                        </div>
                                                        {pFiles.length === 0 ? (
                                                            <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No files shared yet.</p>
                                                        ) : (
                                                            <ul className="list">
                                                                {pFiles.map((file) => (
                                                                    <li key={file.id} className="row between">
                                                                        <div>
                                                                            <strong className="d-block">{file.name}</strong>
                                                                            <span className="meta">{file.formatted_size || file.file_type}</span>
                                                                        </div>
                                                                        <div className="row gap-1 no-print">
                                                                            <button
                                                                                type="button"
                                                                                className="icon-btn icon-btn--sm"
                                                                                title="View File"
                                                                                onClick={() => setViewerFile(file)}
                                                                            >
                                                                                <PiEyeBold style={{ width: '1rem', height: '1rem' }} />
                                                                            </button>
                                                                            {file.file_path && (
                                                                                <a
                                                                                    href={getFileDownloadUrl(file)}
                                                                                    download
                                                                                    className="icon-btn icon-btn--sm"
                                                                                    title="Download File"
                                                                                >
                                                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-download" /></svg>
                                                                                </a>
                                                                            )}
                                                                        </div>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </section>
                                                </div>

                                                {/* Work Logs Table */}
                                                <section className="card mb-6">
                                                    <div className="card-head">
                                                        <div>
                                                            <h2 className="card-title">Work Logs</h2>
                                                            <p className="card-sub">Transparent breakdown of tracked project hours</p>
                                                        </div>
                                                    </div>
                                                    {pTimeLogs.length === 0 ? (
                                                        <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No time logs recorded yet.</p>
                                                    ) : (
                                                        <div className="table-scroll">
                                                            <table className="table">
                                                                <thead>
                                                                    <tr>
                                                                        <th scope="col">Date</th>
                                                                        <th scope="col">Task Description</th>
                                                                        <th scope="col">Duration</th>
                                                                        <th scope="col">Billing</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {pTimeLogs.map((log) => (
                                                                        <tr key={log.id}>
                                                                            <td className="mono t-xs">
                                                                                {log.log_date
                                                                                    ? new Date(log.log_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                                                                                    : '—'}
                                                                            </td>
                                                                            <td><strong>{log.task_description}</strong></td>
                                                                            <td className="mono">{formatDurationShort(log.duration_seconds)}</td>
                                                                            <td>
                                                                                {log.invoice_id ? (
                                                                                    <span className="status is-good">
                                                                                        Billed ({log.invoice?.invoice_number || `#${log.invoice_id}`})
                                                                                    </span>
                                                                                ) : log.is_billable ? (
                                                                                    <span className="status is-open">Unbilled</span>
                                                                                ) : (
                                                                                    <span className="status">Non-billable</span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </section>

                                                {/* Project Invoices */}
                                                <section className="card">
                                                    <div className="card-head">
                                                        <div>
                                                            <h2 className="card-title">Project Invoices</h2>
                                                            <p className="card-sub">Invoices issued under this project</p>
                                                        </div>
                                                    </div>
                                                    {pInvoices.length === 0 ? (
                                                        <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0' }}>No invoices issued for this project yet.</p>
                                                    ) : (
                                                        <div className="table-scroll">
                                                            <table className="table">
                                                                <thead>
                                                                    <tr>
                                                                        <th scope="col">Invoice #</th>
                                                                        <th scope="col">Issue / Due Date</th>
                                                                        <th scope="col">Amount</th>
                                                                        <th scope="col">Status</th>
                                                                        <th scope="col" className="ta-r no-print">Actions</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {pInvoices.map((inv) => (
                                                                        <tr key={inv.id}>
                                                                            <td className="mono fw-6">{inv.invoice_number}</td>
                                                                            <td className="mono t-xs">
                                                                                {new Date(inv.issue_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                                                {' · Due '}
                                                                                {new Date(inv.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                                            </td>
                                                                            <td className="num fw-6">
                                                                                {inv.currency_code} {Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                                            </td>
                                                                            <td>
                                                                                <span className={`status ${inv.status === 'paid' ? 'is-good' : inv.status === 'overdue' ? 'is-alert' : 'is-wait'}`}>
                                                                                    {inv.status}
                                                                                </span>
                                                                            </td>
                                                                            <td className="ta-r no-print">
                                                                                <div className="row gap-2" style={{ justifyContent: 'flex-end' }}>
                                                                                    {inv.share_token && (
                                                                                        <a href={`/shared/invoice/${inv.share_token}`} target="_blank" rel="noreferrer" className="btn btn--sm">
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
                                            </>
                                        )}
                                    </div>
                                )
                            })()
                        ) : (
                            <>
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
                            </>
                        )}
                    </main>

                    <footer className="foot">
                        <span>© {new Date().getFullYear()} {brandName} · Client Portal</span>
                    </footer>
                </div>
            </div>

            <NativeFileViewer file={viewerFile} onClose={() => setViewerFile(null)} />
        </>
    )
}

export default ClientPortalDashboard
