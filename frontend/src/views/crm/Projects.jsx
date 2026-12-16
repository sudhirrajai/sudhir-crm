import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import PicaSelect from '@/components/ui/PicaSelect'
import RichTextEditor from './components/RichTextEditor'
import {
    apiGetProjects,
    apiGetClients,
    apiGetCurrencies,
    apiCreateProject,
    apiUpdateProject,
    apiDeleteProject,
} from '@/services/CrmService'

const STATUS_FILTERS = [
    { key: 'ALL', label: 'All' },
    { key: 'in_progress', label: 'Active', cls: 'is-good' },
    { key: 'review', label: 'In Review', cls: 'is-wait' },
    { key: 'completed', label: 'Delivered', cls: 'is-good' },
    { key: 'not_started', label: 'Planning', cls: 'is-open' },
    { key: 'on_hold', label: 'On Hold', cls: 'is-alert' },
]

const Projects = () => {
    const navigate = useNavigate()
    const [projects, setProjects] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [selectedStatus, setSelectedStatus] = useState('ALL')
    const [search, setSearch] = useState('')

    // Modal state
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingProject, setEditingProject] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        client_id: '',
        name: '',
        description: '',
        billing_type: 'fixed',
        rate: '',
        currency_code: 'USD',
        budget: '',
        total_hours_logged: 0,
        status: 'in_progress',
        start_date: '',
        deadline: '',
        progress: 10,
        warranty_start_date: '',
        warranty_end_date: '',
        hosting_warranty_enabled: false,
        hosting_warranty_months: 6,
        warranty_terms: '',
    })

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [projResp, clientResp, currResp] = await Promise.all([
                apiGetProjects(),
                apiGetClients(),
                apiGetCurrencies(),
            ])
            setProjects(Array.isArray(projResp) ? projResp : (projResp?.projects || projResp?.data || []))
            setClients(Array.isArray(clientResp) ? clientResp : (clientResp?.clients || clientResp?.data || []))
            setCurrencies(Array.isArray(currResp) ? currResp : (currResp?.currencies || []))
        } catch (err) {
            console.error('Failed to fetch projects', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleClientChange = (clientId) => {
        const client = clients.find((c) => String(c.id) === String(clientId))
        setFormData({
            ...formData,
            client_id: clientId,
            currency_code: client?.currency_code || formData.currency_code,
        })
    }

    const handleOpenCreate = () => {
        setEditingProject(null)
        setFormData({
            client_id: clients[0]?.id || '',
            name: '',
            description: '',
            billing_type: 'fixed',
            rate: '',
            currency_code: clients[0]?.currency_code || 'USD',
            budget: '',
            total_hours_logged: 0,
            status: 'in_progress',
            start_date: new Date().toISOString().split('T')[0],
            deadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
            progress: 10,
            warranty_start_date: '',
            warranty_end_date: '',
            hosting_warranty_enabled: false,
            hosting_warranty_months: 6,
            warranty_terms: '',
        })
        setDialogOpen(true)
    }

    const handleOpenEdit = (project) => {
        setEditingProject(project)
        setFormData({
            client_id: project.client_id || '',
            name: project.name || '',
            description: project.description || '',
            billing_type: project.billing_type || 'fixed',
            rate: project.rate || '',
            currency_code: project.currency_code || 'USD',
            budget: project.budget || '',
            total_hours_logged: project.total_hours_logged || 0,
            status: project.status || 'in_progress',
            start_date: project.start_date ? project.start_date.split('T')[0] : '',
            deadline: project.deadline ? project.deadline.split('T')[0] : '',
            progress: project.progress || 0,
            warranty_start_date: project.warranty_start_date ? String(project.warranty_start_date).split('T')[0] : '',
            warranty_end_date: project.warranty_end_date ? String(project.warranty_end_date).split('T')[0] : '',
            hosting_warranty_enabled: Boolean(project.hosting_warranty_enabled),
            hosting_warranty_months: Number(project.hosting_warranty_months || 6),
            warranty_terms: project.warranty_terms || '',
        })
        setDialogOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            const payload = {
                client_id: formData.client_id,
                name: formData.name,
                description: formData.description || null,
                billing_type: formData.billing_type || 'fixed',
                rate: formData.rate === '' || formData.rate == null ? 0 : Number(formData.rate),
                currency_code: formData.currency_code || 'USD',
                budget: formData.budget === '' || formData.budget == null ? 0 : Number(formData.budget),
                total_hours_logged: formData.total_hours_logged === '' || formData.total_hours_logged == null ? 0 : Number(formData.total_hours_logged),
                status: formData.status || 'in_progress',
                start_date: formData.start_date ? formData.start_date.split('T')[0] : null,
                deadline: formData.deadline ? formData.deadline.split('T')[0] : null,
                progress: formData.progress === '' || formData.progress == null ? 0 : parseInt(formData.progress),
                warranty_start_date: formData.warranty_start_date ? formData.warranty_start_date.split('T')[0] : null,
                warranty_end_date: formData.warranty_end_date ? formData.warranty_end_date.split('T')[0] : null,
                hosting_warranty_enabled: Boolean(formData.hosting_warranty_enabled),
                hosting_warranty_months: Number(formData.hosting_warranty_months) || 6,
                warranty_terms: formData.warranty_terms || '',
            }
            if (editingProject) {
                await apiUpdateProject(editingProject.id, payload)
            } else {
                await apiCreateProject(payload)
            }
            setDialogOpen(false)
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to save project')
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this project?')) return
        try {
            await apiDeleteProject(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredProjects = useMemo(() => {
        return (Array.isArray(projects) ? projects : []).filter((p) => {
            const matchesStatus = selectedStatus === 'ALL' || p.status === selectedStatus
            const matchesSearch =
                !search ||
                p.name.toLowerCase().includes(search.toLowerCase()) ||
                (p.client?.company_name && p.client.company_name.toLowerCase().includes(search.toLowerCase()))
            return matchesStatus && matchesSearch
        })
    }, [projects, selectedStatus, search])

    const getStatusClass = (status) => {
        switch (status) {
            case 'in_progress':
                return 'is-good'
            case 'completed':
                return 'is-good'
            case 'review':
                return 'is-wait'
            case 'on_hold':
                return 'is-alert'
            case 'not_started':
                return 'is-open'
            default:
                return 'is-open'
        }
    }

    const activeCount = projects.filter((p) => p.status === 'in_progress' || p.status === 'review').length
    const deliveredCount = projects.filter((p) => p.status === 'completed').length

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Projects</h1>
                    <p className="lede">
                        {projects.length} deliverables · {activeCount} active, {deliveredCount} delivered.
                    </p>
                </div>
                <div className="page-actions">
                    <button type="button" className="btn btn--primary" onClick={handleOpenCreate}>
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New project
                    </button>
                </div>
            </div>

            {/* Pica Toolbar */}
            <div className="toolbar">
                <label className="search">
                    <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                    <span className="sr-only">Search projects</span>
                    <input
                        type="search"
                        placeholder="Search projects…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </label>
                <div className="chips" role="group" aria-label="Filter by state">
                    {STATUS_FILTERS.map((st) => (
                        <button
                            key={st.key}
                            type="button"
                            className="chip"
                            aria-pressed={selectedStatus === st.key}
                            onClick={() => setSelectedStatus(st.key)}
                        >
                            {st.label}
                        </button>
                    ))}
                </div>
                <span className="toolbar-end t-sm t-3">
                    <span className="num">{filteredProjects.length}</span> projects
                </span>
            </div>

            {/* Pica Projects Grid */}
            {loading && projects.length === 0 ? (
                <div className="card" style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                    <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                    <p className="t-sm t-3">Loading projects…</p>
                </div>
            ) : filteredProjects.length === 0 ? (
                <div className="card" style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                    <p className="t-sm t-3">No projects found for the selected filter.</p>
                </div>
            ) : (
                <div className="project-grid">
                    {filteredProjects.map((project) => {
                        const initials = project.name.substring(0, 2).toUpperCase()
                        const clientName = project.client?.company_name || project.client?.name || 'Unassigned'
                        const isHourly = project.billing_type === 'hourly'
                        const rateOrBudget = isHourly
                            ? `Hourly @ ${project.currency_code} ${project.rate || 0}/hr`
                            : `Fixed ${project.currency_code} ${Number(project.budget || project.rate || 0).toLocaleString()}`

                        return (
                            <div className="card project-card" key={project.id} style={{ display: 'flex', flexDirection: 'column' }}>
                                <div
                                    className="project-top"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => navigate(`/projects/${project.id}`)}
                                >
                                    <span className="project-logo is-yellow">{initials}</span>
                                    <div className="grow">
                                        <h3 className="card-title">
                                            <Link to={`/projects/${project.id}`} onClick={(e) => e.stopPropagation()}>
                                                {project.name}
                                            </Link>
                                        </h3>
                                        <p className="card-sub">{clientName} · {rateOrBudget}</p>
                                    </div>
                                    <span className={`status ${getStatusClass(project.status)}`}>
                                        {project.status.replace('_', ' ')}
                                    </span>
                                </div>

                                <div
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => navigate(`/projects/${project.id}`)}
                                >
                                    <div className="row between t-sm">
                                        <span className="t-3">Progress</span>
                                        <span className="num">{project.progress || 0}%</span>
                                    </div>
                                    <span
                                        className="bar bar--sm mt-2"
                                        style={{ '--v': `${project.progress || 0}%`, '--c': 'var(--chart-ink)' }}
                                    >
                                        <span></span>
                                    </span>
                                </div>

                                <div className="project-meta mt-auto pt-3">
                                    <div className="row gap-1">
                                        <Link
                                            to={`/projects/${project.id}`}
                                            className="btn btn--sm"
                                            title="View Details & Completion Report"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-doc"/></svg>
                                            Details &amp; Report
                                        </Link>
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            title="Edit Project"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                handleOpenEdit(project)
                                            }}
                                        >
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            title="Delete Project"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                handleDelete(project.id)
                                            }}
                                        >
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                        </button>
                                    </div>
                                    <span className="row gap-1 t-xs t-3">
                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-calendar"/></svg>
                                        {project.deadline
                                            ? `Due ${new Date(project.deadline).toLocaleDateString('en-GB', {
                                                  day: '2-digit',
                                                  month: 'short',
                                                  year: 'numeric',
                                              })}`
                                            : 'No deadline'}
                                    </span>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Pica Native Project Modal */}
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
                    <div className="modal modal--wide" style={{ display: 'block', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}>
                        <form onSubmit={handleSave}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingProject ? 'Edit Project Deliverable' : 'New Project Deliverable'}</h2>
                                    <p>Define scope, client billing model, and currency.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    <span className="sr-only">Close</span>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field full">
                                    <label className="label">Project Title *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. Next.js SaaS MVP or E-Commerce Backend"
                                    />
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
                                    <label className="label">Billing Currency *</label>
                                    <PicaSelect
                                        value={formData.currency_code}
                                        onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                        options={(Array.isArray(currencies) ? currencies : []).map((curr) => ({
                                            value: curr.code,
                                            label: `${curr.code} (${curr.symbol})`,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Billing Model</label>
                                    <PicaSelect
                                        value={formData.billing_type}
                                        onChange={(e) => setFormData({ ...formData, billing_type: e.target.value })}
                                        options={[
                                            { value: 'fixed', label: 'Fixed Milestone Price' },
                                            { value: 'hourly', label: 'Hourly Rate' },
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">
                                        {formData.billing_type === 'hourly' ? 'Hourly Rate *' : 'Total Budget *'}
                                    </label>
                                    <div className="input-group">
                                        <span className="affix">{formData.currency_code}</span>
                                        <input
                                            className="control"
                                            type="number"
                                            step="any"
                                            required
                                            value={formData.billing_type === 'hourly' ? formData.rate : formData.budget}
                                            onChange={(e) => {
                                                const val = e.target.value
                                                if (formData.billing_type === 'hourly') {
                                                    setFormData({ ...formData, rate: val, budget: val })
                                                } else {
                                                    setFormData({ ...formData, budget: val, rate: val })
                                                }
                                            }}
                                            placeholder="50"
                                        />
                                    </div>
                                </div>

                                <div className="field">
                                    <label className="label">Start Date</label>
                                    <input
                                        className="control"
                                        type="date"
                                        value={formData.start_date}
                                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Deadline Date</label>
                                    <input
                                        className="control"
                                        type="date"
                                        value={formData.deadline}
                                        onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={formData.status}
                                        onChange={(e) => {
                                            const nextStatus = e.target.value
                                            setFormData((prev) => ({
                                                ...prev,
                                                status: nextStatus,
                                                progress: nextStatus === 'completed' ? 100 : prev.progress,
                                            }))
                                        }}
                                        options={[
                                            { value: 'not_started', label: 'Planning' },
                                            { value: 'in_progress', label: 'Active / In Progress' },
                                            { value: 'review', label: 'In Review' },
                                            { value: 'completed', label: 'Delivered' },
                                            { value: 'on_hold', label: 'On Hold' },
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Completion Progress ({formData.progress}%)</label>
                                    <input
                                        className="range"
                                        type="range"
                                        min="0"
                                        max="100"
                                        value={formData.progress}
                                        onChange={(e) => {
                                            const nextProg = parseInt(e.target.value) || 0
                                            setFormData((prev) => ({
                                                ...prev,
                                                progress: nextProg,
                                                status: nextProg === 100 ? 'completed' : prev.status === 'completed' ? 'in_progress' : prev.status,
                                            }))
                                        }}
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Description / Scope</label>
                                    <textarea
                                        className="control"
                                        rows="3"
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Project deliverables, repository links, tech stack details…"
                                    />
                                </div>

                                <div className="field full" style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--surface-3)' }}>
                                    <label className="label" style={{ fontSize: '0.9rem' }}>Warranty &amp; Hosting Code Coverage</label>
                                </div>

                                <div className="field">
                                    <label className="label">Warranty Start Date</label>
                                    <input
                                        type="date"
                                        className="control"
                                        value={formData.warranty_start_date}
                                        onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Warranty End Date</label>
                                    <input
                                        type="date"
                                        className="control"
                                        value={formData.warranty_end_date}
                                        onChange={(e) => setFormData({ ...formData, warranty_end_date: e.target.value })}
                                    />
                                </div>

                                <div className="field full">
                                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', padding: '0.75rem', background: 'var(--surface-2)', borderRadius: '8px' }}>
                                        <label className="row gap-2" style={{ alignItems: 'center', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem' }}>
                                            <input
                                                type="checkbox"
                                                checked={formData.hosting_warranty_enabled}
                                                onChange={(e) => setFormData({ ...formData, hosting_warranty_enabled: e.target.checked })}
                                            />
                                            Include One-Time Code Warranty on Hosting Plan Purchase
                                        </label>
                                        {formData.hosting_warranty_enabled && (
                                            <div className="row gap-2" style={{ alignItems: 'center' }}>
                                                <span className="t-xs t-2">Bonus Term (Months):</span>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={120}
                                                    className="control"
                                                    style={{ width: '80px', height: '32px' }}
                                                    value={formData.hosting_warranty_months}
                                                    onChange={(e) => setFormData({ ...formData, hosting_warranty_months: e.target.value })}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="field full">
                                    <label className="label">Warranty Terms (Displayed to Client via Link)</label>
                                    <RichTextEditor
                                        value={formData.warranty_terms}
                                        onChange={(html) => setFormData((prev) => ({ ...prev, warranty_terms: html }))}
                                        placeholder="Specify bug-fix scope, SLA, exclusions, and hosting code warranty conditions…"
                                    />
                                </div>
                            </div>

                            <div className="form-actions">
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
                                    {submitting ? 'Saving…' : editingProject ? 'Update Project' : 'Create Project'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Projects