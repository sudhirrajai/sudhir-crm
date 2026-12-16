import { useState, useEffect, useMemo } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import PicaSelect from '@/components/ui/PicaSelect'
import NativeFileViewer, { getFileDownloadUrl } from './components/NativeFileViewer'
import RichTextEditor from './components/RichTextEditor'
import TrackerKanbanBoard from './components/TrackerKanbanBoard'
import {
    apiGetProject,
    apiUpdateProject,
    apiGetDocuments,
    apiUpdateDocument,
    apiGetFiles,
    apiUpdateFile,
    apiCreateProjectTimeLog,
    apiUpdateTimeLog,
    apiPauseTimeLog,
    apiResumeTimeLog,
    apiStopTimeLog,
    apiDeleteTimeLog,
    apiShareProjectWarranty,
} from '@/services/CrmService'
import { PiEyeBold, PiShieldCheckFill, PiCopyBold, PiArrowSquareOutBold } from 'react-icons/pi'

const PRIORITY_CLASSES = {
    high: 'is-high',
    medium: 'is-med',
    low: '',
}

const TASK_COLUMNS = [
    { key: 'todo', title: 'To Do', markClass: 'c-soft' },
    { key: 'in_progress', title: 'In Progress', markClass: 'c-blue' },
    { key: 'review', title: 'In Review', markClass: 'c-pink' },
    { key: 'done', title: 'Done', markClass: 'c-yellow' },
]

const getTaskStatus = (task) => {
    if (task?.status && TASK_COLUMNS.some((c) => c.key === task.status)) return task.status
    return task?.completed ? 'done' : 'todo'
}

