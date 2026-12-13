import { useState, useEffect, useMemo, useRef } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import RichTextEditor from './RichTextEditor'
import {
    apiGetProjectTrackerBoard,
    apiCreateTrackerIssue,
    apiUpdateTrackerIssue,
    apiDeleteTrackerIssue,
    apiGetTrackerComments,
    apiAddTrackerComment,
    apiDeleteTrackerComment,
    apiUploadTrackerAttachment,
} from '@/services/CrmService'
import {
    PiPlusBold,
    PiKanbanBold,
    PiListBulletsBold,
    PiPencilSimpleBold,
    PiTrashBold,
    PiChatCircleTextBold,
    PiPaperPlaneRightBold,
    PiXBold,
    PiArrowsClockwiseBold,
    PiArrowSquareOutBold,
    PiTagBold,
    PiUserBold,
    PiMagnifyingGlassBold,
} from 'react-icons/pi'

const TYPE_OPTIONS = [
    { value: 'task', label: 'Task' },
    { value: 'bug', label: 'Bug' },
    { value: 'feature', label: 'Feature' },
    { value: 'story', label: 'Story' },
    { value: 'improvement', label: 'Improvement' },
]

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'urgent', label: 'Urgent' },
]

const PRIORITY_COLORS = {
    urgent: { bg: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' },
    high: { bg: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' },
    medium: { bg: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' },
    low: { bg: 'rgba(107, 114, 128, 0.14)', color: '#6B7280' },
}

const TYPE_COLORS = {
    bug: { bg: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' },
    feature: { bg: 'rgba(16, 185, 129, 0.14)', color: '#10B981' },
    story: { bg: 'rgba(139, 92, 246, 0.14)', color: '#8B5CF6' },
    improvement: { bg: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' },
    task: { bg: 'var(--surface-3)', color: 'var(--text-2)' },
}

const stripHtml = (html) => {
    if (!html) return ''
    return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

const boardNameToStatus = (name = '') => {
    const n = String(name).toLowerCase()
    if (n.includes('done') || n.includes('complete')) return 'done'
    if (n.includes('test')) return 'testing'
    if (n.includes('review')) return 'review'
    if (n.includes('progress')) return 'in_progress'
    if (n.includes('plan')) return 'planned'
    return 'backlog'
}

const TrackerKanbanBoard = ({
    projectId,
    isClientPortal = false,
    portalToken = '',
    ownerNameFallback = 'Sudhir Rajai',
    onTasksLoaded,
    onConnectionChange,
}) => {
    const [loading, setLoading] = useState(true)
    const [connected, setConnected] = useState(true)
    const [error, setError] = useState('')
    const [trackerUrl, setTrackerUrl] = useState('https://tracker.vmcore.in')
    const [trackerProjectId, setTrackerProjectId] = useState('')
    const [trackerKey, setTrackerKey] = useState('')
    const [boards, setBoards] = useState([])
    const [issues, setIssues] = useState([])
    const [members, setMembers] = useState([])
    const [ownerId, setOwnerId] = useState('')
    const [ownerName, setOwnerName] = useState(ownerNameFallback)

    const [viewMode, setViewMode] = useState('kanban') // 'kanban' | 'list'
    const [searchQuery, setSearchQuery] = useState('')
    const [priorityFilter, setPriorityFilter] = useState('all')
    const [draggedIssueId, setDraggedIssueId] = useState(null)

    // Modal state
    const [modalOpen, setModalOpen] = useState(false)
    const [editingIssue, setEditingIssue] = useState(null)
    const [saving, setSaving] = useState(false)
    const [form, setForm] = useState({
        title: '',
        description: '',
        board_id: '',
        type: 'task',
        priority: 'medium',
        assignee_id: '',
        labels: [],
    })
    const [tagInput, setTagInput] = useState('')

    // Comments & @mentions state
    const [comments, setComments] = useState([])
    const [loadingComments, setLoadingComments] = useState(false)
    const [commentText, setCommentText] = useState('')
    const [postingComment, setPostingComment] = useState(false)
    const [mentionOpen, setMentionOpen] = useState(false)
    const [mentionQuery, setMentionQuery] = useState('')
    const commentInputRef = useRef(null)

    const portalFetch = async (path, options = {}) => {
        const headers = { ...(options.headers || {}) }
        if (portalToken) headers['Authorization'] = `Bearer ${portalToken}`
        if (!(options.body instanceof FormData) && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json'
        }
        const resp = await fetch(`/api/client-portal${path}`, {
            ...options,
            headers,
        })
        const json = await resp.json().catch(() => ({}))
        if (!resp.ok) {
            throw new Error(json?.message || 'Request failed')
        }
        return json
    }

    const loadBoard = async () => {
        if (!projectId) return
        try {
            setLoading(true)
            setError('')
            const data = isClientPortal
                ? await portalFetch(`/projects/${projectId}/tracker`)
                : await apiGetProjectTrackerBoard(projectId)

            if (data?.connected === false || data?.configured === false) {
                setConnected(false)
                onConnectionChange?.(false)
                setBoards([])
                setIssues([])
                setMembers([])
                return
            }

            setConnected(true)
            onConnectionChange?.(true)
            setTrackerUrl(data?.tracker_url || 'https://tracker.vmcore.in')
            setTrackerProjectId(data?.tracker_project_id || '')
            setTrackerKey(data?.tracker_key || '')
            const b = Array.isArray(data?.boards) ? data.boards : []
            const iss = Array.isArray(data?.issues) ? data.issues : []
            setBoards(b)
            setIssues(iss)
            setMembers(Array.isArray(data?.members) ? data.members : [])
            setOwnerId(data?.owner_id || '')
            setOwnerName(data?.owner_name || ownerNameFallback)
            onTasksLoaded?.(iss)
        } catch (err) {
            setError(err?.response?.data?.message || err?.message || 'Failed to load Project Tracker board.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadBoard()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, isClientPortal])

    const filteredIssues = useMemo(() => {
        return issues.filter((iss) => {
            if (priorityFilter !== 'all' && (iss.priority || 'medium') !== priorityFilter) return false
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase()
                const hay = `${iss.title || ''} ${iss.key || ''} ${stripHtml(iss.description)} ${(iss.labels || []).join(' ')}`.toLowerCase()
                if (!hay.includes(q)) return false
            }
            return true
        })
    }, [issues, priorityFilter, searchQuery])

    const memberMap = useMemo(() => {
        const map = {}
        members.forEach((m) => {
            map[m.user_id] = m
        })
        return map
    }, [members])

    const assigneeOptions = useMemo(() => {
        const opts = [{ value: '', label: 'Unassigned' }]
        members.forEach((m) => {
            opts.push({ value: m.user_id, label: m.name || m.email })
        })
        return opts
    }, [members])

    const boardOptions = useMemo(() => {
        return boards.map((b) => ({ value: String(b.id), label: b.name }))
    }, [boards])

    const openCreateModal = (defaultBoardId = '') => {
        const firstBoard = defaultBoardId || (boards[0]?.id ? String(boards[0].id) : '')
        setEditingIssue(null)
        setForm({
            title: '',
            description: '',
            board_id: firstBoard,
            type: 'task',
            priority: 'medium',
            assignee_id: ownerId || '',
            labels: [],
        })
        setTagInput('')
        setComments([])
        setCommentText('')
        setModalOpen(true)
    }

    const openEditModal = async (issue) => {
        setEditingIssue(issue)
        const visibleLabels = Array.isArray(issue.labels)
            ? issue.labels.filter((l) => !String(l).startsWith('client:'))
            : []
        setForm({
            title: issue.title || '',
            description: issue.description || '',
            board_id: String(issue.board_id || boards[0]?.id || ''),
            type: issue.type || 'task',
            priority: issue.priority || 'medium',
            assignee_id: issue.assignee_id || ownerId || '',
            labels: visibleLabels,
        })
        setTagInput('')
        setCommentText('')
        setModalOpen(true)

        try {
            setLoadingComments(true)
            const list = isClientPortal
                ? await portalFetch(`/tracker/issues/${issue.id}/comments`)
                : await apiGetTrackerComments(issue.id)
            setComments(Array.isArray(list) ? list : [])
        } catch (err) {
            console.error('Failed to load comments', err)
            setComments([])
        } finally {
            setLoadingComments(false)
        }
    }

    const handleUploadImage = async (file) => {
        const fd = new FormData()
        fd.append('file', file)
        const res = isClientPortal
            ? await portalFetch('/tracker/upload', { method: 'POST', body: fd })
            : await apiUploadTrackerAttachment(fd)
        const rawUrl = res?.url || ''
        if (!rawUrl) return ''
        if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl
        return `${trackerUrl.replace(/\/$/, '')}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
    }

    const handleAddTag = () => {
        const val = tagInput.trim()
        if (!val) return
        if (!form.labels.includes(val)) {
            setForm((prev) => ({ ...prev, labels: [...prev.labels, val] }))
        }
        setTagInput('')
    }

    const handleRemoveTag = (tag) => {
        setForm((prev) => ({ ...prev, labels: prev.labels.filter((t) => t !== tag) }))
    }

    const handleSaveIssue = async (e) => {
        e.preventDefault()
        if (!form.title.trim()) return
        try {
            setSaving(true)
            const selectedBoard = boards.find((b) => String(b.id) === String(form.board_id))
            // Preserve any internal client:<id> tags when editing
            const internalTags = Array.isArray(editingIssue?.labels)
                ? editingIssue.labels.filter((l) => String(l).startsWith('client:'))
                : []
            const payload = {
                title: form.title.trim(),
                description: form.description || '',
                board_id: form.board_id || undefined,
                status: selectedBoard ? boardNameToStatus(selectedBoard.name) : undefined,
                type: form.type,
                priority: form.priority,
                assignee_id: isClientPortal ? (ownerId || form.assignee_id || undefined) : (form.assignee_id || null),
                labels: [...internalTags, ...form.labels],
            }

            if (editingIssue) {
                if (isClientPortal) {
                    await portalFetch(`/projects/${projectId}/tracker/issues/${editingIssue.id}`, {
                        method: 'PUT',
                        body: JSON.stringify(payload),
                    })
                } else {
                    await apiUpdateTrackerIssue(projectId, editingIssue.id, payload)
                }
            } else {
                if (isClientPortal) {
                    await portalFetch(`/projects/${projectId}/tracker/issues`, {
                        method: 'POST',
                        body: JSON.stringify(payload),
                    })
                } else {
                    await apiCreateTrackerIssue(projectId, payload)
                }
            }

            setModalOpen(false)
            await loadBoard()
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to save task.')
        } finally {
            setSaving(false)
        }
    }

    const handleDeleteIssue = async (issueId) => {
        if (!window.confirm('Delete this task from Project Tracker?')) return
        try {
            if (isClientPortal) {
                await portalFetch(`/projects/${projectId}/tracker/issues/${issueId}`, { method: 'DELETE' })
            } else {
                await apiDeleteTrackerIssue(projectId, issueId)
            }
            if (editingIssue?.id === issueId) setModalOpen(false)
            await loadBoard()
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to delete task.')
        }
    }

    const handleMoveBoard = async (issue, targetBoard) => {
        if (!issue || !targetBoard || String(issue.board_id) === String(targetBoard.id)) return
        const prevIssues = [...issues]
        setIssues((cur) =>
            cur.map((i) => (i.id === issue.id ? { ...i, board_id: targetBoard.id, status: boardNameToStatus(targetBoard.name) } : i))
        )
        try {
            const payload = {
                board_id: String(targetBoard.id),
                status: boardNameToStatus(targetBoard.name),
            }
            if (isClientPortal) {
                await portalFetch(`/projects/${projectId}/tracker/issues/${issue.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                })
            } else {
                await apiUpdateTrackerIssue(projectId, issue.id, payload)
            }
        } catch (err) {
            setIssues(prevIssues)
            alert(err?.response?.data?.message || err?.message || 'Failed to move task.')
        }
    }

    const handleCommentChange = (val) => {
        setCommentText(val)
        const cursor = commentInputRef.current?.selectionStart ?? val.length
        const before = val.slice(0, cursor)
        const match = before.match(/@([a-zA-Z0-9._-]*)$/)
        if (match) {
            setMentionQuery(match[1].toLowerCase())
            setMentionOpen(true)
        } else {
            setMentionOpen(false)
        }
    }

    const insertMention = (member) => {
        const name = (member.name || member.email || 'user').replace(/\s+/g, '')
        const cursor = commentInputRef.current?.selectionStart ?? commentText.length
        const before = commentText.slice(0, cursor)
        const after = commentText.slice(cursor)
        const replacedBefore = before.replace(/@([a-zA-Z0-9._-]*)$/, `@${name} `)
        setCommentText(replacedBefore + after)
        setMentionOpen(false)
        commentInputRef.current?.focus()
    }

    const filteredMentions = useMemo(() => {
        if (!mentionOpen) return []
        return members.filter((m) =>
            `${m.name || ''} ${m.email || ''}`.toLowerCase().includes(mentionQuery)
        ).slice(0, 6)
    }, [members, mentionOpen, mentionQuery])

    const handlePostComment = async () => {
        if (!editingIssue || !commentText.trim()) return
        try {
            setPostingComment(true)
            const created = isClientPortal
                ? await portalFetch(`/tracker/issues/${editingIssue.id}/comments`, {
                      method: 'POST',
                      body: JSON.stringify({ content: commentText.trim() }),
                  })
                : await apiAddTrackerComment(editingIssue.id, commentText.trim())
            setComments((prev) => [...prev, created])
            setCommentText('')
            setMentionOpen(false)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to post comment.')
        } finally {
            setPostingComment(false)
        }
    }

    const handleDeleteComment = async (commentId) => {
        try {
            await apiDeleteTrackerComment(commentId)
            setComments((prev) => prev.filter((c) => c.id !== commentId))
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to delete comment.')
        }
    }

    if (loading) {
        return (
            <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                <p className="t-sm" style={{ color: 'var(--text-3)' }}>Loading Project Tracker board…</p>
            </div>
        )
    }

    if (!connected) {
        return (
            <div className="card" style={{ padding: '1.5rem' }}>
                <div className="row gap-3" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div>
                        <h3 className="card-title">Project Tracker Not Connected</h3>
                        <p className="card-sub">
                            {isClientPortal
                                ? 'Task tracking board is not connected yet.'
                                : 'Connect your tracker.vmcore.in account in Settings & AI to enable synced Kanban boards, comments, and @mentions.'}
                        </p>
                    </div>
                    {!isClientPortal && (
                        <a href="/settings" className="btn btn--primary btn--sm">
                            Go to Settings
                        </a>
                    )}
                </div>
            </div>
        )
    }

    return (
        <section className="card" style={{ padding: '1.25rem' }}>
            {/* Header Toolbar */}
            <div className="row gap-3" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem' }}>
                <div>
                    <div className="row gap-2" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <h2 className="card-title">
                            {isClientPortal ? 'Your Tasks & Requests' : 'Task Board (Tracker Sync)'}
                        </h2>
                        {trackerKey && (
                            <span className="pill" style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}>
                                {trackerKey}
                            </span>
                        )}
                        <span className="pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10B981' }}>
                            {filteredIssues.length} task{filteredIssues.length === 1 ? '' : 's'}
                        </span>
                    </div>
                    <p className="card-sub">
                        {isClientPortal
                            ? `Showing tasks you submitted. New tasks are automatically assigned to ${ownerName}.`
                            : 'Live two-way sync with tracker.vmcore.in — drag cards, edit rich descriptions, tag members, and comment.'}
                    </p>
                </div>

                <div className="row gap-2" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ position: 'relative' }}>
                        <PiMagnifyingGlassBold
                            style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', fontSize: '0.85rem' }}
                        />
                        <input
                            type="text"
                            className="control"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search tasks…"
                            style={{ paddingLeft: '2rem', height: '34px', width: '170px', fontSize: '0.8rem' }}
                        />
                    </div>

                    <div style={{ width: '130px' }}>
                        <PicaSelect
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                            options={[{ value: 'all', label: 'All Priorities' }, ...PRIORITY_OPTIONS]}
                        />
                    </div>

                    <div className="row" style={{ background: 'var(--surface-2)', borderRadius: 'var(--r-sm, 6px)', padding: '2px', border: '1px solid var(--surface-3)' }}>
                        <button
                            type="button"
                            className={`btn btn--xs ${viewMode === 'kanban' ? 'btn--primary' : ''}`}
                            onClick={() => setViewMode('kanban')}
                            title="Kanban View"
                        >
                            <PiKanbanBold /> Kanban
                        </button>
                        <button
                            type="button"
                            className={`btn btn--xs ${viewMode === 'list' ? 'btn--primary' : ''}`}
                            onClick={() => setViewMode('list')}
                            title="List View"
                        >
                            <PiListBulletsBold /> List
                        </button>
                    </div>

                    <button type="button" className="btn btn--sm" onClick={loadBoard} title="Refresh from Tracker">
                        <PiArrowsClockwiseBold />
                    </button>

                    {!isClientPortal && trackerProjectId && (
                        <a
                            href={`${trackerUrl.replace(/\/$/, '')}/projects/${trackerProjectId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn--sm"
                            title="Open in tracker.vmcore.in"
                        >
                            <PiArrowSquareOutBold /> Tracker
                        </a>
                    )}

                    <button type="button" className="btn btn--primary btn--sm" onClick={() => openCreateModal('')}>
                        <PiPlusBold /> Add Task
                    </button>
                </div>
            </div>

            {error && (
                <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', color: '#EF4444', marginBottom: '1rem', fontSize: '0.85rem' }}>
                    {error}
                </div>
            )}

            {/* KANBAN VIEW */}
            {viewMode === 'kanban' ? (
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${Math.max(boards.length, 1)}, minmax(240px, 1fr))`,
                        gap: '0.85rem',
                        overflowX: 'auto',
                        paddingBottom: '0.5rem',
                    }}
                >
                    {boards.map((board) => {
                        const colIssues = filteredIssues.filter((i) => String(i.board_id) === String(board.id))
                        return (
                            <div
                                key={board.id}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault()
                                    if (!draggedIssueId) return
                                    const iss = issues.find((x) => x.id === draggedIssueId)
                                    setDraggedIssueId(null)
                                    if (iss) handleMoveBoard(iss, board)
                                }}
                                style={{
                                    background: 'var(--surface-2)',
                                    borderRadius: 'var(--r-md, 10px)',
                                    padding: '0.75rem',
                                    minHeight: '280px',
                                    border: '1px solid var(--surface-3)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.65rem',
                                }}
                            >
                                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div className="row gap-2" style={{ alignItems: 'center' }}>
                                        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text)' }}>
                                            {board.name}
                                        </span>
                                        <span className="pill" style={{ background: 'var(--surface-3)', color: 'var(--text-2)', fontSize: '0.72rem' }}>
                                            {colIssues.length}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-btn"
                                        onClick={() => openCreateModal(String(board.id))}
                                        title={`Add task to ${board.name}`}
                                    >
                                        <PiPlusBold />
                                    </button>
                                </div>

                                {colIssues.length === 0 ? (
                                    <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.78rem' }}>
                                        No tasks
                                    </div>
                                ) : (
                                    colIssues.map((issue) => {
                                        const prio = PRIORITY_COLORS[issue.priority] || PRIORITY_COLORS.medium
                                        const typeStyle = TYPE_COLORS[issue.type] || TYPE_COLORS.task
                                        const assignee = issue.assignee_id ? memberMap[issue.assignee_id] : null
                                        const visibleTags = Array.isArray(issue.labels)
                                            ? issue.labels.filter((l) => !String(l).startsWith('client:'))
                                            : []
                                        const isClientCreated = Array.isArray(issue.labels) && issue.labels.some((l) => String(l).startsWith('client:'))
                                        const preview = stripHtml(issue.description)

                                        return (
                                            <div
                                                key={issue.id}
                                                draggable
                                                onDragStart={() => setDraggedIssueId(issue.id)}
                                                onClick={() => openEditModal(issue)}
                                                style={{
                                                    background: 'var(--surface)',
                                                    border: '1px solid var(--surface-3)',
                                                    borderRadius: 'var(--r-sm, 8px)',
                                                    padding: '0.75rem',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '0.45rem',
                                                }}
                                            >
                                                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                                                    <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
                                                        <span className="pill" style={{ ...typeStyle, fontSize: '0.68rem', textTransform: 'uppercase' }}>
                                                            {issue.type || 'task'}
                                                        </span>
                                                        <span className="pill" style={{ ...prio, fontSize: '0.68rem', textTransform: 'uppercase' }}>
                                                            {issue.priority || 'medium'}
                                                        </span>
                                                        {!isClientPortal && isClientCreated && (
                                                            <span className="pill" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#8B5CF6', fontSize: '0.68rem' }}>
                                                                Client
                                                            </span>
                                                        )}
                                                    </div>
                                                    {issue.key && (
                                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 600 }}>
                                                            {issue.key}
                                                        </span>
                                                    )}
                                                </div>

                                                <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text)', lineHeight: 1.35 }}>
                                                    {issue.title}
                                                </div>

                                                {preview && (
                                                    <p style={{ fontSize: '0.76rem', color: 'var(--text-3)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                                        {preview}
                                                    </p>
                                                )}

                                                {visibleTags.length > 0 && (
                                                    <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
                                                        {visibleTags.map((tag) => (
                                                            <span key={tag} className="pill" style={{ background: 'var(--surface-2)', color: 'var(--text-2)', fontSize: '0.68rem' }}>
                                                                #{tag}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '0.2rem', paddingTop: '0.35rem', borderTop: '1px solid var(--surface-3)' }}>
                                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <PiUserBold /> {assignee ? assignee.name : (isClientPortal ? ownerName : 'Unassigned')}
                                                    </span>
                                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <PiChatCircleTextBold /> Open
                                                    </span>
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        )
                    })}
                </div>
            ) : (
                /* LIST VIEW */
                <div style={{ overflowX: 'auto' }}>
                    <table className="table" style={{ width: '100%' }}>
                        <thead>
                            <tr>
                                <th>Task</th>
                                <th>Board / Status</th>
                                <th>Type</th>
                                <th>Priority</th>
                                <th>Assignee</th>
                                <th>Tags</th>
                                <th style={{ textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredIssues.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-3)' }}>
                                        No tasks found.
                                    </td>
                                </tr>
                            ) : (
                                filteredIssues.map((issue) => {
                                    const board = boards.find((b) => String(b.id) === String(issue.board_id))
                                    const prio = PRIORITY_COLORS[issue.priority] || PRIORITY_COLORS.medium
                                    const typeStyle = TYPE_COLORS[issue.type] || TYPE_COLORS.task
                                    const assignee = issue.assignee_id ? memberMap[issue.assignee_id] : null
                                    const visibleTags = Array.isArray(issue.labels)
                                        ? issue.labels.filter((l) => !String(l).startsWith('client:'))
                                        : []
                                    return (
                                        <tr key={issue.id} onClick={() => openEditModal(issue)} style={{ cursor: 'pointer' }}>
                                            <td>
                                                <div style={{ fontWeight: 600, color: 'var(--text)' }}>{issue.title}</div>
                                                {issue.key && <div className="t-xs" style={{ color: 'var(--text-3)' }}>{issue.key}</div>}
                                            </td>
                                            <td>{board?.name || issue.status || 'Backlog'}</td>
                                            <td>
                                                <span className="pill" style={{ ...typeStyle, textTransform: 'uppercase', fontSize: '0.7rem' }}>
                                                    {issue.type || 'task'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="pill" style={{ ...prio, textTransform: 'uppercase', fontSize: '0.7rem' }}>
                                                    {issue.priority || 'medium'}
                                                </span>
                                            </td>
                                            <td>{assignee ? assignee.name : 'Unassigned'}</td>
                                            <td>
                                                <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
                                                    {visibleTags.map((t) => (
                                                        <span key={t} className="pill" style={{ background: 'var(--surface-2)', fontSize: '0.7rem' }}>
                                                            #{t}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                                                <button type="button" className="icon-btn" onClick={() => openEditModal(issue)} title="Edit">
                                                    <PiPencilSimpleBold />
                                                </button>
                                                <button type="button" className="icon-btn" onClick={() => handleDeleteIssue(issue.id)} title="Delete">
                                                    <PiTrashBold />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* CREATE / EDIT ISSUE MODAL */}
            {modalOpen && (
                <div
                    className="modal-backdrop"
                    onClick={() => setModalOpen(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.55)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1rem',
                    }}
                >
                    <div
                        className="card"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '760px',
                            maxHeight: '90vh',
                            overflowY: 'auto',
                            padding: '1.35rem',
                            background: 'var(--surface)',
                        }}
                    >
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <div>
                                <h3 className="card-title">{editingIssue ? 'Edit Task & Discussion' : 'Create New Task'}</h3>
                                <p className="card-sub">
                                    {editingIssue ? `Synced with Project Tracker${editingIssue.key ? ` (${editingIssue.key})` : ''}` : 'Synced directly to Project Tracker'}
                                </p>
                            </div>
                            <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                                <PiXBold />
                            </button>
                        </div>

                        <form onSubmit={handleSaveIssue} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            <div className="field">
                                <label className="label">Task Title *</label>
                                <input
                                    type="text"
                                    className="control"
                                    required
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    placeholder="e.g. Fix checkout mobile alignment"
                                />
                            </div>

                            <div className="form-grid">
                                <div className="field span-3">
                                    <label className="label">Board Column</label>
                                    <PicaSelect
                                        value={form.board_id}
                                        onChange={(e) => setForm({ ...form, board_id: e.target.value })}
                                        options={boardOptions}
                                    />
                                </div>
                                <div className="field span-3">
                                    <label className="label">Type</label>
                                    <PicaSelect
                                        value={form.type}
                                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                                        options={TYPE_OPTIONS}
                                    />
                                </div>
                                <div className="field span-3">
                                    <label className="label">Priority</label>
                                    <PicaSelect
                                        value={form.priority}
                                        onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                        options={PRIORITY_OPTIONS}
                                    />
                                </div>
                                <div className="field span-3">
                                    <label className="label">Assignee</label>
                                    {isClientPortal ? (
                                        <input
                                            type="text"
                                            className="control"
                                            value={ownerName}
                                            readOnly
                                            disabled
                                        />
                                    ) : (
                                        <PicaSelect
                                            value={form.assignee_id}
                                            onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
                                            options={assigneeOptions}
                                        />
                                    )}
                                </div>
                            </div>

                            {/* Labels / Tags */}
                            <div className="field">
                                <label className="label">
                                    <PiTagBold style={{ verticalAlign: 'middle', marginRight: '0.25rem' }} /> Labels / Tags
                                </label>
                                <div className="row gap-2" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                                    {form.labels.map((tag) => (
                                        <span key={tag} className="pill" style={{ background: 'var(--surface-2)', color: 'var(--text)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                            #{tag}
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveTag(tag)}
                                                style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 0 }}
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                    <input
                                        type="text"
                                        className="control"
                                        value={tagInput}
                                        onChange={(e) => setTagInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ',') {
                                                e.preventDefault()
                                                handleAddTag()
                                            }
                                        }}
                                        placeholder="Type tag & press Enter…"
                                        style={{ width: '190px', height: '32px', fontSize: '0.82rem' }}
                                    />
                                </div>
                            </div>

                            {/* Rich Text Description + Image Upload */}
                            <div className="field">
                                <label className="label">Description (Rich Text &amp; Images)</label>
                                <RichTextEditor
                                    value={form.description}
                                    onChange={(html) => setForm((prev) => ({ ...prev, description: html }))}
                                    onUploadImage={handleUploadImage}
                                    placeholder="Describe requirements, paste screenshots or upload images…"
                                />
                            </div>

                            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <div>
                                    {editingIssue && (
                                        <button
                                            type="button"
                                            className="btn btn--sm"
                                            style={{ color: '#EF4444' }}
                                            onClick={() => handleDeleteIssue(editingIssue.id)}
                                        >
                                            <PiTrashBold /> Delete Task
                                        </button>
                                    )}
                                </div>
                                <div className="row gap-2">
                                    <button type="button" className="btn btn--sm" onClick={() => setModalOpen(false)}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn btn--primary btn--sm" disabled={saving}>
                                        {saving ? 'Saving…' : editingIssue ? 'Save Changes' : 'Create Task'}
                                    </button>
                                </div>
                            </div>
                        </form>

                        {/* COMMENTS & @MENTIONS */}
                        {editingIssue && (
                            <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--surface-3)' }}>
                                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <PiChatCircleTextBold /> Comments ({comments.length})
                                </h4>

                                {loadingComments ? (
                                    <p className="t-xs" style={{ color: 'var(--text-3)' }}>Loading comments…</p>
                                ) : comments.length === 0 ? (
                                    <p className="t-xs" style={{ color: 'var(--text-3)', marginBottom: '0.75rem' }}>
                                        No comments yet. Use @name to tag team members.
                                    </p>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '0.9rem', maxHeight: '220px', overflowY: 'auto' }}>
                                        {comments.map((c) => {
                                            const author = c.author_name || c.user?.name || memberMap[c.user_id]?.name || 'User'
                                            return (
                                                <div
                                                    key={c.id}
                                                    style={{
                                                        background: 'var(--surface-2)',
                                                        border: '1px solid var(--surface-3)',
                                                        borderRadius: '8px',
                                                        padding: '0.6rem 0.75rem',
                                                    }}
                                                >
                                                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                                                        <span style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text)' }}>{author}</span>
                                                        <div className="row gap-2" style={{ alignItems: 'center' }}>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>
                                                                {c.created_at ? new Date(c.created_at).toLocaleString() : ''}
                                                            </span>
                                                            {!isClientPortal && (
                                                                <button
                                                                    type="button"
                                                                    className="icon-btn"
                                                                    onClick={() => handleDeleteComment(c.id)}
                                                                    title="Delete comment"
                                                                    style={{ fontSize: '0.75rem' }}
                                                                >
                                                                    <PiTrashBold />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div style={{ fontSize: '0.83rem', color: 'var(--text-2)', whiteSpace: 'pre-wrap' }}>
                                                        {c.content}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}

                                {/* Add Comment with @mention */}
                                <div style={{ position: 'relative' }}>
                                    {mentionOpen && filteredMentions.length > 0 && (
                                        <div
                                            style={{
                                                position: 'absolute',
                                                bottom: '100%',
                                                left: 0,
                                                marginBottom: '0.35rem',
                                                background: 'var(--surface)',
                                                border: '1px solid var(--surface-3)',
                                                borderRadius: '8px',
                                                boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                                                zIndex: 20,
                                                minWidth: '220px',
                                                overflow: 'hidden',
                                            }}
                                        >
                                            {filteredMentions.map((m) => (
                                                <button
                                                    key={m.user_id}
                                                    type="button"
                                                    onClick={() => insertMention(m)}
                                                    style={{
                                                        width: '100%',
                                                        textAlign: 'left',
                                                        padding: '0.5rem 0.75rem',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderBottom: '1px solid var(--surface-3)',
                                                        cursor: 'pointer',
                                                        color: 'var(--text)',
                                                        fontSize: '0.82rem',
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                    }}
                                                >
                                                    <span style={{ fontWeight: 600 }}>{m.name}</span>
                                                    <span style={{ color: 'var(--text-3)', fontSize: '0.74rem' }}>{m.role}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    <div className="row gap-2" style={{ alignItems: 'flex-end' }}>
                                        <textarea
                                            ref={commentInputRef}
                                            className="control"
                                            rows={2}
                                            value={commentText}
                                            onChange={(e) => handleCommentChange(e.target.value)}
                                            placeholder="Write a comment… type @ to mention someone"
                                            style={{ flex: 1, fontSize: '0.84rem' }}
                                        />
                                        <button
                                            type="button"
                                            className="btn btn--primary btn--sm"
                                            disabled={postingComment || !commentText.trim()}
                                            onClick={handlePostComment}
                                        >
                                            <PiPaperPlaneRightBold /> {postingComment ? 'Sending…' : 'Comment'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </section>
    )
}

export default TrackerKanbanBoard
