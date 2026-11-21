import { useState, useEffect } from 'react'
import {
    Card,
    Button,
    Input,
    Tag,
    Progress,
    Dialog,
    Spinner,
    toast,
    Notification,
} from '@/components/ui'
import {
    PiBriefcaseDuotone,
    PiPlusBold,
    PiCalendarDuotone,
    PiClockDuotone,
    PiPencilSimpleBold,
    PiTrashBold,
    PiBuildingsBold,
} from 'react-icons/pi'
import {
    apiGetProjects,
    apiGetClients,
    apiGetCurrencies,
    apiCreateProject,
    apiUpdateProject,
    apiDeleteProject,
} from '@/services/CrmService'

const STATUSES = [
    { key: 'ALL', label: 'All Projects' },
    { key: 'in_progress', label: 'In Progress', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
    { key: 'review', label: 'In Review', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
    { key: 'completed', label: 'Completed', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
    { key: 'not_started', label: 'Not Started', color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
    { key: 'on_hold', label: 'On Hold', color: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' },
]

const Projects = () => {
    const [projects, setProjects] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [selectedStatus, setSelectedStatus] = useState('ALL')

    // Modal state
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingProject, setEditingProject] = useState(null)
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
    })

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [projResp, clientResp, currResp] = await Promise.all([
                apiGetProjects(),
                apiGetClients(),
                apiGetCurrencies(),
            ])
            setProjects(projResp)
            setClients(clientResp)
            setCurrencies(currResp)
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    Failed to fetch projects
                </Notification>,
            )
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
        })
        setDialogOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            if (editingProject) {
                await apiUpdateProject(editingProject.id, formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Project updated successfully!
                    </Notification>,
                )
            } else {
                await apiCreateProject(formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Project created successfully!
                    </Notification>,
                )
            }
            setDialogOpen(false)
            fetchAll()
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    {err?.response?.data?.message || 'Failed to save project'}
                </Notification>,
            )
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this project?')) return
        try {
            await apiDeleteProject(id)
            toast.push(
                <Notification type="success" title="Deleted">
                    Project deleted successfully
                </Notification>,
            )
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredProjects = projects.filter((p) => {
        if (selectedStatus === 'ALL') return true
        return p.status === selectedStatus
    })

    const statusBadgeClass = (status) => {
        const item = STATUSES.find((s) => s.key === status)
        return item?.color || 'bg-gray-100 text-gray-700'
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <PiBriefcaseDuotone className="text-primary-600 text-2xl" /> Freelancer Deliverables & Projects
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Track scopes, hourly logs, budgets, and milestones per client currency.
                    </p>
                </div>
                <Button variant="solid" onClick={handleOpenCreate} className="flex items-center gap-1.5">
                    <PiPlusBold /> Add New Project
                </Button>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2">
                {STATUSES.map((st) => (
                    <Tag
                        key={st.key}
                        className={`cursor-pointer px-3 py-1.5 font-semibold text-xs ${
                            selectedStatus === st.key ? 'bg-primary-600 text-white' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                        onClick={() => setSelectedStatus(st.key)}
                    >
                        {st.label}
                    </Tag>
                ))}
            </div>

            {/* Project Cards Grid */}
            {loading ? (
                <div className="flex h-64 items-center justify-center">
                    <Spinner size={36} />
                </div>
            ) : filteredProjects.length === 0 ? (
                <div className="text-center py-16 text-gray-500 text-sm bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                    No projects found for the selected status.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredProjects.map((project) => (
                        <Card
                            key={project.id}
                            className="border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                    <h4 className="font-bold text-base text-gray-900 dark:text-gray-100">
                                        {project.name}
                                    </h4>
                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize whitespace-nowrap ${statusBadgeClass(project.status)}`}>
                                        {project.status.replace('_', ' ')}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-3">
                                    <PiBuildingsBold className="text-gray-400" />
                                    <span className="font-medium text-gray-700 dark:text-gray-300">
                                        {project.client?.company_name || project.client?.name || 'Unassigned'}
                                    </span>
                                    <span>•</span>
                                    <span className="px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                                        {project.currency_code}
                                    </span>
                                </div>

                                {project.description && (
                                    <p className="text-xs text-gray-500 line-clamp-2 mb-4">
                                        {project.description}
                                    </p>
                                )}

                                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/60 mb-4">
                                    <div>
                                        <span className="text-[11px] text-gray-500 block uppercase font-medium">Billing</span>
                                        <span className="text-xs font-semibold capitalize text-gray-900 dark:text-gray-100">
                                            {project.billing_type}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[11px] text-gray-500 block uppercase font-medium">Budget / Rate</span>
                                        <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                            {project.currency_code} {Number(project.budget || project.rate).toLocaleString()}
                                        </span>
                                    </div>
                                </div>

                                <div className="mb-4">
                                    <div className="flex justify-between items-center text-xs mb-1.5">
                                        <span className="text-gray-500 font-medium">Completion Progress</span>
                                        <span className="font-bold text-gray-900 dark:text-gray-100">{project.progress}%</span>
                                    </div>
                                    <Progress percent={project.progress} size="sm" />
                                </div>
                            </div>

                            <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-400">
                                <div className="flex items-center gap-1">
                                    <PiCalendarDuotone />
                                    <span>Due: {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'No date'}</span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Button
                                        size="xs"
                                        variant="default"
                                        icon={<PiPencilSimpleBold />}
                                        onClick={() => handleOpenEdit(project)}
                                    />
                                    <Button
                                        size="xs"
                                        variant="default"
                                        className="text-rose-600 hover:text-rose-700"
                                        icon={<PiTrashBold />}
                                        onClick={() => handleDelete(project.id)}
                                    />
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* Create / Edit Dialog */}
            <Dialog isOpen={dialogOpen} onClose={() => setDialogOpen(false)} width={600}>
                <div className="p-2">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">
                        {editingProject ? 'Edit Project' : 'Create New Project'}
                    </h4>
                    <p className="text-xs text-gray-500 mb-4">
                        Define project scope, billing model, and currency.
                    </p>

                    <form onSubmit={handleSave} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Project Title *
                            </label>
                            <Input
                                required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g. Next.js SaaS MVP or E-Commerce Backend"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Client *
                                </label>
                                <select
                                    required
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.client_id}
                                    onChange={(e) => handleClientChange(e.target.value)}
                                >
                                    <option value="">-- Select Client --</option>
                                    {clients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.company_name || c.name} ({c.currency_code})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Currency *
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.currency_code}
                                    onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                >
                                    {currencies.map((curr) => (
                                        <option key={curr.code} value={curr.code}>
                                            {curr.symbol} {curr.code}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Billing Model
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.billing_type}
                                    onChange={(e) => setFormData({ ...formData, billing_type: e.target.value })}
                                >
                                    <option value="fixed">Fixed Price</option>
                                    <option value="hourly">Hourly Rate</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Budget / Rate *
                                </label>
                                <Input
                                    type="number"
                                    step="any"
                                    required
                                    value={formData.budget || formData.rate}
                                    onChange={(e) => setFormData({ ...formData, budget: e.target.value, rate: e.target.value })}
                                    placeholder="5000"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Status
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                >
                                    <option value="not_started">Not Started</option>
                                    <option value="in_progress">In Progress</option>
                                    <option value="review">In Review</option>
                                    <option value="completed">Completed</option>
                                    <option value="on_hold">On Hold</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Progress ({formData.progress}%)
                                </label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    className="w-full mt-2 accent-primary-600 cursor-pointer"
                                    value={formData.progress}
                                    onChange={(e) => setFormData({ ...formData, progress: Number(e.target.value) })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Start Date
                                </label>
                                <Input
                                    type="date"
                                    value={formData.start_date}
                                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Target Deadline
                                </label>
                                <Input
                                    type="date"
                                    value={formData.deadline}
                                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Project Description
                            </label>
                            <textarea
                                rows={2}
                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Core technical requirements, repo links, milestone breakdowns..."
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                            <Button type="button" variant="default" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="solid">
                                {editingProject ? 'Update Project' : 'Create Project'}
                            </Button>
                        </div>
                    </form>
                </div>
            </Dialog>
        </div>
    )
}

export default Projects