const ProjectDetail = () => {
    const { id } = useParams()
    const navigate = useNavigate()

    const [project, setProject] = useState(null)
    const [trackerConnected, setTrackerConnected] = useState(false)
    const [warrantyModalOpen, setWarrantyModalOpen] = useState(false)
    const [warrantySaving, setWarrantySaving] = useState(false)
    const [warrantyCopied, setWarrantyCopied] = useState(false)
    const [warrantyForm, setWarrantyForm] = useState({
        warranty_start_date: '',
        warranty_end_date: '',
        hosting_warranty_enabled: false,
        hosting_warranty_months: 6,
        warranty_terms: '',
    })
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)
    const [viewerFile, setViewerFile] = useState(null)

    // Modals & Task View
    const [taskViewMode, setTaskViewMode] = useState('kanban') // 'kanban' | 'list'
    const [draggedTaskId, setDraggedTaskId] = useState(null)
    const [taskModalOpen, setTaskModalOpen] = useState(false)
    const [editingTask, setEditingTask] = useState(null)
    const [taskSaving, setTaskSaving] = useState(false)
    const [newTask, setNewTask] = useState({
        title: '',
        description: '',
        category: 'Development',
        priority: 'medium',
        status: 'todo',
        assignee: 'Lead Engineer',
        due_date: '',
    })

    const [milestoneModalOpen, setMilestoneModalOpen] = useState(false)
    const [editingMilestone, setEditingMilestone] = useState(null)
    const [milestoneSaving, setMilestoneSaving] = useState(false)
    const [newMilestone, setNewMilestone] = useState({
        title: '',
        target_date: new Date().toISOString().split('T')[0],
        status: 'pending',
    })

    const [hoursModalOpen, setHoursModalOpen] = useState(false)
    const [hoursToAdd, setHoursToAdd] = useState('')
    const [hoursSaving, setHoursSaving] = useState(false)

    // Time Tracker & Manual Time Logs
    const [timerTaskDesc, setTimerTaskDesc] = useState('')
    const [timerSaving, setTimerSaving] = useState(false)
    const [nowTick, setNowTick] = useState(Date.now())
    const [timeLogModalOpen, setTimeLogModalOpen] = useState(false)
    const [editingTimeLog, setEditingTimeLog] = useState(null)
    const [timeLogSaving, setTimeLogSaving] = useState(false)
    const [timeLogForm, setTimeLogForm] = useState({
        task_description: '',
        log_date: new Date().toISOString().split('T')[0],
        hours: '1',
        minutes: '0',
        is_billable: true,
    })

    // Link Existing Docs / Files Modal
    const [linkModalType, setLinkModalType] = useState(null) // 'doc' | 'file' | null
    const [availableItems, setAvailableItems] = useState([])
    const [linkSearch, setLinkSearch] = useState('')
    const [loadingAvailable, setLoadingAvailable] = useState(false)
    const [linkingId, setLinkingId] = useState(null)

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') {
                setTaskModalOpen(false)
                setMilestoneModalOpen(false)
                setEditProjectModalOpen(false)
                setHoursModalOpen(false)
                setTimeLogModalOpen(false)
                setLinkModalType(null)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [])

    const timeLogs = project?.time_logs || []
    const activeTimerLog = useMemo(
        () => timeLogs.find((l) => l.status === 'running' || l.status === 'paused') || null,
        [timeLogs]
    )

    useEffect(() => {
        if (!activeTimerLog || activeTimerLog.status !== 'running') return
        const interval = setInterval(() => setNowTick(Date.now()), 1000)
        return () => clearInterval(interval)
    }, [activeTimerLog?.id, activeTimerLog?.status])

    const getLiveSeconds = (log) => {
        if (!log) return 0
        let total = Number(log.duration_seconds || 0)
        if (log.status === 'running' && log.started_at) {
            const startedMs = new Date(log.started_at).getTime()
            if (!Number.isNaN(startedMs)) {
                total += Math.max(0, Math.floor((nowTick - startedMs) / 1000))
            }
        }
        return total
    }

    const formatHMS = (secs) => {
        const s = Math.max(0, Math.floor(secs))
        const h = Math.floor(s / 3600)
        const m = Math.floor((s % 3600) / 60)
        const rem = s % 60
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
    }

    const formatDurationShort = (secs) => {
        const s = Math.max(0, Math.floor(secs))
        const h = Math.floor(s / 3600)
        const m = Math.floor((s % 3600) / 60)
        if (h === 0 && m === 0) return `${s}s`
        if (h === 0) return `${m}m`
        return `${h}h ${m}m`
    }

    const handleStartTimer = async (e) => {
        e?.preventDefault()
        if (!project) return
        const desc = timerTaskDesc.trim() || `${project.name} - Work Session`
        setTimerSaving(true)
        try {
            await apiCreateProjectTimeLog(project.id, {
                mode: 'timer',
                task_description: desc,
                log_date: new Date().toISOString().split('T')[0],
                is_billable: true,
            })
            setTimerTaskDesc('')
            setNowTick(Date.now())
            await fetchProject(true)
        } catch (err) {
            alert('Failed to start timer: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setTimerSaving(false)
        }
    }

    const handlePauseTimer = async (logId) => {
        setTimerSaving(true)
        try {
            await apiPauseTimeLog(logId)
            await fetchProject(true)
        } catch (err) {
            alert('Failed to pause timer: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setTimerSaving(false)
        }
    }

    const handleResumeTimer = async (logId) => {
        setTimerSaving(true)
        try {
            await apiResumeTimeLog(logId)
            setNowTick(Date.now())
            await fetchProject(true)
        } catch (err) {
            alert('Failed to resume timer: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setTimerSaving(false)
        }
    }

    const handleStopTimer = async (logId) => {
        setTimerSaving(true)
        try {
            await apiStopTimeLog(logId)
            await fetchProject(true)
        } catch (err) {
            alert('Failed to stop timer: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setTimerSaving(false)
        }
    }

    const handleOpenCreateTimeLog = () => {
        setEditingTimeLog(null)
        setTimeLogForm({
            task_description: '',
            log_date: new Date().toISOString().split('T')[0],
            hours: '1',
            minutes: '0',
            is_billable: true,
        })
        setTimeLogModalOpen(true)
    }

    const handleOpenEditTimeLog = (log) => {
        const totalSecs = Number(log.duration_seconds || 0)
        const h = Math.floor(totalSecs / 3600)
        const m = Math.round((totalSecs % 3600) / 60)
        setEditingTimeLog(log)
        setTimeLogForm({
            task_description: log.task_description || '',
            log_date: log.log_date ? String(log.log_date).split('T')[0] : new Date().toISOString().split('T')[0],
            hours: String(h),
            minutes: String(m),
            is_billable: log.is_billable !== false,
        })
        setTimeLogModalOpen(true)
    }

    const handleSaveTimeLog = async (e) => {
        e.preventDefault()
        if (!project || !timeLogForm.task_description.trim()) return
        setTimeLogSaving(true)
        const payload = {
            mode: 'manual',
            task_description: timeLogForm.task_description.trim(),
            log_date: timeLogForm.log_date,
            hours: parseFloat(timeLogForm.hours) || 0,
            minutes: parseFloat(timeLogForm.minutes) || 0,
            is_billable: !!timeLogForm.is_billable,
        }
        try {
            if (editingTimeLog) {
                await apiUpdateTimeLog(editingTimeLog.id, payload)
            } else {
                await apiCreateProjectTimeLog(project.id, payload)
            }
            setTimeLogModalOpen(false)
            setEditingTimeLog(null)
            await fetchProject(true)
        } catch (err) {
            alert('Failed to save time log: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setTimeLogSaving(false)
        }
    }

    const handleDeleteTimeLog = async (logId) => {
        if (!window.confirm('Delete this time log?')) return
        try {
            await apiDeleteTimeLog(logId)
            await fetchProject(true)
        } catch (err) {
            alert('Failed to delete time log: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        }
    }

    const [editProjectModalOpen, setEditProjectModalOpen] = useState(false)
    const [editForm, setEditForm] = useState({
        name: '',
        description: '',
        status: 'in_progress',
        billing_type: 'fixed',
        budget: 0,
        rate: 0,
        currency_code: 'USD',
        total_hours_logged: 0,
        start_date: '',
        deadline: '',
    })

    const fetchProject = async (silent = false) => {
        try {
            if (!silent) setLoading(true)
            setError(null)
            const data = await apiGetProject(id)
            if (data) {
                setProject(data)
                setEditForm({
                    name: data.name || '',
                    description: data.description || '',
                    status: data.status || 'in_progress',
                    billing_type: data.billing_type || 'fixed',
                    budget: data.budget || 0,
                    rate: data.rate || 0,
                    currency_code: data.currency_code || 'USD',
                    total_hours_logged: data.total_hours_logged || 0,
                    start_date: data.start_date ? data.start_date.split('T')[0] : '',
                    deadline: data.deadline ? data.deadline.split('T')[0] : '',
                })
            } else {
                setError('Project not found')
            }
        } catch (err) {
            setError(err?.response?.data?.message || err?.message || 'Failed to load project details')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (id) {
            fetchProject()
        }
    }, [id])

    // Tasks calculation
    const tasks = useMemo(() => project?.tasks || [], [project])
    const completedTasksCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks])
    const totalTasksCount = tasks.length
    const progressPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : (project?.progress || 0)

    // Milestones calculation
    const milestones = useMemo(() => project?.milestones || [], [project])
    const reachedMilestonesCount = useMemo(() => milestones.filter((m) => m.status === 'reached').length, [milestones])

    // Toggle Task completion
    const handleToggleTask = async (taskId) => {
        if (!project) return
        const updatedTasks = tasks.map((t) => {
            if (t.id === taskId) {
                const nextCompleted = !t.completed
                return { ...t, completed: nextCompleted, status: nextCompleted ? 'done' : 'todo' }
            }
            return t
        })

        const newCompleted = updatedTasks.filter((t) => t.completed).length
        const newProgress = Math.round((newCompleted / updatedTasks.length) * 100)
        const newStatus = newProgress === 100 ? 'completed' : project.status === 'not_started' ? 'in_progress' : project.status

        setProject((prev) => ({
            ...prev,
            tasks: updatedTasks,
            progress: newProgress,
            status: newStatus,
        }))

        try {
            await apiUpdateProject(project.id, {
                tasks: updatedTasks,
                progress: newProgress,
                status: newStatus,
            })
        } catch (err) {
            console.error('Failed to update task status', err)
        }
    }

    // Move Task across Kanban columns
    const handleMoveTaskStatus = async (taskId, targetStatus) => {
        if (!project) return
        const currentTask = tasks.find((t) => String(t.id) === String(taskId))
        if (!currentTask || getTaskStatus(currentTask) === targetStatus) return

        const nextCompleted = targetStatus === 'done'
        const updatedTasks = tasks.map((t) =>
            String(t.id) === String(taskId)
                ? { ...t, status: targetStatus, completed: nextCompleted }
                : t
        )

        const newCompleted = updatedTasks.filter((t) => t.completed).length
        const newProgress = updatedTasks.length > 0 ? Math.round((newCompleted / updatedTasks.length) * 100) : 0
        const newStatus = newProgress === 100 ? 'completed' : project.status === 'not_started' ? 'in_progress' : project.status

        setProject((prev) => ({
            ...prev,
            tasks: updatedTasks,
            progress: newProgress,
            status: newStatus,
        }))

        try {
            await apiUpdateProject(project.id, {
                tasks: updatedTasks,
                progress: newProgress,
                status: newStatus,
            })
        } catch (err) {
            console.error('Failed to move task', err)
            alert('Failed to move task: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        }
    }

    const handleOpenCreateTask = (defaultStatus = 'todo') => {
        const statusKey = typeof defaultStatus === 'string' ? defaultStatus : 'todo'
        setEditingTask(null)
        setNewTask({ title: '', description: '', category: 'Development', priority: 'medium', status: statusKey, assignee: 'Lead Engineer', due_date: '' })
        setTaskModalOpen(true)
    }

    const handleOpenEditTask = (task) => {
        setEditingTask(task)
        setNewTask({
            title: task.title || '',
            description: task.description || '',
            category: task.category || 'Development',
            priority: task.priority || 'medium',
            status: getTaskStatus(task),
            assignee: task.assignee || 'Lead Engineer',
            due_date: task.due_date || '',
        })
        setTaskModalOpen(true)
    }

    // Create or Update Task
    const handleSaveTask = async (e) => {
        e.preventDefault()
        if (!newTask.title.trim() || !project) return

        const taskStatus = newTask.status || 'todo'
        const isDone = taskStatus === 'done'

        let updatedTasks
        if (editingTask) {
            updatedTasks = tasks.map((t) =>
                t.id === editingTask.id
                    ? {
                          ...t,
                          title: newTask.title.trim(),
                          description: newTask.description || '',
                          category: newTask.category.trim() || 'General',
                          priority: newTask.priority,
                          status: taskStatus,
                          completed: isDone,
                          assignee: newTask.assignee.trim() || 'Lead',
                          due_date: newTask.due_date || null,
                      }
                    : t
            )
        } else {
            const item = {
                id: 't_' + Date.now(),
                title: newTask.title.trim(),
                description: newTask.description || '',
                category: newTask.category.trim() || 'General',
                priority: newTask.priority,
                status: taskStatus,
                assignee: newTask.assignee.trim() || 'Lead',
                due_date: newTask.due_date || null,
                completed: isDone,
            }
            updatedTasks = [...tasks, item]
        }

        const newCompleted = updatedTasks.filter((t) => t.completed).length
        const newProgress = updatedTasks.length > 0 ? Math.round((newCompleted / updatedTasks.length) * 100) : 0

        try {
            setTaskSaving(true)
            const updated = await apiUpdateProject(project.id, {
                tasks: updatedTasks,
                progress: newProgress,
            })
            setProject((prev) => ({
                ...prev,
                ...updated,
                tasks: updated?.tasks ?? updatedTasks,
                progress: updated?.progress ?? newProgress,
            }))
            setTaskModalOpen(false)
            setEditingTask(null)
            setNewTask({ title: '', description: '', category: 'Development', priority: 'medium', status: 'todo', assignee: 'Lead Engineer', due_date: '' })
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to save task')
        } finally {
            setTaskSaving(false)
        }
    }

    // Delete Task
    const handleDeleteTask = async (taskId) => {
        const updatedTasks = tasks.filter((t) => t.id !== taskId)
        const newCompleted = updatedTasks.filter((t) => t.completed).length
        const newProgress = updatedTasks.length > 0 ? Math.round((newCompleted / updatedTasks.length) * 100) : 0

        setProject((prev) => ({
            ...prev,
            tasks: updatedTasks,
            progress: newProgress,
        }))

        try {
            await apiUpdateProject(project.id, {
                tasks: updatedTasks,
                progress: newProgress,
            })
        } catch (err) {
            console.error('Failed to delete task', err)
        }
    }

    // Link Existing Document or File to this Project
    const handleOpenLinkModal = async (type) => {
        setLinkModalType(type)
        setLinkSearch('')
        setAvailableItems([])
        setLoadingAvailable(true)
        try {
            if (type === 'doc') {
                const res = await apiGetDocuments()
                const docs = Array.isArray(res) ? res : (res?.documents || res?.data || [])
                setAvailableItems(docs)
            } else {
                const res = await apiGetFiles({ folder_id: 'all' })
                const files = Array.isArray(res) ? res : (res?.files || res?.data || [])
                setAvailableItems(files)
            }
        } catch (err) {
            console.error('Failed to load items for linking', err)
            alert('Failed to load items: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setLoadingAvailable(false)
        }
    }

    const handleToggleLinkItem = async (item, shouldLink) => {
        if (!project) return
        setLinkingId(item.id)
        const nextProjectId = shouldLink ? project.id : null
        try {
            if (linkModalType === 'doc') {
                await apiUpdateDocument(item.id, { project_id: nextProjectId })
            } else {
                await apiUpdateFile(item.id, { project_id: nextProjectId })
            }
            setAvailableItems((prev) =>
                prev.map((it) =>
                    it.id === item.id
                        ? { ...it, project_id: nextProjectId, project: shouldLink ? { id: project.id, name: project.name } : null }
                        : it
                )
            )
            await fetchProject()
        } catch (err) {
            console.error('Failed to update link', err)
            alert('Failed to update link: ' + (err?.response?.data?.message || err?.message || 'Unknown error'))
        } finally {
            setLinkingId(null)
        }
    }

    // Toggle / Cycle Milestone status (pending -> in_progress -> reached -> pending)
    const handleCycleMilestone = async (mId) => {
        const updatedMilestones = milestones.map((m) => {
            if (m.id === mId) {
                const nextStatus = m.status === 'pending' ? 'in_progress' : m.status === 'in_progress' ? 'reached' : 'pending'
                return { ...m, status: nextStatus }
            }
            return m
        })

        setProject((prev) => ({ ...prev, milestones: updatedMilestones }))

        try {
            await apiUpdateProject(project.id, {
                milestones: updatedMilestones,
            })
        } catch (err) {
            console.error('Failed to update milestone status', err)
        }
    }

    const handleOpenCreateMilestone = () => {
        setEditingMilestone(null)
        setNewMilestone({ title: '', target_date: new Date().toISOString().split('T')[0], status: 'pending' })
        setMilestoneModalOpen(true)
    }

    const handleOpenEditMilestone = (m) => {
        setEditingMilestone(m)
        setNewMilestone({
            title: m.title || '',
            target_date: m.target_date || new Date().toISOString().split('T')[0],
            status: m.status || 'pending',
        })
        setMilestoneModalOpen(true)
    }

    // Create or Update Milestone
    const handleSaveMilestone = async (e) => {
        e.preventDefault()
        if (!newMilestone.title.trim() || !project) return

        let updatedMilestones
        if (editingMilestone) {
            updatedMilestones = milestones.map((m) =>
                m.id === editingMilestone.id
                    ? {
                          ...m,
                          title: newMilestone.title.trim(),
                          target_date: newMilestone.target_date,
                          status: newMilestone.status,
                      }
                    : m
            )
        } else {
            const item = {
                id: 'm_' + Date.now(),
                title: newMilestone.title.trim(),
                target_date: newMilestone.target_date,
                status: newMilestone.status,
            }
            updatedMilestones = [...milestones, item]
        }

        try {
            setMilestoneSaving(true)
            const updated = await apiUpdateProject(project.id, {
                milestones: updatedMilestones,
            })
            setProject((prev) => ({
                ...prev,
                ...updated,
                milestones: updated?.milestones ?? updatedMilestones,
            }))
            setMilestoneModalOpen(false)
            setEditingMilestone(null)
            setNewMilestone({ title: '', target_date: new Date().toISOString().split('T')[0], status: 'pending' })
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to save milestone')
        } finally {
            setMilestoneSaving(false)
        }
    }

    // Quick Log Hours
    const handleLogHours = async (e) => {
        e.preventDefault()
        const addVal = parseFloat(hoursToAdd)
        if (!addVal || addVal <= 0 || !project) return
        const nextTotal = Number((Number(project.total_hours_logged || 0) + addVal).toFixed(2))
        try {
            setHoursSaving(true)
            const updated = await apiUpdateProject(project.id, {
                total_hours_logged: nextTotal,
            })
            setProject((prev) => ({ ...prev, ...updated, total_hours_logged: updated?.total_hours_logged ?? nextTotal }))
            setHoursToAdd('')
            setHoursModalOpen(false)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to log hours')
        } finally {
            setHoursSaving(false)
        }
    }

    // Delete Milestone
    const handleDeleteMilestone = async (mId) => {
        const updatedMilestones = milestones.filter((m) => m.id !== mId)
        setProject((prev) => ({ ...prev, milestones: updatedMilestones }))

        try {
            await apiUpdateProject(project.id, {
                milestones: updatedMilestones,
            })
        } catch (err) {
            console.error('Failed to delete milestone', err)
        }
    }

    // Save Edit Project
    const handleSaveProject = async (e) => {
        e.preventDefault()
        try {
            setSaving(true)
            const updated = await apiUpdateProject(project.id, {
                name: editForm.name,
                description: editForm.description,
                status: editForm.status,
                billing_type: editForm.billing_type,
                budget: Number(editForm.budget || 0),
                rate: Number(editForm.rate || 0),
                currency_code: editForm.currency_code,
                total_hours_logged: Number(editForm.total_hours_logged || 0),
                start_date: editForm.start_date || null,
                deadline: editForm.deadline || null,
            })
            setProject((prev) => ({ ...prev, ...updated }))
            setEditProjectModalOpen(false)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to update project')
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="card" style={{ padding: 'var(--s-12)', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                <p className="t-sm t-3">Loading project completion report…</p>
            </div>
        )
    }

    if (error || !project) {
        return (
            <div className="card" style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                <svg className="icon icon--lg" style={{ margin: '0 auto var(--s-3)', color: 'var(--red, #d92d20)' }}>
                    <use href="#i-alert" />
                </svg>
                <h3>Unable to display project</h3>
                <p className="t-sm t-3 mt-2">{error || 'Project not found.'}</p>
                <div className="mt-4">
                    <Link to="/projects" className="btn btn--primary">
                        Return to Projects
                    </Link>
                </div>
            </div>
        )
    }

    const initials = project.name.substring(0, 2).toUpperCase()
    const clientName = project.client?.company_name || project.client?.name || 'Unassigned Client'
    const isHourly = project.billing_type === 'hourly'
    const totalBilled = (project.invoices || []).reduce((acc, inv) => acc + Number(inv.total || 0), 0)

    const statusBadge = {
        in_progress: 'is-good',
        completed: 'is-good',
        review: 'is-wait',
        not_started: 'is-open',
        on_hold: 'is-alert',
    }[project.status] || 'is-open'

    return (
        <div className="project-detail-view">
            {/* Top Navigation & Actions */}
            <div className="row between mb-4 no-print">
                <Link to="/projects" className="link row gap-1">
                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-chevron-left" /></svg>
                    <span>Back to all projects</span>
                </Link>
                <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
                    {activeTimerLog ? (
                        <div className="row gap-1" style={{ background: 'var(--surface-2)', padding: '0.2rem 0.45rem', borderRadius: 'var(--r-md)', border: '1px solid var(--surface-3)' }}>
                            <span className={`status ${activeTimerLog.status === 'running' ? 'is-good' : 'is-wait'}`}>
                                {formatHMS(getLiveSeconds(activeTimerLog))}
                            </span>
                            {activeTimerLog.status === 'running' ? (
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    disabled={timerSaving}
                                    onClick={() => handlePauseTimer(activeTimerLog.id)}
                                >
                                    Pause
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="btn btn--sm btn--primary"
                                    disabled={timerSaving}
                                    onClick={() => handleResumeTimer(activeTimerLog.id)}
                                >
                                    Resume
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn btn--sm"
                                disabled={timerSaving}
                                onClick={() => handleStopTimer(activeTimerLog.id)}
                            >
                                Stop
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            className="btn"
                            disabled={timerSaving}
                            onClick={() => handleStartTimer()}
                            title="Quick-start project timer"
                        >
                            {timerSaving ? 'Starting…' : '▶ Start Timer'}
                        </button>
                    )}
                    <button
                        type="button"
                        className="btn"
                        onClick={() => window.print()}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-download" /></svg>
                        Print / PDF Report
                    </button>
                    <button
                        type="button"
                        className="btn"
                        onClick={() => setEditProjectModalOpen(true)}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-edit" /></svg>
                        Edit Scope
                    </button>
                    <Link to={`/invoices?project_id=${project.id}`} className="btn btn--primary">
                        <svg className="icon" aria-hidden="true"><use href="#i-receipt" /></svg>
                        Bill Project
                    </Link>
                </div>
            </div>

            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1 className="row gap-3">
                        <span className="project-logo is-yellow">{initials}</span>
                        <span>{project.name}</span>
                    </h1>
                    <p className="lede">
                        Client: <strong>{clientName}</strong> ·{' '}
                        {project.start_date
                            ? `Started ${new Date(project.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : 'Date not set'}{' '}
                        ·{' '}
                        {project.deadline
                            ? `Due ${new Date(project.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : 'No deadline'}
                    </p>
                </div>
                <div className="page-actions">
                    <span className={`status ${statusBadge}`}>
                        {project.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="chips">
                        <span className="chip" style={{ background: 'var(--surface-2)' }}>
                            {isHourly ? `Hourly @ ${project.currency_code} ${project.rate}/hr` : `Fixed Budget: ${project.currency_code} ${Number(project.budget || 0).toLocaleString()}`}
                        </span>
                    </span>
                </div>
            </div>

            {/* Status / Completion Alert Banner */}
            <div className="alert mb-6">
                <span className="glyph">
                    <svg className="icon icon--sm" aria-hidden="true">
                        <use href={progressPercent === 100 ? '#i-check' : '#i-info'} />
                    </svg>
                </span>
                <div>
                    <strong>
                        {progressPercent === 100
                            ? 'Project Deliverable Completed: 100% of tasks executed and ready for final sign-off'
                            : `Project Status: ${progressPercent}% Completed (${completedTasksCount} of ${totalTasksCount} tasks closed)`}
                    </strong>
                    <p>
                        {project.description ||
                            `${totalTasksCount - completedTasksCount} open tasks remaining. ${reachedMilestonesCount} of ${milestones.length} milestones successfully verified.`}
                    </p>
                </div>
            </div>

            {/* KPI Cards Row */}
            <div className="grid kpi-row mb-6">
                <section className="card kpi-card span-3 xl-6" aria-label="Progress">
                    <div className="row between">
                        <span className="kpi-label">Task Progress</span>
                        <span className="kpi-aside">{completedTasksCount} / {totalTasksCount} tasks</span>
                    </div>
                    <span className="kpi-value">{progressPercent}%</span>
                    <div className="kpi-visual">
                        <span className="bar" style={{ '--v': `${progressPercent}%`, '--c': 'var(--chart-ink)' }}>
                            <span />
                        </span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Budget used">
                    <div className="row between">
                        <span className="kpi-label">{isHourly ? 'Total Invoiced' : 'Budget Billed'}</span>
                        <span className="kpi-aside">
                            {isHourly ? 'Hourly billing' : `of ${project.currency_code} ${Number(project.budget || 0).toLocaleString()}`}
                        </span>
                    </div>
                    <span className="kpi-value">
                        {project.currency_code} {totalBilled.toLocaleString()}
                    </span>
                    <div className="kpi-visual">
                        <span
                            className="bar"
                            style={{
                                '--v': `${project.budget > 0 ? Math.min(100, Math.round((totalBilled / project.budget) * 100)) : 100}%`,
                                '--c': 'var(--yellow)',
                            }}
                        >
                            <span />
                        </span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Hours logged">
                    <div className="row between">
                        <span className="kpi-label">Logged Hours</span>
                        <button
                            type="button"
                            className="btn btn--sm no-print"
                            style={{ padding: '0.15rem 0.5rem', fontSize: '0.72rem', height: 'auto' }}
                            onClick={handleOpenCreateTimeLog}
                        >
                            + Log Time
                        </button>
                    </div>
                    <span className="kpi-value">{project.total_hours_logged || 0} h</span>
                    <div className="kpi-visual">
                        <span className="t-xs t-2">
                            {isHourly
                                ? `Accrued: ${project.currency_code} ${(Number(project.total_hours_logged || 0) * Number(project.rate || 0)).toLocaleString()}`
                                : 'Fixed contract deliverable'}
                        </span>
                    </div>
                </section>

                <section className="card card--accent kpi-card span-3 xl-6" aria-label="Next milestone">
                    <div className="row between">
                        <span className="kpi-label">Milestones Reached</span>
                        <span className="kpi-aside">{reachedMilestonesCount} / {milestones.length}</span>
                    </div>
                    <span className="kpi-value">
                        {milestones.length === 0
                            ? 'No milestones'
                            : milestones.find((m) => m.status === 'in_progress')?.title || (progressPercent === 100 ? 'Delivered' : 'On Track')}
                    </span>
                    <div className="kpi-visual">
                        <span className="kpi-aside">
                            {project.deadline
                                ? `Target due ${new Date(project.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
                                : 'Continuous delivery'}
                        </span>
                    </div>
                </section>
            </div>

            {/* Compact Project & Code Warranty Strip */}
            <section className="card mb-6" style={{ padding: '1rem 1.25rem' }} aria-label="Project Warranty">
                {(() => {
                    const w = project.warranty_summary || {}
                    const statusLabel =
                        w.overall_status === 'active'
                            ? 'Warranty Active'
                            : w.overall_status === 'scheduled'
                              ? `Scheduled (Starts ${w.base_start_date || ''})`
                              : w.overall_status === 'hosting_required'
                                ? 'Hosting Required for Code Warranty'
                                : w.overall_status === 'expired'
                                  ? 'Warranty Expired'
                                  : 'Not Configured'
                    const statusColors =
                        w.overall_status === 'active'
                            ? { bg: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }
                            : w.overall_status === 'scheduled'
                              ? { bg: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' }
                              : w.overall_status === 'hosting_required'
                                ? { bg: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }
                                : w.overall_status === 'expired'
                                  ? { bg: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }
                                  : { bg: 'var(--surface-3)', color: 'var(--text-2)' }
                    return (
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                            <div className="row gap-3" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.92rem' }}>
                                    <PiShieldCheckFill style={{ color: w.is_covered ? '#10B981' : 'var(--text-3)', fontSize: '1.15rem' }} />
                                    Warranty &amp; Code Coverage
                                </span>
                                <span className="pill" style={{ background: statusColors.bg, color: statusColors.color }}>
                                    {statusLabel}
                                </span>
                                {(w.base_start_date || w.base_end_date) && (
                                    <span className="t-xs t-2">
                                        Base: {w.base_start_date || '—'} → {w.base_end_date || '—'}
                                    </span>
                                )}
                                {w.hosting_warranty_enabled && (
                                    <span className="pill" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6' }}>
                                        Hosting Bonus: {w.hosting_warranty_months} mo (1x){w.hosting_has_active_plan ? ' · Plan Active' : ' · Needs Hosting'}
                                    </span>
                                )}
                            </div>
                            <div className="row gap-2 no-print" style={{ flexWrap: 'wrap' }}>
                                {w.configured && (
                                    <>
                                        <button
                                            type="button"
                                            className="btn btn--sm"
                                            onClick={async () => {
                                                try {
                                                    const res = await apiShareProjectWarranty(project.id)
                                                    const url = `${window.location.origin}${res.share_path}`
                                                    await navigator.clipboard.writeText(url)
                                                    setWarrantyCopied(true)
                                                    setTimeout(() => setWarrantyCopied(false), 2000)
                                                } catch (err) {
                                                    alert(err?.message || 'Failed to copy warranty link')
                                                }
                                            }}
                                        >
                                            <PiCopyBold /> {warrantyCopied ? 'Copied Link!' : 'Copy Client Link'}
                                        </button>
                                        {w.warranty_token && (
                                            <a
                                                href={`/warranty/${w.warranty_token}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="btn btn--sm"
                                            >
                                                <PiArrowSquareOutBold /> View
                                            </a>
                                        )}
                                    </>
                                )}
                                <button
                                    type="button"
                                    className="btn btn--primary btn--sm"
                                    onClick={() => {
                                        setWarrantyForm({
                                            warranty_start_date: project.warranty_start_date ? String(project.warranty_start_date).slice(0, 10) : '',
                                            warranty_end_date: project.warranty_end_date ? String(project.warranty_end_date).slice(0, 10) : '',
                                            hosting_warranty_enabled: Boolean(project.hosting_warranty_enabled),
                                            hosting_warranty_months: Number(project.hosting_warranty_months || 6),
                                            warranty_terms: project.warranty_terms || '',
                                        })
                                        setWarrantyModalOpen(true)
                                    }}
                                >
                                    {w.configured ? 'Edit Warranty' : '+ Add Warranty'}
                                </button>
                            </div>
                        </div>
                    )
                })()}
            </section>

            {/* Synced Project Tracker Kanban Board */}
            <div className="mb-6">
                <TrackerKanbanBoard projectId={project.id} onConnectionChange={setTrackerConnected} />
            </div>

            {/* Milestones Track & Task Board */}
            <div className="grid mb-6">
                {/* Tasks Kanban / List (fallback when Tracker not connected) */}
                {!trackerConnected && (
                <section className={`card ${taskViewMode === 'kanban' ? 'span-12' : 'span-8 xl-12'}`} aria-labelledby="tasksTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="tasksTitle">Project Tasks</h2>
                            <p className="card-sub">
                                {completedTasksCount} completed · {totalTasksCount - completedTasksCount} remaining ·{' '}
                                {taskViewMode === 'kanban' ? 'Drag cards across columns to update status' : 'Click checkbox to complete'}
                            </p>
                        </div>
                        <div className="row gap-2 no-print" style={{ flexWrap: 'wrap' }}>
                            <div className="chips" role="group" aria-label="Task view mode">
                                <button
                                    type="button"
                                    className="chip"
                                    aria-pressed={taskViewMode === 'kanban'}
                                    onClick={() => setTaskViewMode('kanban')}
                                >
                                    Kanban
                                </button>
                                <button
                                    type="button"
                                    className="chip"
                                    aria-pressed={taskViewMode === 'list'}
                                    onClick={() => setTaskViewMode('list')}
                                >
                                    List
                                </button>
                            </div>
                            <button
                                type="button"
                                className="btn btn--sm btn--primary"
                                onClick={() => handleOpenCreateTask('todo')}
                            >
                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-plus" /></svg>
                                Add Task
                            </button>
                        </div>
                    </div>

                    {taskViewMode === 'kanban' ? (
                        <div className="board">
                            {TASK_COLUMNS.map((col) => {
                                const colTasks = tasks.filter((t) => getTaskStatus(t) === col.key)
                                return (
                                    <section
                                        key={col.key}
                                        className="lane"
                                        data-lane={col.key}
                                        onDragOver={(e) => {
                                            e.preventDefault()
                                            e.currentTarget.classList.add('is-over')
                                        }}
                                        onDragLeave={(e) => {
                                            e.currentTarget.classList.remove('is-over')
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault()
                                            e.currentTarget.classList.remove('is-over')
                                            const tid = e.dataTransfer.getData('text/plain') || draggedTaskId
                                            if (tid) handleMoveTaskStatus(tid, col.key)
                                            setDraggedTaskId(null)
                                        }}
                                    >
                                        <h3 className="lane-head">
                                            <span className={`mark ${col.markClass}`} />
                                            {col.title}
                                            <span className="nav-count">{colTasks.length}</span>
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--sm no-print"
                                                style={{ marginLeft: 'auto' }}
                                                title={`Add task to ${col.title}`}
                                                onClick={() => handleOpenCreateTask(col.key)}
                                            >
                                                <svg className="icon" aria-hidden="true"><use href="#i-plus" /></svg>
                                            </button>
                                        </h3>

                                        {colTasks.length === 0 ? (
                                            <div
                                                style={{
                                                    border: '2px dashed var(--surface-3)',
                                                    borderRadius: 'var(--r-md)',
                                                    padding: 'var(--s-5) var(--s-2)',
                                                    textAlign: 'center',
                                                    color: 'var(--text-3)',
                                                    fontSize: 'var(--t-xs)',
                                                }}
                                            >
                                                Drop tasks here
                                            </div>
                                        ) : (
                                            colTasks.map((task) => (
                                                <article
                                                    key={task.id}
                                                    className="ticket"
                                                    draggable
                                                    onDragStart={(e) => {
                                                        setDraggedTaskId(task.id)
                                                        e.dataTransfer.setData('text/plain', String(task.id))
                                                    }}
                                                    onDragEnd={() => setDraggedTaskId(null)}
                                                >
                                                    <div className="tag-list">
                                                        {task.created_by === 'client' && (
                                                            <span className="badge badge--yellow">Client Request</span>
                                                        )}
                                                        <span className={`prio ${PRIORITY_CLASSES[task.priority] || ''}`}>
                                                            {task.priority || 'medium'}
                                                        </span>
                                                        {task.category && <span className="badge">{task.category}</span>}
                                                        {task.due_date && <span className="badge">{task.due_date}</span>}
                                                    </div>

                                                    <strong style={{ textDecoration: col.key === 'done' ? 'line-through' : 'none' }}>
                                                        {task.title}
                                                    </strong>

                                                    {task.description && (
                                                        <div
                                                            className="t-xs t-2"
                                                            style={{ lineHeight: 1.45, maxHeight: '4.5rem', overflow: 'hidden' }}
                                                            dangerouslySetInnerHTML={{ __html: task.description }}
                                                        />
                                                    )}

                                                    <div className="row between mt-1">
                                                        <span className="t-xs t-3">{task.assignee || 'Unassigned'}</span>
                                                        <div className="row gap-1 no-print">
                                                            <button
                                                                type="button"
                                                                className="icon-btn icon-btn--sm"
                                                                title="Edit task"
                                                                onClick={() => handleOpenEditTask(task)}
                                                            >
                                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit" /></svg>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="icon-btn icon-btn--sm"
                                                                title="Remove task"
                                                                onClick={() => handleDeleteTask(task.id)}
                                                            >
                                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash" /></svg>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </article>
                                            ))
                                        )}
                                    </section>
                                )
                            })}
                        </div>
                    ) : tasks.length === 0 ? (
                        <div style={{ padding: 'var(--s-6)', textAlign: 'center' }}>
                            <p className="t-sm t-3">No tasks added yet.</p>
                            <button
                                type="button"
                                className="btn btn--sm mt-2 no-print"
                                onClick={() => handleOpenCreateTask('todo')}
                            >
                                + Add First Task
                            </button>
                        </div>
                    ) : (
                        <ul className="task-list">
                            {tasks.map((task) => (
                                <li key={task.id} style={{ opacity: task.completed ? 0.75 : 1 }}>
                                    <input
                                        type="checkbox"
                                        className="check"
                                        checked={Boolean(task.completed)}
                                        onChange={() => handleToggleTask(task.id)}
                                        aria-label={`Mark task as ${task.completed ? 'open' : 'completed'}`}
                                    />
                                    <span className="task-title" style={{ textDecoration: task.completed ? 'line-through' : 'none' }}>
                                        {task.title}
                                        <small>
                                            {task.category || 'General'} · Assigned to {task.assignee || 'Engineer'}
                                            {task.due_date ? ` · Due ${task.due_date}` : ''}
                                        </small>
                                        {task.description && (
                                            <div
                                                className="t-xs t-2 mt-1"
                                                style={{ textDecoration: 'none', lineHeight: 1.45 }}
                                                dangerouslySetInnerHTML={{ __html: task.description }}
                                            />
                                        )}
                                    </span>
                                    <span className={`prio ${PRIORITY_CLASSES[task.priority] || ''}`}>
                                        {task.priority || 'Normal'}
                                    </span>
                                    <div className="row gap-1 no-print">
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            title="Edit task"
                                            onClick={() => handleOpenEditTask(task)}
                                        >
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit" /></svg>
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            title="Remove task"
                                            onClick={() => handleDeleteTask(task.id)}
                                        >
                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash" /></svg>
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
                )}

                {/* Milestones Track */}
                <section className={`card ${taskViewMode === 'kanban' ? 'span-12' : 'span-4 xl-12'}`} aria-labelledby="mileTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="mileTitle">Milestones</h2>
                            <p className="card-sub">{reachedMilestonesCount} of {milestones.length} reached (click to toggle)</p>
                        </div>
                        <button
                            type="button"
                            className="icon-btn icon-btn--sm no-print"
                            title="Add Milestone"
                            onClick={handleOpenCreateMilestone}
                        >
                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-plus" /></svg>
                        </button>
                    </div>

                    {milestones.length === 0 ? (
                        <div style={{ padding: 'var(--s-6)', textAlign: 'center' }}>
                            <p className="t-sm t-3">No milestones added yet.</p>
                            <button
                                type="button"
                                className="btn btn--sm mt-2 no-print"
                                onClick={handleOpenCreateMilestone}
                            >
                                + Add First Milestone
                            </button>
                        </div>
                    ) : (
                        <ol className="track" role="list">
                            {milestones.map((milestone) => {
                                const isDone = milestone.status === 'reached'
                                const isNow = milestone.status === 'in_progress'

                                return (
                                    <li
                                        key={milestone.id}
                                        className={`${isDone ? 'is-done' : ''} ${isNow ? 'is-now' : ''}`}
                                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
                                        title="Click to toggle status: pending -> in progress -> reached"
                                        onClick={() => handleCycleMilestone(milestone.id)}
                                    >
                                        <div>
                                            <strong>{milestone.title}</strong>
                                            <time className="t-xs">
                                                {milestone.target_date
                                                    ? new Date(milestone.target_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
                                                    : 'Scheduled'}
                                                {' · '}
                                                <span className="mono" style={{ fontSize: '0.75rem' }}>
                                                    {isDone ? '✓ Reached' : isNow ? '● In Progress' : '○ Pending'}
                                                </span>
                                            </time>
                                        </div>
                                        <div className="row gap-1 no-print" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--sm"
                                                title="Edit milestone"
                                                onClick={() => handleOpenEditMilestone(milestone)}
                                            >
                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit" /></svg>
                                            </button>
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--sm"
                                                title="Remove milestone"
                                                onClick={() => handleDeleteMilestone(milestone.id)}
                                            >
                                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash" /></svg>
                                            </button>
                                        </div>
                                    </li>
                                )
                            })}
                        </ol>
                    )}
                </section>
            </div>

            {/* Documents & Files Grid */}
            <div className="grid mb-6">
                {/* Project Documents (BRD, Proposals, SOWs) */}
                <section className="card span-6 xl-12" aria-labelledby="docsTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="docsTitle">Project Documents & BRD</h2>
                            <p className="card-sub">Specifications, requirements, proposals and contracts</p>
                        </div>
                        <div className="row gap-2 no-print">
                            <button
                                type="button"
                                className="btn btn--sm"
                                onClick={() => handleOpenLinkModal('doc')}
                            >
                                Link Existing
                            </button>
                            <Link to={`/documents?project_id=${project.id}`} className="link">
                                <svg className="icon icon--sm" aria-hidden="true"><use href="#i-plus" /></svg>
                                New Doc
                            </Link>
                        </div>
                    </div>

                    {(project.documents || []).length === 0 ? (
                        <div style={{ padding: 'var(--s-6)', textAlign: 'center' }}>
                            <p className="t-sm t-3">No documents linked to this project yet.</p>
                            <div className="row justify-center gap-2 mt-2 no-print">
                                <button
                                    type="button"
                                    className="btn btn--sm btn--primary"
                                    onClick={() => handleOpenLinkModal('doc')}
                                >
                                    Link Existing Doc / BRD
                                </button>
                                <Link to={`/documents?project_id=${project.id}`} className="btn btn--sm">
                                    Create Proposal / BRD
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <ul className="list">
                            {(project.documents || []).map((doc) => (
                                <li key={doc.id} className="row between">
                                    <div className="row gap-3">
                                        <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-doc" /></svg></span>
                                        <div>
                                            <strong className="d-block">{doc.title}</strong>
                                            <span className="meta">
                                                {doc.doc_type?.toUpperCase()} · Version {doc.version || '1.0'} · {doc.status}
                                            </span>
                                        </div>
                                    </div>
                                    <Link
                                        to={`/documents?id=${doc.id}`}
                                        className="btn btn--sm no-print"
                                    >
                                        Open Editor →
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* Project Files & Source Assets */}
                <section className="card span-6 xl-12" aria-labelledby="filesTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="filesTitle">Project Files & Attachments</h2>
                            <p className="card-sub">Client credentials, designs, code archives & assets</p>
                        </div>
                        <div className="row gap-2 no-print">
                            <button
                                type="button"
                                className="btn btn--sm"
                                onClick={() => handleOpenLinkModal('file')}
                            >
                                Link Existing
                            </button>
                            <Link to="/files" className="link">
                                Upload File
                            </Link>
                        </div>
                    </div>

                    {(project.files || []).length === 0 ? (
                        <div style={{ padding: 'var(--s-6)', textAlign: 'center' }}>
                            <p className="t-sm t-3">No uploaded files linked to this project.</p>
                            <div className="row justify-center gap-2 mt-2 no-print">
                                <button
                                    type="button"
                                    className="btn btn--sm btn--primary"
                                    onClick={() => handleOpenLinkModal('file')}
                                >
                                    Link Existing File
                                </button>
                                <Link to="/files" className="btn btn--sm">
                                    Open File Manager
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <ul className="list">
                            {(project.files || []).map((file) => (
                                <li key={file.id} className="row between">
                                    <div className="row gap-3">
                                        <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-folder" /></svg></span>
                                        <div>
                                            <strong className="d-block">{file.name}</strong>
                                            <span className="meta">{file.formatted_size || file.file_type}</span>
                                        </div>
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

            {/* Time Tracker & Time Logs */}
            <section className="card mb-6" aria-labelledby="timeTrackerTitle">
                <div className="card-head">
                    <div>
                        <h2 className="card-title" id="timeTrackerTitle">Time Tracker & Work Logs</h2>
                        <p className="card-sub">
                            Start/pause a live timer or log hours manually with task descriptions — unbilled logs auto-load into new invoices.
                        </p>
                    </div>
                    <div className="row gap-2 no-print">
                        {timeLogs.some((l) => !l.invoice_id && l.is_billable && l.status !== 'running' && l.duration_seconds > 0) && (
                            <Link to={`/invoices?project_id=${project.id}`} className="btn btn--sm btn--primary">
                                Invoice Unbilled Time
                            </Link>
                        )}
                        <button type="button" className="btn btn--sm" onClick={handleOpenCreateTimeLog}>
                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-plus" /></svg>
                            Log Manually
                        </button>
                    </div>
                </div>

                {/* Live Timer Bar */}
                <div className="inset mb-4 no-print" style={{ padding: 'var(--s-3) var(--s-4)' }}>
                    {activeTimerLog ? (
                        <div className="row between" style={{ flexWrap: 'wrap', gap: 'var(--s-3)' }}>
                            <div>
                                <div className="row gap-2">
                                    <span className={`status ${activeTimerLog.status === 'running' ? 'is-good' : 'is-wait'}`}>
                                        {activeTimerLog.status === 'running' ? 'Timer Running' : 'Paused'}
                                    </span>
                                    <strong>{activeTimerLog.task_description}</strong>
                                </div>
                                <span className="t-xs t-3">Started {activeTimerLog.log_date}</span>
                            </div>
                            <div className="row gap-3">
                                <span className="mono fw-6" style={{ fontSize: '1.25rem', letterSpacing: '0.03em' }}>
                                    {formatHMS(getLiveSeconds(activeTimerLog))}
                                </span>
                                {activeTimerLog.status === 'running' ? (
                                    <button
                                        type="button"
                                        className="btn btn--sm"
                                        disabled={timerSaving}
                                        onClick={() => handlePauseTimer(activeTimerLog.id)}
                                    >
                                        Pause
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn--sm btn--primary"
                                        disabled={timerSaving}
                                        onClick={() => handleResumeTimer(activeTimerLog.id)}
                                    >
                                        Resume
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    disabled={timerSaving}
                                    onClick={() => handleStopTimer(activeTimerLog.id)}
                                >
                                    Stop & Save
                                </button>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleStartTimer} className="row gap-2" style={{ flexWrap: 'wrap' }}>
                            <input
                                type="text"
                                className="control grow"
                                placeholder="What task are you working on? (e.g. Payment gateway integration)"
                                value={timerTaskDesc}
                                onChange={(e) => setTimerTaskDesc(e.target.value)}
                            />
                            <button type="submit" className="btn btn--primary" disabled={timerSaving}>
                                {timerSaving ? 'Starting…' : '▶ Start Timer'}
                            </button>
                        </form>
                    )}
                </div>

                {timeLogs.length === 0 ? (
                    <div style={{ padding: 'var(--s-5)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No time logs recorded yet. Start the timer above or log time manually.</p>
                    </div>
                ) : (
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Date</th>
                                    <th scope="col">Task Description</th>
                                    <th scope="col">Duration</th>
                                    <th scope="col">Billing</th>
                                    <th scope="col" className="ta-r no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {timeLogs.map((log) => {
                                    const secs = getLiveSeconds(log)
                                    const hrsDecimal = (secs / 3600).toFixed(2)
                                    return (
                                        <tr key={log.id}>
                                            <td className="mono t-xs">
                                                {log.log_date
                                                    ? new Date(log.log_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                                                    : '—'}
                                            </td>
                                            <td>
                                                <strong>{log.task_description}</strong>
                                                {log.status === 'running' && <span className="status is-good ml-2">Running</span>}
                                                {log.status === 'paused' && <span className="status is-wait ml-2">Paused</span>}
                                            </td>
                                            <td className="mono">
                                                <strong>{formatDurationShort(secs)}</strong>
                                                <span className="t-xs t-3 ml-1">({hrsDecimal} h)</span>
                                            </td>
                                            <td>
                                                {log.invoice_id ? (
                                                    <Link to={`/invoice/${log.invoice_id}`} className="status is-good">
                                                        Billed ({log.invoice?.invoice_number || `#${log.invoice_id}`})
                                                    </Link>
                                                ) : log.is_billable ? (
                                                    <span className="status is-open">Unbilled</span>
                                                ) : (
                                                    <span className="status">Non-billable</span>
                                                )}
                                            </td>
                                            <td className="ta-r no-print">
                                                <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                    {log.status === 'running' && (
                                                        <button
                                                            type="button"
                                                            className="btn btn--sm"
                                                            onClick={() => handlePauseTimer(log.id)}
                                                        >
                                                            Pause
                                                        </button>
                                                    )}
                                                    {log.status === 'paused' && (
                                                        <button
                                                            type="button"
                                                            className="btn btn--sm"
                                                            onClick={() => handleResumeTimer(log.id)}
                                                        >
                                                            Resume
                                                        </button>
                                                    )}
                                                    {(log.status === 'running' || log.status === 'paused') && (
                                                        <button
                                                            type="button"
                                                            className="btn btn--sm"
                                                            onClick={() => handleStopTimer(log.id)}
                                                        >
                                                            Stop
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Edit Time Log"
                                                        onClick={() => handleOpenEditTimeLog(log)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit" /></svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="icon-btn icon-btn--sm"
                                                        title="Delete Time Log"
                                                        onClick={() => handleDeleteTimeLog(log.id)}
                                                    >
                                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash" /></svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Invoices List */}
            <div className="card mb-6">
                <div className="card-head">
                    <div>
                        <h2 className="card-title">Project Invoices & Hourly Billing Logs</h2>
                        <p className="card-sub">Financial ledger of invoices issued under this project</p>
                    </div>
                    <Link to={`/invoices`} className="btn btn--sm no-print">
                        All Invoices
                    </Link>
                </div>

                {(project.invoices || []).length === 0 ? (
                    <div style={{ padding: 'var(--s-6)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No invoices generated for this project yet.</p>
                        <Link to="/invoices" className="btn btn--sm mt-2 no-print">
                            Generate Invoice
                        </Link>
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Invoice #</th>
                                    <th>Issue Date</th>
                                    <th>Due Date</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th className="ta-r no-print">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(project.invoices || []).map((inv) => (
                                    <tr key={inv.id}>
                                        <td data-cell="primary">
                                            <strong>{inv.invoice_number || `INV-${inv.id}`}</strong>
                                        </td>
                                        <td>{inv.issue_date ? inv.issue_date.split('T')[0] : '—'}</td>
                                        <td>{inv.due_date ? inv.due_date.split('T')[0] : '—'}</td>
                                        <td>
                                            <strong className="mono">
                                                {inv.currency_code} {Number(inv.total || 0).toLocaleString()}
                                            </strong>
                                        </td>
                                        <td>
                                            <span className={`status ${inv.status === 'paid' ? 'is-good' : inv.status === 'overdue' ? 'is-alert' : 'is-wait'}`}>
                                                {inv.status}
                                            </span>
                                        </td>
                                        <td className="ta-r no-print">
                                            <Link to={`/invoice/${inv.id}`} className="btn btn--sm">
                                                View
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Add / Edit Task Modal */}
            {taskModalOpen && (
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
                    onClick={() => setTaskModalOpen(false)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(38rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSaveTask}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingTask ? 'Edit Project Task' : 'Add Project Task'}</h2>
                                    <p>Track a specific deliverable or action item.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setTaskModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="field">
                                    <label className="label">Task Title *</label>
                                    <input
                                        type="text"
                                        required
                                        className="control"
                                        placeholder="e.g. Implement user permissions"
                                        value={newTask.title}
                                        onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Task Description (Optional)</label>
                                    <RichTextEditor
                                        value={newTask.description}
                                        onChange={(html) => setNewTask((prev) => ({ ...prev, description: html }))}
                                        placeholder="Add task details, notes, links, or acceptance criteria…"
                                    />
                                </div>
                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Category / Module</label>
                                        <input
                                            type="text"
                                            className="control"
                                            placeholder="e.g. Backend, UI, DevOps, QA"
                                            value={newTask.category}
                                            onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Due Date</label>
                                        <input
                                            type="date"
                                            className="control"
                                            value={newTask.due_date || ''}
                                            onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Status</label>
                                        <PicaSelect
                                            value={newTask.status || 'todo'}
                                            onChange={(e) => setNewTask({ ...newTask, status: e.target.value })}
                                            options={TASK_COLUMNS.map((c) => ({ value: c.key, label: c.title }))}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Priority</label>
                                        <PicaSelect
                                            value={newTask.priority}
                                            onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                                            options={[
                                                { value: 'low', label: 'Low' },
                                                { value: 'medium', label: 'Medium' },
                                                { value: 'high', label: 'High' },
                                            ]}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Assignee</label>
                                        <input
                                            type="text"
                                            className="control"
                                            value={newTask.assignee}
                                            onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setTaskModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={taskSaving}>
                                    {taskSaving ? 'Saving…' : editingTask ? 'Save Task' : 'Add Task'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Add / Edit Milestone Modal */}
            {milestoneModalOpen && (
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
                    onClick={() => setMilestoneModalOpen(false)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(28rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSaveMilestone}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingMilestone ? 'Edit Milestone' : 'Add Milestone'}</h2>
                                    <p>Key delivery date or milestone phase.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setMilestoneModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="field">
                                    <label className="label">Milestone Title *</label>
                                    <input
                                        type="text"
                                        required
                                        className="control"
                                        placeholder="e.g. Alpha Build, Client Sign-off"
                                        value={newMilestone.title}
                                        onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Target Date</label>
                                    <input
                                        type="date"
                                        required
                                        className="control"
                                        value={newMilestone.target_date}
                                        onChange={(e) => setNewMilestone({ ...newMilestone, target_date: e.target.value })}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={newMilestone.status}
                                        onChange={(e) => setNewMilestone({ ...newMilestone, status: e.target.value })}
                                        options={[
                                            { value: 'pending', label: 'Pending' },
                                            { value: 'in_progress', label: 'In Progress' },
                                            { value: 'reached', label: 'Reached' },
                                        ]}
                                    />
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setMilestoneModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={milestoneSaving}>
                                    {milestoneSaving ? 'Saving…' : editingMilestone ? 'Update Milestone' : 'Save Milestone'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quick Log Hours Modal */}
            {hoursModalOpen && (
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
                    onClick={() => setHoursModalOpen(false)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(24rem, 100%)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleLogHours}>
                            <div className="modal-head">
                                <div>
                                    <h2>Log Project Hours</h2>
                                    <p>Current total: {project.total_hours_logged || 0} h</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setHoursModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="field">
                                    <label className="label">Hours to Add *</label>
                                    <input
                                        type="number"
                                        step="0.25"
                                        min="0.25"
                                        required
                                        autoFocus
                                        className="control"
                                        placeholder="e.g. 2.5"
                                        value={hoursToAdd}
                                        onChange={(e) => setHoursToAdd(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setHoursModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={hoursSaving}>
                                    {hoursSaving ? 'Logging…' : 'Add Hours'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Project Scope Modal */}
            {editProjectModalOpen && (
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
                    onClick={() => setEditProjectModalOpen(false)}
                >
                    <div
                        className="modal modal--wide"
                        style={{ display: 'block', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSaveProject}>
                            <div className="modal-head">
                                <div>
                                    <h2>Edit Project Scope & Billing</h2>
                                    <p>Update project deliverables, rate, budget and dates.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setEditProjectModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="field">
                                    <label className="label">Project Title</label>
                                    <input
                                        type="text"
                                        required
                                        className="control"
                                        value={editForm.name}
                                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Description / Scope</label>
                                    <textarea
                                        className="control"
                                        rows={3}
                                        value={editForm.description}
                                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                    />
                                </div>
                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Status</label>
                                        <PicaSelect
                                            value={editForm.status}
                                            onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                            options={[
                                                { value: 'not_started', label: 'Not Started' },
                                                { value: 'in_progress', label: 'In Progress' },
                                                { value: 'review', label: 'Review' },
                                                { value: 'completed', label: 'Completed' },
                                                { value: 'on_hold', label: 'On Hold' },
                                            ]}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Billing Type</label>
                                        <PicaSelect
                                            value={editForm.billing_type}
                                            onChange={(e) => setEditForm({ ...editForm, billing_type: e.target.value })}
                                            options={[
                                                { value: 'fixed', label: 'Fixed Price' },
                                                { value: 'hourly', label: 'Hourly Rate' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                <div className="row gap-3">
                                    {editForm.billing_type === 'hourly' ? (
                                        <div className="field grow">
                                            <label className="label">Hourly Rate ({editForm.currency_code})</label>
                                            <input
                                                type="number"
                                                step="any"
                                                className="control"
                                                value={editForm.rate}
                                                onChange={(e) => setEditForm({ ...editForm, rate: e.target.value })}
                                            />
                                        </div>
                                    ) : (
                                        <div className="field grow">
                                            <label className="label">Fixed Budget ({editForm.currency_code})</label>
                                            <input
                                                type="number"
                                                step="any"
                                                className="control"
                                                value={editForm.budget}
                                                onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })}
                                            />
                                        </div>
                                    )}
                                    <div className="field grow">
                                        <label className="label">Hours Logged</label>
                                        <input
                                            type="number"
                                            step="any"
                                            className="control"
                                            value={editForm.total_hours_logged}
                                            onChange={(e) => setEditForm({ ...editForm, total_hours_logged: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Start Date</label>
                                        <input
                                            type="date"
                                            className="control"
                                            value={editForm.start_date}
                                            onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Deadline</label>
                                        <input
                                            type="date"
                                            className="control"
                                            value={editForm.deadline}
                                            onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setEditProjectModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={saving}>
                                    {saving ? 'Saving…' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Manual / Edit Time Log Modal */}
            {timeLogModalOpen && (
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
                    onClick={() => {
                        setTimeLogModalOpen(false)
                        setEditingTimeLog(null)
                    }}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(28rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSaveTimeLog}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingTimeLog ? 'Edit Time Log' : 'Log Time Manually'}</h2>
                                    <p>Record time spent with a task description for project tracking & invoicing.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => {
                                        setTimeLogModalOpen(false)
                                        setEditingTimeLog(null)
                                    }}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>
                            <div className="modal-body stack gap-4">
                                <div className="field">
                                    <label className="label">Task Description *</label>
                                    <input
                                        type="text"
                                        required
                                        className="control"
                                        placeholder="e.g. Built checkout API & webhook verification"
                                        value={timeLogForm.task_description}
                                        onChange={(e) => setTimeLogForm({ ...timeLogForm, task_description: e.target.value })}
                                        autoFocus
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Date *</label>
                                    <input
                                        type="date"
                                        required
                                        className="control"
                                        value={timeLogForm.log_date}
                                        onChange={(e) => setTimeLogForm({ ...timeLogForm, log_date: e.target.value })}
                                    />
                                </div>
                                <div className="row gap-3">
                                    <div className="field grow">
                                        <label className="label">Hours</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            className="control"
                                            value={timeLogForm.hours}
                                            onChange={(e) => setTimeLogForm({ ...timeLogForm, hours: e.target.value })}
                                        />
                                    </div>
                                    <div className="field grow">
                                        <label className="label">Minutes</label>
                                        <input
                                            type="number"
                                            min="0"
                                            max="59"
                                            step="1"
                                            className="control"
                                            value={timeLogForm.minutes}
                                            onChange={(e) => setTimeLogForm({ ...timeLogForm, minutes: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <label className="row gap-2" style={{ cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={timeLogForm.is_billable}
                                        onChange={(e) => setTimeLogForm({ ...timeLogForm, is_billable: e.target.checked })}
                                    />
                                    <span className="t-sm">Billable (auto-include in new project invoices)</span>
                                </label>
                            </div>
                            <div className="modal-foot">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => {
                                        setTimeLogModalOpen(false)
                                        setEditingTimeLog(null)
                                    }}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={timeLogSaving}>
                                    {timeLogSaving ? 'Saving…' : editingTimeLog ? 'Save Changes' : 'Log Time'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Link Existing Document / File Modal */}
            {linkModalType && (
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
                    onClick={() => setLinkModalType(null)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(36rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-head">
                            <div>
                                <h2>{linkModalType === 'doc' ? 'Link Existing Document / BRD' : 'Link Existing File'}</h2>
                                <p>
                                    {linkModalType === 'doc'
                                        ? 'Attach an existing BRD, proposal, or document to this project.'
                                        : 'Attach an existing uploaded file to this project.'}
                                </p>
                            </div>
                            <button type="button" className="icon-btn icon-btn--sm" onClick={() => setLinkModalType(null)}>
                                <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                            </button>
                        </div>
                        <div className="modal-body stack gap-4">
                            <div className="field">
                                <input
                                    type="text"
                                    className="control"
                                    placeholder={linkModalType === 'doc' ? 'Search documents or BRDs...' : 'Search uploaded files...'}
                                    value={linkSearch}
                                    onChange={(e) => setLinkSearch(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            {loadingAvailable ? (
                                <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0', textAlign: 'center' }}>Loading...</p>
                            ) : availableItems.length === 0 ? (
                                <p className="t-sm t-3" style={{ padding: 'var(--s-4) 0', textAlign: 'center' }}>
                                    {linkModalType === 'doc' ? 'No documents found.' : 'No uploaded files found.'}
                                </p>
                            ) : (
                                <ul className="list" style={{ maxHeight: '50vh', overflowY: 'auto' }}>
                                    {availableItems
                                        .filter((item) => {
                                            const q = linkSearch.trim().toLowerCase()
                                            if (!q) return true
                                            const label = (item.title || item.name || item.original_name || '').toLowerCase()
                                            const type = (item.doc_type || item.file_type || '').toLowerCase()
                                            return label.includes(q) || type.includes(q)
                                        })
                                        .map((item) => {
                                            const isLinkedHere = Number(item.project_id) === Number(project.id)
                                            const title = item.title || item.name || item.original_name
                                            const sub = linkModalType === 'doc'
                                                ? `${(item.doc_type || 'doc').toUpperCase()} · ${item.status || 'draft'}${item.project?.name ? ` · Project: ${item.project.name}` : ''}`
                                                : `${item.formatted_size || item.file_type || 'file'}${item.folder?.name ? ` · Folder: ${item.folder.name}` : ''}${item.project?.name ? ` · Project: ${item.project.name}` : ''}`
                                            return (
                                                <li key={item.id} className="row between" style={{ gap: 'var(--s-3)' }}>
                                                    <div style={{ minWidth: 0 }}>
                                                        <strong className="d-block" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</strong>
                                                        <span className="meta">{sub}</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={`btn btn--sm ${isLinkedHere ? '' : 'btn--primary'}`}
                                                        disabled={linkingId === item.id}
                                                        onClick={() => handleToggleLinkItem(item, !isLinkedHere)}
                                                    >
                                                        {linkingId === item.id ? 'Saving…' : isLinkedHere ? 'Unlink' : 'Link'}
                                                    </button>
                                                </li>
                                            )
                                        })}
                                </ul>
                            )}
                        </div>
                        <div className="modal-foot">
                            <button type="button" className="btn btn--primary" onClick={() => setLinkModalType(null)}>
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Native File Viewer Modal */}
            <NativeFileViewer file={viewerFile} onClose={() => setViewerFile(null)} />

            {/* Configure Project Warranty Modal */}
            {warrantyModalOpen && (
                <div className="modal-backdrop" onClick={() => setWarrantyModalOpen(false)}>
                    <div className="modal" style={{ maxWidth: '680px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-head">
                            <div>
                                <h2 className="modal-title">Project &amp; Code Warranty</h2>
                                <p className="modal-sub">Set warranty dates, one-time hosting code warranty bonus, and client-facing terms.</p>
                            </div>
                            <button type="button" className="icon-btn" onClick={() => setWarrantyModalOpen(false)}>×</button>
                        </div>
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault()
                                try {
                                    setWarrantySaving(true)
                                    await apiUpdateProject(project.id, {
                                        warranty_start_date: warrantyForm.warranty_start_date || null,
                                        warranty_end_date: warrantyForm.warranty_end_date || null,
                                        hosting_warranty_enabled: Boolean(warrantyForm.hosting_warranty_enabled),
                                        hosting_warranty_months: Number(warrantyForm.hosting_warranty_months) || 6,
                                        warranty_terms: warrantyForm.warranty_terms || '',
                                    })
                                    const refreshed = await apiGetProject(project.id)
                                    setProject(refreshed)
                                    setWarrantyModalOpen(false)
                                } catch (err) {
                                    alert(err?.response?.data?.message || 'Failed to save warranty settings.')
                                } finally {
                                    setWarrantySaving(false)
                                }
                            }}
                        >
                            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                                <div className="form-grid">
                                    <div className="field span-6">
                                        <label className="label">Warranty Start Date</label>
                                        <input
                                            type="date"
                                            className="control"
                                            value={warrantyForm.warranty_start_date}
                                            onChange={(e) => setWarrantyForm({ ...warrantyForm, warranty_start_date: e.target.value })}
                                        />
                                    </div>
                                    <div className="field span-6">
                                        <label className="label">Warranty End Date</label>
                                        <input
                                            type="date"
                                            className="control"
                                            value={warrantyForm.warranty_end_date}
                                            onChange={(e) => setWarrantyForm({ ...warrantyForm, warranty_end_date: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="card" style={{ padding: '0.85rem 1rem', background: 'var(--surface-2)' }}>
                                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                        <label className="row gap-2" style={{ alignItems: 'center', cursor: 'pointer', fontWeight: 600, fontSize: '0.86rem' }}>
                                            <input
                                                type="checkbox"
                                                checked={warrantyForm.hosting_warranty_enabled}
                                                onChange={(e) => setWarrantyForm({ ...warrantyForm, hosting_warranty_enabled: e.target.checked })}
                                            />
                                            Include One-Time Code Warranty on Hosting Plan Purchase
                                        </label>
                                        {warrantyForm.hosting_warranty_enabled && (
                                            <div className="row gap-2" style={{ alignItems: 'center' }}>
                                                <label className="t-xs t-2">Bonus Term (Months):</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={120}
                                                    className="control"
                                                    style={{ width: '84px', height: '32px' }}
                                                    value={warrantyForm.hosting_warranty_months}
                                                    onChange={(e) => setWarrantyForm({ ...warrantyForm, hosting_warranty_months: e.target.value })}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <p className="t-xs t-3" style={{ margin: '0.45rem 0 0' }}>
                                        Dynamically activates for one term ({warrantyForm.hosting_warranty_months || 6} months) while the client maintains an active Hosting Subscription with you.
                                    </p>
                                </div>

                                <div className="field">
                                    <label className="label">Warranty &amp; Code Coverage Terms (Displayed to Client)</label>
                                    <RichTextEditor
                                        value={warrantyForm.warranty_terms}
                                        onChange={(html) => setWarrantyForm((prev) => ({ ...prev, warranty_terms: html }))}
                                        placeholder="Specify bug-fix scope, SLA, exclusions, and hosting-linked code warranty conditions…"
                                    />
                                </div>
                            </div>
                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setWarrantyModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={warrantySaving}>
                                    {warrantySaving ? 'Saving…' : 'Save Warranty'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default ProjectDetail
