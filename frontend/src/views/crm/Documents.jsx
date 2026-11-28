import { useState, useEffect, useMemo } from 'react'
import WordDocumentEditor from './components/WordDocumentEditor'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetDocuments,
    apiCreateDocument,
    apiUpdateDocument,
    apiDeleteDocument,
    apiGetDocumentTemplates,
    apiGetDocumentTypes,
    apiCreateDocumentType,
    apiGetClients,
    apiGetProjects,
    apiGenerateAiDocument,
    apiGetAiSettings,
} from '@/services/CrmService'
import {
    PiSparkleFill,
    PiLightningFill,
    PiPaperPlaneRightFill,
    PiCheckBold,
    PiPlusBold,
    PiGearBold,
    PiArrowsCounterClockwiseBold,
} from 'react-icons/pi'

const DEFAULT_DOC_TYPES = [
    { key: 'brd', label: 'BRD (Requirements)', badgeCls: 'badge--yellow' },
    { key: 'proposal', label: 'Project Proposal', badgeCls: 'badge--blue' },
    { key: 'sow', label: 'Statement of Work (SOW)', badgeCls: 'badge--ink' },
    { key: 'timeline', label: 'Timeline & Milestones', badgeCls: 'badge--pink' },
    { key: 'technical_spec', label: 'Technical Spec', badgeCls: '' },
    { key: 'contract', label: 'Client Contract', badgeCls: '' },
]

const DOC_STATUSES = [
    { key: 'ALL', label: 'All Statuses' },
    { key: 'draft', label: 'Draft', statusCls: 'is-open' },
    { key: 'in_review', label: 'In Review', statusCls: 'is-wait' },
    { key: 'approved', label: 'Approved', statusCls: 'is-good' },
    { key: 'signed', label: 'Signed', statusCls: 'is-good' },
]

