import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetProjects,
    apiGetClients,
    apiCreateProject,
    apiGetCurrencies,
} from '@/services/CrmService'

const STATUS_MAP = {
    planning: { label: 'Planning', cls: 'is-open' },
    in_progress: { label: 'In Progress', cls: 'is-good' },
    completed: { label: 'Completed', cls: 'is-good' },
    on_hold: { label: 'At Risk / Hold', cls: 'is-alert' },
}

const ProjectsDashboard = () => {
    const navigate = useNavigate()
    const [projects, setProjects] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)

    // Modal State
    const [dialogOpen, setDialogOpen] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [projectForm, setProjectForm] = useState({
        name: '',
        client_id: '',
        billing_type: 'hourly',
        hourly_rate: 35,
        currency_code: 'USD',
        budget: 5000,
        status: 'in_progress',
        deadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        description: '',
    })

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [projsResp, clientsResp, currsResp] = await Promise.all([
                apiGetProjects(),
                apiGetClients(),
                apiGetCurrencies().catch(() => []),
            ])
            setProjects(Array.isArray(projsResp) ? projsResp : (projsResp?.projects || []))
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
            setCurrencies(Array.isArray(currsResp) ? currsResp : (currsResp?.currencies || []))
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleCreateProject = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            await apiCreateProject(projectForm)
            setDialogOpen(false)
            setProjectForm({
                name: '',
                client_id: clients[0]?.id || '',
                billing_type: 'hourly',
                hourly_rate: 35,
                currency_code: 'USD',
                budget: 5000,
                status: 'in_progress',
                deadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
                description: '',
            })
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to create project')
        } finally {
            setSubmitting(false)
        }
    }

    const activeCount = projects.filter(p => p.status === 'in_progress' || p.status === 'planning' || p.status === 'review').length
    const completedCount = projects.filter(p => p.status === 'completed').length
    const completionPct = projects.length > 0 ? Math.round((completedCount / projects.length) * 100) : 0

    const baseCurrency = currencies.find(c => c.is_default) || currencies[0] || { code: 'INR', symbol: '₹', exchange_rate: 1 }
    const baseRate = Number(baseCurrency.exchange_rate) > 0 ? Number(baseCurrency.exchange_rate) : 1
    const baseSym = baseCurrency.symbol || '₹'

    const totalContractBase = projects.reduce((acc, p) => {
        const rawAmt = p.billing_type === 'hourly'
            ? (Number(p.rate || p.hourly_rate || 0) * Number(p.total_hours_logged || 0))
            : Number(p.budget || 0)
        const curr = currencies.find(c => c.code === p.currency_code)
        const rate = curr ? Number(curr.exchange_rate || 1) : 1
        return acc + (rawAmt * rate) / baseRate
    }, 0)

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Projects</h1>
                    <p className="lede">Delivery overview for the studio: progress, workload and client deliverables.</p>
                </div>
                <div className="page-actions">
                    <NavLink to="/pipelines" className="btn">
                        <svg className="icon" aria-hidden="true"><use href="#i-kanban"/></svg>
                        Board
                    </NavLink>
                    <button 
                        type="button" 
                        className="btn btn--primary" 
                        onClick={() => {
                            if (clients.length > 0 && !projectForm.client_id) {
                                setProjectForm(prev => ({ ...prev, client_id: clients[0].id }))
                            }
                            setDialogOpen(true)
                        }}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New project
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card kpi-card span-3 xl-6" aria-label="Active projects">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Active projects</span>
                            <span className="kpi-value">{activeCount}</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-rocket"/></svg>
                        </span>
                    </div>
                    <div className="kpi-foot">
                        <span className="status is-good">{projects.length} Total</span>
                        <span className="status is-good">{completedCount} Completed</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Tasks due this week">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Hourly Projects</span>
                            <span className="kpi-value">
                                {projects.filter(p => p.billing_type === 'hourly').length}
                            </span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-tasks"/></svg>
                        </span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">
                            <svg className="icon" aria-hidden="true"><use href="#i-arrow-up"/></svg>
                            {projects.filter(p => p.billing_type === 'fixed').length}
                        </span>
                        <span className="kpi-note">fixed price engagements</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Hours logged">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Clients Served</span>
                            <span className="kpi-value">{clients.length}</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-users"/></svg>
                        </span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">
                            <svg className="icon" aria-hidden="true"><use href="#i-arrow-up"/></svg>
                            {projects.length}
                        </span>
                        <span className="kpi-note">projects across {clients.length} clients</span>
                    </div>
                </section>

                <section className="card card--accent kpi-card span-3 xl-6" aria-label="Budget used">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Contract Value ({baseCurrency.code})</span>
                            <span className="kpi-value">{baseSym}{Math.round(totalContractBase).toLocaleString()}</span>
                        </div>
                        <div className="ring" style={{ '--v': completionPct, '--size': '3rem', '--w': '0.4rem', '--ring-hole': 'var(--yellow)' }}>
                            <span className="sr-only">{completionPct}%</span>
                        </div>
                    </div>
                    <div className="kpi-foot">{completionPct}% completion across {projects.length} projects</div>
                </section>
            </div>

            {/* Middle Section: Project Progress Table */}
            <div className="grid">
                <section className="card span-8 xl-12" aria-labelledby="progTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="progTitle">Project Progress &amp; Deadlines</h2>
                            <p className="card-sub">Active projects sorted by scheduled deliverable date</p>
                        </div>
                        <NavLink to="/projects" className="link">
                            All projects <svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg>
                        </NavLink>
                    </div>

                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Project Name</th>
                                    <th scope="col">Client</th>
                                    <th scope="col">Rate / Budget</th>
                                    <th scope="col">Deadline</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {projects.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-8 text-2">
                                            No projects found. Click "+ New project" to start one.
                                        </td>
                                    </tr>
                                ) : (
                                    projects.map((proj) => {
                                        const initials = proj.name.substring(0, 2).toUpperCase()
                                        const statusInfo = STATUS_MAP[proj.status] || { label: proj.status, cls: 'is-open' }
                                        return (
                                            <tr 
                                                key={proj.id}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => navigate(`/projects/${proj.id}`)}
                                            >
                                                <td>
                                                    <span className="who">
                                                        <span className="project-logo is-yellow">{initials}</span>
                                                        <span>
                                                            <strong>
                                                                <NavLink to={`/projects/${proj.id}`} onClick={(e) => e.stopPropagation()}>
                                                                    {proj.name}
                                                                </NavLink>
                                                            </strong>
                                                            <small className="t-3">
                                                                {proj.billing_type === 'hourly' 
                                                                    ? `Hourly @ ${proj.currency_code || 'USD'} ${proj.rate || proj.hourly_rate || 0}/hr` 
                                                                    : 'Fixed Milestone Contract'}
                                                            </small>
                                                        </span>
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className="who">
                                                        <span className="thumb">
                                                            {(proj.client?.company_name || proj.client?.name || 'CL').substring(0, 2).toUpperCase()}
                                                        </span>
                                                        <span>{proj.client?.company_name || proj.client?.name || '-'}</span>
                                                    </span>
                                                </td>
                                                <td className="mono fw-6">
                                                    {proj.billing_type === 'hourly'
                                                        ? `${proj.currency_code} ${proj.rate || proj.hourly_rate || 0}/h`
                                                        : `${proj.currency_code} ${Number(proj.budget || proj.rate || 0).toLocaleString()}`}
                                                </td>
                                                <td className="mono">
                                                    {proj.deadline ? new Date(proj.deadline).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : (proj.end_date || 'Ongoing')}
                                                </td>
                                                <td>
                                                    <span className={`status ${statusInfo.cls}`}>
                                                        {statusInfo.label}
                                                    </span>
                                                </td>
                                            </tr>
                                        )
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="card span-4 xl-12" aria-labelledby="statusTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="statusTitle">Contracts by billing</h2>
                            <p className="card-sub">Active portfolio allocation</p>
                        </div>
                    </div>

                    <div className="donut-wrap p-4 text-center">
                        <div className="donut-center my-4">
                            <span className="num fw-6 text-3xl font-mono block">{projects.length}</span>
                            <small className="t-3 uppercase tracking-wider text-xs">Total Projects</small>
                        </div>
                    </div>

                    <ul className="legend legend--rows mt-4">
                        <li>
                            <span className="mark c-ink" />
                            Hourly Rate Contracts
                            <b className="num">{projects.filter(p => p.billing_type === 'hourly').length}</b>
                        </li>
                        <li>
                            <span className="mark c-blue" />
                            Fixed Milestone Projects
                            <b className="num">{projects.filter(p => p.billing_type === 'fixed').length}</b>
                        </li>
                        <li>
                            <span className="mark c-soft" />
                            Active In-Progress
                            <b className="num">{projects.filter(p => p.status === 'in_progress').length}</b>
                        </li>
                        <li>
                            <span className="mark c-pink" />
                            Completed &amp; Signed
                            <b className="num">{completedCount}</b>
                        </li>
                    </ul>
                </section>
            </div>

            {/* Upcoming Deadlines & Delivery Section */}
            <div className="grid">
                <section className="card span-6 xl-12" aria-labelledby="dueTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="dueTitle">Upcoming Project Deliverables</h2>
                            <p className="card-sub">Target delivery dates</p>
                        </div>
                    </div>

                    <ul className="list">
                        {projects.length === 0 ? (
                            <li className="t-sm t-3">No upcoming deliverables scheduled.</li>
                        ) : (
                            projects.slice(0, 4).map((p) => {
                                const dDate = p.deadline ? new Date(p.deadline) : null
                                const dayStr = dDate ? dDate.getDate() : '—'
                                const monStr = dDate ? dDate.toLocaleDateString('en-US', { month: 'short' }) : 'TBD'
                                return (
                                    <li key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/projects/${p.id}`)}>
                                        <span className="date-chip">
                                            <b>{dayStr}</b>
                                            <small>{monStr}</small>
                                        </span>
                                        <span className="grow">
                                            <span className="title font-bold">{p.name}</span>
                                            <span className="meta">{p.client?.company_name || p.client?.name || 'Client Project'} · {p.progress || 0}% complete</span>
                                        </span>
                                        <span className="badge">{p.billing_type}</span>
                                    </li>
                                )
                            })
                        )}
                    </ul>
                </section>

                <section className="card span-6 xl-12" aria-labelledby="actionsTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="actionsTitle">Deliverables &amp; Documentation</h2>
                            <p className="card-sub">Create specifications and file archives</p>
                        </div>
                    </div>

                    <ul className="list" role="list">
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-file"/></svg></span>
                            <div className="grow">
                                <NavLink to="/documents" className="title">Project BRD &amp; Proposal Creator</NavLink>
                                <span className="meta">Word document editor with inline images and printable PDF</span>
                            </div>
                            <NavLink to="/documents" className="btn btn--sm">Open</NavLink>
                        </li>
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-folder"/></svg></span>
                            <div className="grow">
                                <NavLink to="/files" className="title">Project File Manager</NavLink>
                                <span className="meta">Store credentials, source archives and contracts</span>
                            </div>
                            <NavLink to="/files" className="btn btn--sm">Open</NavLink>
                        </li>
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg></span>
                            <div className="grow">
                                <NavLink to="/invoices" className="title">Generate Hourly Invoice</NavLink>
                                <span className="meta">Calculate total hours, daily hours or tasks</span>
                            </div>
                            <NavLink to="/invoices" className="btn btn--sm">Bill</NavLink>
                        </li>
                    </ul>
                </section>
            </div>

            {/* Pica Native New Project Modal Dialog */}
            {dialogOpen && (
                <div 
                    className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setDialogOpen(false)}
                >
                    <dialog 
                        open 
                        className="modal max-w-lg w-full m-0 bg-surface border border-surface-3 rounded-2xl shadow-xl overflow-hidden" 
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleCreateProject}>
                            <div className="modal-head p-6 border-b border-surface-3 flex justify-between items-start">
                                <div>
                                    <h2 className="t-h2 font-display">New Studio Project</h2>
                                    <p className="t-sm text-3 mt-1">Configure hourly billing or fixed milestone deliverables.</p>
                                </div>
                                <button 
                                    type="button" 
                                    className="icon-btn icon-btn--sm" 
                                    onClick={() => setDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="field">
                                    <label className="label t-xs font-bold block mb-1">Project Name *</label>
                                    <input 
                                        className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                        required 
                                        placeholder="e.g. Roddy Tech E-Commerce Replatform" 
                                        value={projectForm.name}
                                        onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Client *</label>
                                        <PicaSelect
                                            value={projectForm.client_id}
                                            onChange={(e) => setProjectForm({ ...projectForm, client_id: e.target.value })}
                                            options={[
                                                { value: '', label: '-- Choose Client --' },
                                                ...clients.map(c => ({
                                                    value: c.id,
                                                    label: c.company_name || c.name,
                                                })),
                                            ]}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Billing Type</label>
                                        <PicaSelect
                                            value={projectForm.billing_type}
                                            onChange={(e) => setProjectForm({ ...projectForm, billing_type: e.target.value })}
                                            options={[
                                                { value: 'hourly', label: 'Hourly Rate ($/hr)' },
                                                { value: 'fixed', label: 'Fixed Price' },
                                            ]}
                                        />
                                    </div>
                                </div>

                                {projectForm.billing_type === 'hourly' ? (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="field">
                                            <label className="label t-xs font-bold block mb-1">Hourly Rate</label>
                                            <input 
                                                type="number"
                                                step="any"
                                                className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                                required 
                                                value={projectForm.hourly_rate}
                                                onChange={(e) => setProjectForm({ ...projectForm, hourly_rate: e.target.value })}
                                            />
                                        </div>

                                        <div className="field">
                                            <label className="label t-xs font-bold block mb-1">Currency</label>
                                            <PicaSelect 
                                                value={projectForm.currency_code}
                                                onChange={(e) => setProjectForm({ ...projectForm, currency_code: e.target.value })}
                                            >
                                                <option value="USD">USD ($)</option>
                                                <option value="EUR">EUR (€)</option>
                                                <option value="GBP">GBP (£)</option>
                                                <option value="INR">INR (₹)</option>
                                            </PicaSelect>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="field">
                                            <label className="label t-xs font-bold block mb-1">Total Fixed Budget</label>
                                            <input 
                                                type="number"
                                                step="any"
                                                className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                                required 
                                                value={projectForm.budget}
                                                onChange={(e) => setProjectForm({ ...projectForm, budget: e.target.value })}
                                            />
                                        </div>

                                        <div className="field">
                                            <label className="label t-xs font-bold block mb-1">Currency</label>
                                            <PicaSelect 
                                                value={projectForm.currency_code}
                                                onChange={(e) => setProjectForm({ ...projectForm, currency_code: e.target.value })}
                                            >
                                                <option value="USD">USD ($)</option>
                                                <option value="EUR">EUR (€)</option>
                                                <option value="GBP">GBP (£)</option>
                                                <option value="INR">INR (₹)</option>
                                            </PicaSelect>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Status</label>
                                        <PicaSelect 
                                            value={projectForm.status}
                                            onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
                                        >
                                            <option value="planning">Planning</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="on_hold">On Hold</option>
                                            <option value="completed">Completed</option>
                                        </PicaSelect>
                                    </div>

                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Target Deadline</label>
                                        <input 
                                            type="date"
                                            className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                            value={projectForm.deadline}
                                            onChange={(e) => setProjectForm({ ...projectForm, deadline: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="form-actions p-6 border-t border-surface-3 flex justify-end gap-3 bg-surface-2">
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
                                    {submitting ? 'Creating…' : 'Create Project'}
                                </button>
                            </div>
                        </form>
                    </dialog>
                </div>
            )}
        </div>
    )
}

export default ProjectsDashboard