const Documents = () => {
    const [documents, setDocuments] = useState([])
    const [metrics, setMetrics] = useState(null)
    const [clients, setClients] = useState([])
    const [projects, setProjects] = useState([])
    const [templates, setTemplates] = useState({})
    const [docTypes, setDocTypes] = useState(DEFAULT_DOC_TYPES)
    const [addingNewType, setAddingNewType] = useState(false)
    const [newTypeName, setNewTypeName] = useState('')
    const [savingNewType, setSavingNewType] = useState(false)
    const [loading, setLoading] = useState(true)

    // Filters
    const [typeFilter, setTypeFilter] = useState('ALL')
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [searchFilter, setSearchFilter] = useState('')

    // Modal state for Create / Edit
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingDoc, setEditingDoc] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        title: '',
        doc_type: 'brd',
        client_id: '',
        project_id: '',
        status: 'draft',
        version: '1.0',
        content: '',
    })
    const [editorVersion, setEditorVersion] = useState(0)

    // AI Document Copilot State
    const [aiPanelOpen, setAiPanelOpen] = useState(false)
    const [aiPrompt, setAiPrompt] = useState('')
    const [aiLoading, setAiLoading] = useState(false)
    const [aiProvider, setAiProvider] = useState('gemini')
    const [aiAction, setAiAction] = useState('create')
    const [aiResult, setAiResult] = useState(null)
    const [aiSettings, setAiSettings] = useState(null)
    const [aiError, setAiError] = useState(null)

    // Load AI settings
    useEffect(() => {
        apiGetAiSettings().then((resp) => {
            if (resp) {
                setAiSettings(resp)
                if (resp.ai_provider) setAiProvider(resp.ai_provider)
            }
        }).catch(() => {})
    }, [])

    const handleRunAi = async (promptOverride, actionOverride) => {
        const query = promptOverride || aiPrompt
        const action = actionOverride || aiAction
        if (!query.trim()) {
            alert('Please explain what you want the AI to draft in plain English')
            return
        }

        try {
            setAiLoading(true)
            setAiError(null)
            const resp = await apiGenerateAiDocument({
                prompt: query,
                doc_type: formData.doc_type,
                title: formData.title,
                current_content: formData.content,
                action,
                provider: aiProvider,
            })

            if (resp?.success && resp.html) {
                setAiResult(resp)
            } else {
                setAiError(resp?.message || 'Failed to generate document content')
            }
        } catch (err) {
            setAiError(err?.response?.data?.message || err?.message || 'AI generation failed')
        } finally {
            setAiLoading(false)
        }
    }

    const handleApplyAi = (mode = 'replace') => {
        if (!aiResult?.html) return

        if (mode === 'replace') {
            setFormData((prev) => ({
                ...prev,
                content: aiResult.html,
                title: (!prev.title || prev.title.startsWith('New ')) && aiResult.title ? aiResult.title : prev.title,
            }))
            setEditorVersion((v) => v + 1)
        } else if (mode === 'append') {
            setFormData((prev) => ({
                ...prev,
                content: (prev.content ? prev.content + '<hr />' : '') + aiResult.html,
            }))
            setEditorVersion((v) => v + 1)
        }
        setAiResult(null)
        setAiPrompt('')
    }

    // Reader & Print Modal
    const [previewDoc, setPreviewDoc] = useState(null)

    // Close modals with Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (previewDoc) {
                    setPreviewDoc(null)
                } else if (dialogOpen) {
                    setDialogOpen(false)
                }
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [previewDoc, dialogOpen])

    const handlePrintDocument = (doc) => {
        if (!doc) return

        // Remove any previous print iframe
        const existingFrame = document.getElementById('pica-doc-print-frame')
        if (existingFrame) existingFrame.remove()

        const iframe = document.createElement('iframe')
        iframe.id = 'pica-doc-print-frame'
        iframe.style.position = 'fixed'
        iframe.style.right = '0'
        iframe.style.bottom = '0'
        iframe.style.width = '0'
        iframe.style.height = '0'
        iframe.style.border = '0'
        document.body.appendChild(iframe)

        const printDoc = iframe.contentWindow?.document
        if (!printDoc) {
            window.print()
            return
        }

        const safeTitle = (doc.title || 'Document').replace(/</g, '&lt;')
        printDoc.open()
        printDoc.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  @page {
    size: A4;
    margin: 16mm 16mm 18mm 16mm;
    @top-left { content: none; }
    @top-center { content: none; }
    @top-right { content: none; }
    @bottom-left { content: none; }
    @bottom-center {
      content: "Page " counter(page) " of " counter(pages);
      font-family: "Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 10.5px;
      color: #6b7280;
    }
    @bottom-right { content: none; }
  }
  * { box-sizing: border-box; }
  body {
    font-family: "Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #111827;
    background: #ffffff;
    margin: 0;
    padding: 0;
    line-height: 1.65;
    font-size: 13.5px;
  }
  .document-prose h1 { font-size: 22px; font-weight: 700; margin: 0 0 12px 0; color: #111827; page-break-after: avoid; }
  .document-prose h2 { font-size: 17px; font-weight: 700; margin: 18px 0 8px 0; color: #111827; page-break-after: avoid; }
  .document-prose h3 { font-size: 14.5px; font-weight: 600; margin: 14px 0 6px 0; color: #1f2937; page-break-after: avoid; }
  .document-prose p { margin: 0 0 10px 0; color: #1f2937; }
  .document-prose ul { list-style-type: disc; padding-left: 22px; margin: 0 0 12px 0; }
  .document-prose ol { list-style-type: decimal; padding-left: 22px; margin: 0 0 12px 0; }
  .document-prose li { margin-bottom: 4px; color: #1f2937; }
  .document-prose blockquote {
    border-left: 3px solid #d9e81c;
    background: #fafafa;
    padding: 8px 14px;
    margin: 12px 0;
    font-style: italic;
    color: #374151;
    page-break-inside: avoid;
  }
  .document-prose hr {
    border: none;
    border-top: 1px solid #e5e7eb;
    margin: 16px 0;
  }
  .document-prose table {
    width: 100%;
    border-collapse: collapse;
    margin: 14px 0 18px 0;
    font-size: 12.5px;
  }
  .document-prose thead { display: table-header-group; }
  .document-prose tr { page-break-inside: avoid; }
  .document-prose th,
  .document-prose td {
    border: 1px solid #d1d5db;
    padding: 8px 10px;
    text-align: left;
    vertical-align: top;
    word-break: break-word;
  }
  .document-prose th {
    background-color: #f3f4f6;
    font-weight: 700;
    color: #111827;
  }
  .document-prose td {
    background-color: #ffffff;
    color: #1f2937;
  }
  .document-prose img {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    margin: 12px 0;
    border: 1px solid #e5e7eb;
    page-break-inside: avoid;
  }
</style>
</head>
<body>
  <div class="document-prose">
    ${doc.content || '<p>No content written yet.</p>'}
  </div>
</body>
</html>`)
        printDoc.close()

        setTimeout(() => {
            iframe.contentWindow?.focus()
            iframe.contentWindow?.print()
        }, 250)
    }

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [docsResp, clientsResp, projsResp, tmplResp, typesResp] = await Promise.all([
                apiGetDocuments(),
                apiGetClients(),
                apiGetProjects(),
                apiGetDocumentTemplates().catch(() => ({})),
                apiGetDocumentTypes().catch(() => ({ types: DEFAULT_DOC_TYPES })),
            ])

            if (docsResp) {
                setDocuments(Array.isArray(docsResp) ? docsResp : (docsResp.documents || docsResp.data || []))
                setMetrics(docsResp.metrics || null)
            }
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
            setProjects(Array.isArray(projsResp) ? projsResp : (projsResp?.projects || projsResp?.data || []))
            setTemplates(tmplResp || {})
            if (Array.isArray(typesResp?.types) && typesResp.types.length > 0) {
                setDocTypes(typesResp.types)
            }
        } catch (err) {
            console.error('Failed to load documents', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleOpenCreate = (initialType = 'brd') => {
        setEditingDoc(null)
        setAddingNewType(false)
        setNewTypeName('')
        const defaultClient = clients[0]
        const defaultProject = projects[0]
        const templateContent = templates[initialType] || ''

        setFormData({
            title: `New ${docTypes.find((d) => d.key === initialType)?.label || 'Document'}`,
            doc_type: initialType,
            client_id: defaultClient?.id || '',
            project_id: defaultProject?.id || '',
            status: 'draft',
            version: '1.0',
            content: templateContent,
        })
        setEditorVersion((v) => v + 1)
        setDialogOpen(true)
    }

    const handleOpenEdit = (doc) => {
        setEditingDoc(doc)
        setAddingNewType(false)
        setNewTypeName('')
        setFormData({
            title: doc.title,
            doc_type: doc.doc_type,
            client_id: doc.client_id || '',
            project_id: doc.project_id || '',
            status: doc.status,
            version: doc.version || '1.0',
            content: doc.content || '',
        })
        setEditorVersion((v) => v + 1)
        setDialogOpen(true)
    }

    const handleApplyTemplate = (type) => {
        setFormData((prev) => ({
            ...prev,
            doc_type: type,
            content: !editingDoc && templates[type] ? templates[type] : prev.content,
        }))
        if (!editingDoc && templates[type]) {
            setEditorVersion((v) => v + 1)
        }
    }

    const handleAddCustomType = async () => {
        const trimmed = newTypeName.trim()
        if (!trimmed) return
        try {
            setSavingNewType(true)
            const resp = await apiCreateDocumentType({ label: trimmed })
            if (Array.isArray(resp?.types)) {
                setDocTypes(resp.types)
            }
            if (resp?.type?.key) {
                setFormData((prev) => ({ ...prev, doc_type: resp.type.key }))
            }
            setNewTypeName('')
            setAddingNewType(false)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to save document type')
        } finally {
            setSavingNewType(false)
        }
    }

    const handleSaveDoc = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            if (editingDoc) {
                await apiUpdateDocument(editingDoc.id, formData)
            } else {
                await apiCreateDocument(formData)
            }
            setDialogOpen(false)
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        } finally {
            setSubmitting(false)
        }
    }

    const handleDeleteDoc = async (id) => {
        if (!window.confirm('Delete this document?')) return
        try {
            await apiDeleteDocument(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredDocs = useMemo(() => {
        return (Array.isArray(documents) ? documents : []).filter((doc) => {
            const matchesType = typeFilter === 'ALL' || doc.doc_type === typeFilter
            const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter
            const matchesSearch =
                !searchFilter ||
                doc.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
                (doc.client?.name && doc.client.name.toLowerCase().includes(searchFilter.toLowerCase())) ||
                (doc.project?.name && doc.project.name.toLowerCase().includes(searchFilter.toLowerCase()))

            return matchesType && matchesStatus && matchesSearch
        })
    }, [documents, typeFilter, statusFilter, searchFilter])

    const getDocTypeBadge = (type) => {
        const item = docTypes.find((d) => d.key === type)
        return (
            <span className={`badge ${item?.badgeCls || 'badge--blue'}`}>
                {item?.label || type?.replace(/_/g, ' ') || 'Document'}
            </span>
        )
    }

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Documents &amp; Proposals</h1>
                    <p className="lede">
                        Create word-style BRD specifications, project proposals, SOW agreements, and roadmaps with inline image uploads.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => handleOpenCreate('brd')}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New document
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card card--accent kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Total Documents</span>
                            <span className="kpi-value">{metrics?.total || documents.length}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-file"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">{documents.length} specs</span>
                        <span className="kpi-note">live client deliverables</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">BRD Specifications</span>
                            <span className="kpi-value">{metrics?.brd_count || 0}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-form"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="delta is-up">Structured Specs</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Proposals &amp; SOW</span>
                            <span className="kpi-value">{(metrics?.proposal_count || 0) + (metrics?.sow_count || 0)}</span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-rocket"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="kpi-note">Commercial pitches</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Approved &amp; Signed</span>
                            <span className="kpi-value" style={{ color: 'var(--chart-ink)' }}>
                                {(metrics?.approved_count || 0) + (metrics?.signed_count || 0)}
                            </span>
                        </div>
                        <span className="kpi-icon"><svg className="icon" aria-hidden="true"><use href="#i-check"/></svg></span>
                    </div>
                    <div className="kpi-foot">
                        <span className="status is-good">Ready for production</span>
                    </div>
                </section>
            </div>

            {/* Quick Template Launcher Row */}
            <div className="row wrap gap-2 mt-6">
                <span className="t-xs t-3 fw-6" style={{ alignSelf: 'center', marginRight: 'var(--s-2)' }}>Quick Templates:</span>
                <button type="button" className="btn btn--sm" onClick={() => handleOpenCreate('brd')}>
                    + Draft New BRD
                </button>
                <button type="button" className="btn btn--sm" onClick={() => handleOpenCreate('proposal')}>
                    + Client Proposal
                </button>
                <button type="button" className="btn btn--sm" onClick={() => handleOpenCreate('sow')}>
                    + Statement of Work
                </button>
                <button type="button" className="btn btn--sm" onClick={() => handleOpenCreate('timeline')}>
                    + Milestone Roadmap
                </button>
            </div>

            {/* Documents List Card */}
            <section className="card mt-4" aria-label="Documents">
                <div className="toolbar">
                    <div className="chips" role="group" aria-label="Filter by type">
                        {[{ key: 'ALL', label: 'All Documents' }, ...docTypes].map((dt) => (
                            <button
                                key={dt.key}
                                type="button"
                                className="chip"
                                aria-pressed={typeFilter === dt.key}
                                onClick={() => setTypeFilter(dt.key)}
                            >
                                {dt.label}
                            </button>
                        ))}
                    </div>

                    <label className="search" style={{ marginLeft: 'auto' }}>
                        <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                        <span className="sr-only">Search documents</span>
                        <input
                            type="search"
                            placeholder="Search documents…"
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                        />
                    </label>

                    <div className="chips" role="group" aria-label="Filter by status">
                        {DOC_STATUSES.map((st) => (
                            <button
                                key={st.key}
                                type="button"
                                className="chip"
                                aria-pressed={statusFilter === st.key}
                                onClick={() => setStatusFilter(st.key)}
                            >
                                {st.label}
                            </button>
                        ))}
                    </div>

                    <span className="toolbar-end t-sm t-3">
                        <span className="num">{filteredDocs.length}</span> documents
                    </span>
                </div>

                {loading && documents.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                        <p className="t-sm t-3">Loading documents…</p>
                    </div>
                ) : filteredDocs.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No documents found. Click "+ New document" to create one.</p>
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Title &amp; Version</th>
                                    <th>Document Type</th>
                                    <th>Client</th>
                                    <th>Linked Project</th>
                                    <th>Updated</th>
                                    <th>Status</th>
                                    <th className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredDocs.map((doc) => (
                                    <tr key={doc.id}>
                                        <td>
                                            <span className="who">
                                                <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-file"/></svg></span>
                                                <span>
                                                    <button
                                                        type="button"
                                                        style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: 'inherit' }}
                                                        onClick={() => setPreviewDoc(doc)}
                                                    >
                                                        {doc.title}
                                                    </button>
                                                    <small className="mono t-3">v{doc.version || '1.0'}</small>
                                                </span>
                                            </span>
                                        </td>
                                        <td>{getDocTypeBadge(doc.doc_type)}</td>
                                        <td>
                                            <div>
                                                <span className="t-sm d-block">{doc.client?.company_name || doc.client?.name || '-'}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="t-sm">{doc.project?.name || <em className="t-3">General</em>}</span>
                                        </td>
                                        <td className="mono t-xs">
                                            {new Date(doc.updated_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td>
                                            <span className={`status ${doc.status === 'approved' || doc.status === 'signed' ? 'is-good' : doc.status === 'in_review' ? 'is-wait' : 'is-open'}`}>
                                                {doc.status}
                                            </span>
                                        </td>
                                        <td className="ta-r">
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="View & Print PDF"
                                                    onClick={() => setPreviewDoc(doc)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-file"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Document"
                                                    onClick={() => handleOpenEdit(doc)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Delete Document"
                                                    onClick={() => handleDeleteDoc(doc.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Document Editor Modal */}
            {dialogOpen && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setDialogOpen(false)
                    }}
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
                    <div
                        className="modal modal--wide"
                        style={{
                            display: 'block',
                            margin: 0,
                            width: 'min(76rem, 96vw)',
                            maxHeight: '94vh',
                            overflowY: 'auto',
                        }}
                    >
                        <form onSubmit={handleSaveDoc}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingDoc ? 'Edit Document' : 'Create New Document'}</h2>
                                    <p>Rich text editor with tables, formatting, and inline images.</p>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <button
                                        type="button"
                                        className="btn btn--sm"
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.4rem',
                                            backgroundColor: aiPanelOpen ? 'var(--yellow)' : 'var(--surface-2)',
                                            color: aiPanelOpen ? '#0b0b0b' : 'var(--text)',
                                            border: `1px solid ${aiPanelOpen ? 'var(--yellow)' : 'var(--surface-3)'}`,
                                            fontWeight: 600,
                                        }}
                                        onClick={() => setAiPanelOpen(!aiPanelOpen)}
                                    >
                                        <PiSparkleFill style={{ color: aiPanelOpen ? '#0b0b0b' : 'var(--blue)' }} />
                                        <span>{aiPanelOpen ? 'Hide AI Copilot' : '✨ AI Document Copilot'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        onClick={() => setDialogOpen(false)}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    </button>
                                </div>
                            </div>

                            {/* AI Document Copilot Interactive Section */}
                            {aiPanelOpen && (
                                <div
                                    style={{
                                        margin: '0 0 var(--s-4) 0',
                                        padding: '1.25rem',
                                        borderRadius: 'var(--r-md, 12px)',
                                        backgroundColor: 'var(--surface-2)',
                                        border: '1px solid var(--surface-3)',
                                        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <span
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    width: '1.8rem',
                                                    height: '1.8rem',
                                                    borderRadius: '6px',
                                                    backgroundColor: 'var(--yellow)',
                                                    color: '#0b0b0b',
                                                }}
                                            >
                                                <PiSparkleFill style={{ width: '1.1rem', height: '1.1rem' }} />
                                            </span>
                                            <div>
                                                <strong style={{ fontSize: '0.98rem', color: 'var(--text)' }}>
                                                    AI Document Copilot
                                                </strong>
                                                <small className="t-3 d-block">
                                                    Explain in plain English what you want and AI will generate full structured HTML with tables and images.
                                                </small>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', color: 'var(--text-2)' }}>
                                                <span>Engine:</span>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    style={{
                                                        padding: '0.2rem 0.55rem',
                                                        fontSize: '0.78rem',
                                                        backgroundColor: aiProvider === 'gemini' ? 'var(--yellow)' : 'var(--surface)',
                                                        color: aiProvider === 'gemini' ? '#0b0b0b' : 'var(--text)',
                                                        border: `1px solid ${aiProvider === 'gemini' ? 'var(--yellow)' : 'var(--surface-3)'}`,
                                                        fontWeight: aiProvider === 'gemini' ? 700 : 500,
                                                    }}
                                                    onClick={() => setAiProvider('gemini')}
                                                >
                                                    ✨ Gemini
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    style={{
                                                        padding: '0.2rem 0.55rem',
                                                        fontSize: '0.78rem',
                                                        backgroundColor: aiProvider === 'groq' ? 'var(--yellow)' : 'var(--surface)',
                                                        color: aiProvider === 'groq' ? '#0b0b0b' : 'var(--text)',
                                                        border: `1px solid ${aiProvider === 'groq' ? 'var(--yellow)' : 'var(--surface-3)'}`,
                                                        fontWeight: aiProvider === 'groq' ? 700 : 500,
                                                    }}
                                                    onClick={() => setAiProvider('groq')}
                                                >
                                                    ⚡ Groq
                                                </button>
                                            </div>
                                            <a
                                                href="/settings"
                                                target="_blank"
                                                rel="noreferrer"
                                                className="btn btn--sm"
                                                title="Configure Gemini & Groq API Keys in Settings"
                                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
                                            >
                                                <PiGearBold /> Keys
                                            </a>
                                        </div>
                                    </div>

                                    {/* Quick Prompt Starters */}
                                    <div className="row wrap gap-2 mb-3">
                                        <span className="t-xs t-3 fw-6">Quick Prompts:</span>
                                        <button
                                            type="button"
                                            className="chip"
                                            style={{ fontSize: '0.78rem', padding: '0.2rem 0.55rem' }}
                                            onClick={() => {
                                                const p = `Create a complete Business Requirements Document (BRD) for an on-demand SaaS product with user roles, core features, database architecture, and a 4-phase milestone timeline table.`
                                                setAiPrompt(p)
                                                setAiAction('create')
                                                handleRunAi(p, 'create')
                                            }}
                                        >
                                            📝 Full SaaS BRD with Milestones
                                        </button>
                                        <button
                                            type="button"
                                            className="chip"
                                            style={{ fontSize: '0.78rem', padding: '0.2rem 0.55rem' }}
                                            onClick={() => {
                                                const p = `Draft a high-converting Fixed-Price Client Proposal with project background, scope deliverables, commercial investment table with 50/30/20 payment terms, and delivery guarantees.`
                                                setAiPrompt(p)
                                                setAiAction('create')
                                                handleRunAi(p, 'create')
                                            }}
                                        >
                                            💼 Client Proposal &amp; Pricing
                                        </button>
                                        <button
                                            type="button"
                                            className="chip"
                                            style={{ fontSize: '0.78rem', padding: '0.2rem 0.55rem' }}
                                            onClick={() => {
                                                const p = `Draft a Statement of Work (SOW) Agreement clearly detailing in-scope development tasks, explicit out-of-scope exclusions, acceptance criteria, and hourly change order rates.`
                                                setAiPrompt(p)
                                                setAiAction('create')
                                                handleRunAi(p, 'create')
                                            }}
                                        >
                                            📋 Statement of Work (SOW)
                                        </button>
                                        <button
                                            type="button"
                                            className="chip"
                                            style={{ fontSize: '0.78rem', padding: '0.2rem 0.55rem' }}
                                            onClick={() => {
                                                const p = `Generate a structured Comparison and Tiered Pricing Table with features, monthly rates, and SLA support levels in clean HTML.`
                                                setAiPrompt(p)
                                                setAiAction('append')
                                                handleRunAi(p, 'append')
                                            }}
                                        >
                                            📊 Append Pricing Table
                                        </button>
                                    </div>

                                    {/* Plain English Input */}
                                    <div style={{ position: 'relative' }}>
                                        <textarea
                                            className="control"
                                            rows={3}
                                            value={aiPrompt}
                                            onChange={(e) => setAiPrompt(e.target.value)}
                                            placeholder="Explain what you want in simple English... e.g. 'I want a BRD for an e-commerce platform with customer app, admin dashboard, payment gateway comparison table, and a 6-week sprint roadmap with architecture diagram'"
                                            style={{ resize: 'vertical', fontSize: '0.88rem' }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                                    handleRunAi()
                                                }
                                            }}
                                        />
                                    </div>

                                    {/* Action Bar */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="ai_action"
                                                    checked={aiAction === 'create'}
                                                    onChange={() => setAiAction('create')}
                                                />
                                                Generate Full Document
                                            </label>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="ai_action"
                                                    checked={aiAction === 'append'}
                                                    onChange={() => setAiAction('append')}
                                                />
                                                Append Section / Table
                                            </label>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="ai_action"
                                                    checked={aiAction === 'refine'}
                                                    onChange={() => setAiAction('refine')}
                                                />
                                                Refine Existing
                                            </label>
                                        </div>

                                        <button
                                            type="button"
                                            className="btn btn--primary"
                                            disabled={aiLoading || !aiPrompt.trim()}
                                            onClick={() => handleRunAi()}
                                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.95rem' }}
                                        >
                                            {aiLoading ? (
                                                <>
                                                    <div className="spinner" style={{ width: '1rem', height: '1rem' }} />
                                                    <span>Drafting document with {aiProvider === 'gemini' ? 'Gemini' : 'Groq'}…</span>
                                                </>
                                            ) : (
                                                <>
                                                    <PiPaperPlaneRightFill />
                                                    <span>Generate with AI</span>
                                                </>
                                            )}
                                        </button>
                                    </div>

                                    {aiError && (
                                        <div
                                            style={{
                                                marginTop: '0.75rem',
                                                padding: '0.65rem 0.85rem',
                                                borderRadius: 'var(--r-xs, 6px)',
                                                fontSize: '0.82rem',
                                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                                color: '#EF4444',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <span>{aiError}</span>
                                            <a href="/settings" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                                                Check Settings Keys
                                            </a>
                                        </div>
                                    )}

                                    {/* AI Output Ready Banner */}
                                    {aiResult && (
                                        <div
                                            style={{
                                                marginTop: '0.85rem',
                                                padding: '0.85rem 1rem',
                                                borderRadius: 'var(--r-xs, 8px)',
                                                backgroundColor: 'var(--surface)',
                                                border: '1px solid var(--yellow, #f2ff3a)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                gap: '0.75rem',
                                            }}
                                        >
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <PiCheckBold style={{ color: '#10B981', fontWeight: 'bold' }} />
                                                    <strong style={{ fontSize: '0.92rem', color: 'var(--text)' }}>
                                                        AI Draft Ready: "{aiResult.title || 'Generated Specification'}"
                                                    </strong>
                                                </div>
                                                <small className="t-3 d-block mt-1">
                                                    Structured HTML generated with tables, formatting, and sections. Choose how to inject it into the editor:
                                                </small>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm btn--primary"
                                                    onClick={() => handleApplyAi('replace')}
                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                                                >
                                                    <PiSparkleFill /> Replace Editor Content
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn--sm"
                                                    onClick={() => handleApplyAi('append')}
                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                                                >
                                                    <PiPlusBold /> Append to End
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="form-grid">
                                <div className="field full">
                                    <label className="label">Document Title *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.title}
                                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        placeholder="e.g. Next.js SaaS MVP - Business Requirements Document"
                                    />
                                </div>

                                <div className="field">
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                                        <label className="label" style={{ marginBottom: 0 }}>Document Type</label>
                                        <button
                                            type="button"
                                            className="btn btn--sm"
                                            onClick={() => setAddingNewType(!addingNewType)}
                                            style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', height: 'auto' }}
                                        >
                                            {addingNewType ? 'Cancel' : '+ New Type'}
                                        </button>
                                    </div>
                                    {addingNewType ? (
                                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                                            <input
                                                type="text"
                                                className="control"
                                                value={newTypeName}
                                                onChange={(e) => setNewTypeName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault()
                                                        handleAddCustomType()
                                                    }
                                                }}
                                                placeholder="e.g. Feature List"
                                                autoFocus
                                            />
                                            <button
                                                type="button"
                                                className="btn btn--primary btn--sm"
                                                disabled={savingNewType || !newTypeName.trim()}
                                                onClick={handleAddCustomType}
                                                style={{ whiteSpace: 'nowrap' }}
                                            >
                                                {savingNewType ? 'Saving…' : 'Save Type'}
                                            </button>
                                        </div>
                                    ) : (
                                        <PicaSelect
                                            value={formData.doc_type}
                                            onChange={(e) => handleApplyTemplate(e.target.value)}
                                            options={docTypes.map((dt) => ({
                                                value: dt.key,
                                                label: dt.label,
                                            }))}
                                        />
                                    )}
                                </div>

                                <div className="field">
                                    <label className="label">Version</label>
                                    <input
                                        className="control"
                                        value={formData.version}
                                        onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                                        placeholder="1.0"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Client</label>
                                    <PicaSelect
                                        value={formData.client_id}
                                        onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                                        options={[
                                            { value: '', label: '-- No Client --' },
                                            ...(Array.isArray(clients) ? clients : []).map((c) => ({
                                                value: c.id,
                                                label: c.company_name || c.name,
                                            })),
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Linked Project</label>
                                    <PicaSelect
                                        value={formData.project_id}
                                        onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                                        options={[
                                            { value: '', label: '-- No Project --' },
                                            ...(Array.isArray(projects) ? projects : []).map((p) => ({
                                                value: p.id,
                                                label: p.name,
                                            })),
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Status</label>
                                    <PicaSelect
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        options={[
                                            { value: 'draft', label: 'Draft' },
                                            { value: 'in_review', label: 'In Review' },
                                            { value: 'approved', label: 'Approved' },
                                            { value: 'signed', label: 'Signed' },
                                        ]}
                                    />
                                </div>
                            </div>

                            {/* Word Document Editor */}
                            <div className="mt-4" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-3)' }}>
                                <label className="label mb-2 d-block">Document Content</label>
                                <WordDocumentEditor
                                    key={editorVersion}
                                    content={formData.content}
                                    onChange={(html) => setFormData((prev) => ({ ...prev, content: html }))}
                                />
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={submitting}>
                                    {submitting ? 'Saving…' : editingDoc ? 'Update Document' : 'Save Document'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Document Reader / Print Modal */}
            {previewDoc && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setPreviewDoc(null)
                    }}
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
                    <div
                        className="modal modal--wide"
                        style={{
                            display: 'block',
                            margin: 0,
                            width: 'min(58rem, 95vw)',
                            maxHeight: '92vh',
                            overflowY: 'auto',
                        }}
                    >
                        <div style={{ padding: 'var(--s-6)' }}>
                            <div className="row between mb-4 pb-4" style={{ borderBottom: '1px solid var(--surface-3)' }}>
                                <div>
                                    <h2 className="card-title" style={{ fontFamily: 'var(--font-display)' }}>{previewDoc.title}</h2>
                                    <div className="row gap-2 mt-1">
                                        <span className="badge badge--yellow">v{previewDoc.version || '1.0'}</span>
                                        {getDocTypeBadge(previewDoc.doc_type)}
                                        <span className={`status ${previewDoc.status === 'approved' ? 'is-good' : 'is-wait'}`}>{previewDoc.status}</span>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                                    <div style={{ textAlign: 'right' }}>
                                        <strong className="d-block t-sm">{previewDoc.client?.company_name || previewDoc.client?.name || 'General Document'}</strong>
                                        <span className="t-xs t-3 d-block">{previewDoc.project?.name || ''}</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        title="Close (Esc)"
                                        onClick={() => setPreviewDoc(null)}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    </button>
                                </div>
                            </div>

                            <div
                                className="document-prose"
                                style={{ minHeight: '280px', padding: '0.25rem 0' }}
                                dangerouslySetInnerHTML={{ __html: previewDoc.content || '<p class="t-3">No content written yet.</p>' }}
                            />

                            <div className="form-actions mt-6" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 'var(--s-3)' }}>
                                <button type="button" className="btn" onClick={() => handlePrintDocument(previewDoc)}>
                                    <svg className="icon" aria-hidden="true"><use href="#i-printer"/></svg>
                                    Print
                                </button>
                                <a
                                    href={`/api/documents/${previewDoc.id}/pdf`}
                                    download
                                    className="btn btn--primary"
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-download"/></svg>
                                    Download PDF
                                </a>
                                <button type="button" className="btn" onClick={() => setPreviewDoc(null)}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Documents