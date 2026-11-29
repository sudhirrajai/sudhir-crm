import { useState, useEffect } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import mammoth from 'mammoth'
import * as XLSX from 'xlsx'
import {
    apiGetFiles,
    apiCreateFolder,
    apiUpdateFolder,
    apiDeleteFolder,
    apiUploadFile,
    apiUpdateFile,
    apiDeleteFile,
    apiGetClients,
    apiGetProjects,
} from '@/services/CrmService'
import {
    PiFolderFill,
    PiFolderOpenFill,
    PiArrowLeftBold,
    PiFileTextFill,
    PiFileImageFill,
    PiFileCodeFill,
    PiFileArchiveFill,
    PiFilePdfFill,
    PiFileFill,
    PiEyeBold,
} from 'react-icons/pi'

const FILE_TYPES = [
    { key: 'ALL', label: 'All Files' },
    { key: 'document', label: 'Documents & PDFs' },
    { key: 'image', label: 'Images & Mockups' },
    { key: 'code', label: 'Code & Configs' },
    { key: 'archive', label: 'Archives & Backups' },
]

const FOLDER_COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#F2FF3A']

const getFileExt = (file) => {
    const raw =
        file?.extension ||
        (file?.original_name && file.original_name.includes('.') ? file.original_name.split('.').pop() : '') ||
        (file?.file_path && file.file_path.includes('.') ? file.file_path.split('.').pop() : '') ||
        ''
    return raw.toLowerCase().trim()
}

const getSafeFileUrl = (file) => {
    if (file?.id) {
        return `/api/files/${file.id}/view`
    }
    if (file?.file_path) {
        return `/storage/${String(file.file_path).replace(/^\/+/, '')}`
    }
    return file?.url || ''
}

const getFileTypeBadge = (file) => {
    const ext = getFileExt(file)
    if (ext === 'pdf') return { label: 'PDF Document', cls: 'badge--pink' }
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return { label: `${ext.toUpperCase()} Image`, cls: 'badge--blue' }
    if (['html', 'htm'].includes(ext)) return { label: 'CRM Document', cls: 'badge--yellow' }
    if (['doc', 'docx', 'rtf', 'txt', 'md'].includes(ext)) return { label: `${ext.toUpperCase()} Doc`, cls: 'badge--blue' }
    if (['csv', 'xls', 'xlsx'].includes(ext)) return { label: `${ext.toUpperCase()} Sheet`, cls: 'badge--ink' }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return { label: `${ext.toUpperCase()} Archive`, cls: '' }
    if (['js', 'jsx', 'ts', 'tsx', 'php', 'py', 'json', 'css', 'sql', 'xml', 'yml'].includes(ext)) return { label: `${ext.toUpperCase()} Code`, cls: 'badge--ink' }
    return { label: ext ? ext.toUpperCase() : (file?.file_type || 'File'), cls: '' }
}

const getFileIcon = (fileType, ext = '') => {
    if (ext === 'pdf') {
        return <PiFilePdfFill style={{ width: '1.4rem', height: '1.4rem', color: '#EF4444' }} />
    }
    if (fileType === 'image' || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
        return <PiFileImageFill style={{ width: '1.4rem', height: '1.4rem', color: 'var(--pink, #ff2d87)' }} />
    }
    switch (fileType) {
        case 'document':
            return <PiFileTextFill style={{ width: '1.4rem', height: '1.4rem', color: 'var(--blue, #1f7bff)' }} />
        case 'code':
            return <PiFileCodeFill style={{ width: '1.4rem', height: '1.4rem', color: '#10B981' }} />
        case 'archive':
            return <PiFileArchiveFill style={{ width: '1.4rem', height: '1.4rem', color: '#F59E0B' }} />
        default:
            return <PiFileFill style={{ width: '1.4rem', height: '1.4rem', color: 'var(--text-3, #8f8f8a)' }} />
    }
}

const FileManager = () => {
    const [folders, setFolders] = useState([])
    const [allFolders, setAllFolders] = useState([])
    const [files, setFiles] = useState([])
    const [currentFolder, setCurrentFolder] = useState(null)
    const [metrics, setMetrics] = useState(null)
    const [clients, setClients] = useState([])
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    // Current navigation state: null = Root (All Files & Folders)
    const [currentFolderId, setCurrentFolderId] = useState(null)

    // Filters
    const [typeFilter, setTypeFilter] = useState('ALL')
    const [clientFilter, setClientFilter] = useState('ALL')
    const [searchFilter, setSearchFilter] = useState('')

    // Folder Modal
    const [folderDialogOpen, setFolderDialogOpen] = useState(false)
    const [editingFolder, setEditingFolder] = useState(null)
    const [folderForm, setFolderForm] = useState({
        name: '',
        client_id: '',
        project_id: '',
        color: '#6366F1',
    })

    // Upload Modal
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
    const [uploadSubmitting, setUploadSubmitting] = useState(false)
    const [selectedUploadFile, setSelectedUploadFile] = useState(null)
    const [uploadForm, setUploadForm] = useState({
        name: '',
        folder_id: '',
        client_id: '',
        project_id: '',
        notes: '',
    })

    // Edit File Modal
    const [editFileDialogOpen, setEditFileDialogOpen] = useState(false)
    const [editingFile, setEditingFile] = useState(null)
    const [editFileForm, setEditFileForm] = useState({
        name: '',
        folder_id: '',
        notes: '',
    })

    // Built-in Document & File Viewer Modal
    const [viewerFile, setViewerFile] = useState(null)
    const [viewerContent, setViewerContent] = useState('')
    const [viewerHtml, setViewerHtml] = useState('')
    const [viewerError, setViewerError] = useState('')
    const [viewerLoading, setViewerLoading] = useState(false)

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape' && viewerFile) {
                setViewerFile(null)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [viewerFile])

    const handleOpenViewer = async (file) => {
        setViewerFile(file)
        setViewerContent('')
        setViewerHtml('')
        setViewerError('')

        const ext = getFileExt(file)
        const fileUrl = getSafeFileUrl(file)
        if (!fileUrl) {
            setViewerError('File URL is unavailable.')
            return
        }

        const isHtml = ['html', 'htm'].includes(ext)
        const isDocx = ext === 'docx'
        const isSpreadsheet = ['xlsx', 'xls', 'csv'].includes(ext)
        const isText = ['txt', 'md', 'json', 'xml', 'sql', 'js', 'jsx', 'ts', 'tsx', 'php', 'css', 'yml', 'yaml', 'log', 'env'].includes(ext)

        if (!isHtml && !isDocx && !isSpreadsheet && !isText) {
            return
        }

        try {
            setViewerLoading(true)
            const resp = await fetch(fileUrl)
            if (!resp.ok) {
                setViewerError(`Unable to load file (HTTP ${resp.status}).`)
                return
            }

            if (isDocx) {
                const arrayBuffer = await resp.arrayBuffer()
                const result = await mammoth.convertToHtml({ arrayBuffer })
                setViewerHtml(result.value || '<p>Empty Word document.</p>')
            } else if (isSpreadsheet) {
                const arrayBuffer = await resp.arrayBuffer()
                const workbook = XLSX.read(arrayBuffer, { type: 'array' })
                const sheetsHtml = workbook.SheetNames.map((sheetName) => {
                    const ws = workbook.Sheets[sheetName]
                    const tableHtml = XLSX.utils.sheet_to_html(ws, { editable: false })
                    return (workbook.SheetNames.length > 1 ? `<h3>${sheetName}</h3>` : '') + tableHtml
                }).join('<hr />')
                setViewerHtml(sheetsHtml || '<p>Empty spreadsheet.</p>')
            } else if (isHtml) {
                const txt = await resp.text()
                if (txt.includes('<div id="root">')) {
                    setViewerError('Document file was not found on storage.')
                } else {
                    setViewerHtml(txt)
                }
            } else {
                const txt = await resp.text()
                if (txt.includes('<div id="root">')) {
                    setViewerError('Text file was not found on storage.')
                } else {
                    setViewerContent(txt)
                }
            }
        } catch (err) {
            setViewerError(err?.message || 'Failed to load file preview.')
        } finally {
            setViewerLoading(false)
        }
    }

    const fetchAllData = async () => {
        try {
            setLoading(true)
            const [filesResp, clientsResp, projsResp] = await Promise.all([
                apiGetFiles({
                    folder_id: currentFolderId || 'root',
                    client_id: clientFilter !== 'ALL' ? clientFilter : undefined,
                    file_type: typeFilter !== 'ALL' ? typeFilter : undefined,
                    search: searchFilter || undefined,
                }),
                apiGetClients(),
                apiGetProjects(),
            ])

            if (filesResp) {
                setFolders(filesResp.folders || [])
                setAllFolders(filesResp.all_folders || filesResp.folders || [])
                setFiles(filesResp.files || [])
                setCurrentFolder(filesResp.current_folder || null)
                setMetrics(filesResp.metrics || null)
            }
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
            setProjects(Array.isArray(projsResp) ? projsResp : (projsResp?.projects || projsResp?.data || []))
        } catch (err) {
            console.error('Failed to load file assets', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAllData()
    }, [currentFolderId, typeFilter, clientFilter, searchFilter])

    const handleCreateOrEditFolder = async (e) => {
        e.preventDefault()
        try {
            if (editingFolder) {
                await apiUpdateFolder(editingFolder.id, folderForm)
            } else {
                await apiCreateFolder(folderForm)
            }
            setFolderDialogOpen(false)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        }
    }

    const handleDeleteFolder = async (id) => {
        if (!window.confirm('Delete this folder and unlink its files?')) return
        try {
            await apiDeleteFolder(id)
            if (currentFolderId === id) setCurrentFolderId(null)
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    const handleUploadSubmit = async (e) => {
        e.preventDefault()
        if (!selectedUploadFile) {
            alert('Please select a file to upload')
            return
        }

        try {
            setUploadSubmitting(true)
            const data = new FormData()
            data.append('file', selectedUploadFile)
            if (uploadForm.name) data.append('name', uploadForm.name)
            const targetFolder = uploadForm.folder_id || (currentFolderId && currentFolderId !== 'root' ? currentFolderId : '')
            if (targetFolder) data.append('folder_id', targetFolder)
            if (uploadForm.client_id) data.append('client_id', uploadForm.client_id)
            if (uploadForm.project_id) data.append('project_id', uploadForm.project_id)
            if (uploadForm.notes) data.append('notes', uploadForm.notes)

            await apiUploadFile(data)
            setUploadDialogOpen(false)
            setSelectedUploadFile(null)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        } finally {
            setUploadSubmitting(false)
        }
    }

    const handleEditFileSubmit = async (e) => {
        e.preventDefault()
        try {
            await apiUpdateFile(editingFile.id, editFileForm)
            setEditFileDialogOpen(false)
            fetchAllData()
        } catch (err) {
            alert(err.response?.data?.message || err.message)
        }
    }

    const handleDeleteFile = async (id) => {
        if (!window.confirm('Delete this file?')) return
        try {
            await apiDeleteFile(id)
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    const isInsideFolder = currentFolderId && currentFolderId !== 'root'
    const folderDisplayName = currentFolder?.name || allFolders.find((f) => f.id === Number(currentFolderId))?.name || 'Folder'

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Files</h1>
                    <p className="lede">
                        Client asset storage, contracts, mockups, invoices, and source deliverables.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn"
                        onClick={() => {
                            setEditingFolder(null)
                            setFolderForm({
                                name: '',
                                client_id: isInsideFolder ? currentFolder?.client_id || '' : '',
                                project_id: isInsideFolder ? currentFolder?.project_id || '' : '',
                                color: '#6366F1',
                            })
                            setFolderDialogOpen(true)
                        }}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-folder"/></svg>
                        New folder
                    </button>
                    <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => {
                            setUploadForm({
                                name: '',
                                folder_id: isInsideFolder ? currentFolderId : '',
                                client_id: isInsideFolder ? currentFolder?.client_id || '' : '',
                                project_id: isInsideFolder ? currentFolder?.project_id || '' : '',
                                notes: '',
                            })
                            setSelectedUploadFile(null)
                            setUploadDialogOpen(true)
                        }}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-upload"/></svg>
                        Upload
                    </button>
                </div>
            </div>

            {/* Storage Metric Cards */}
            <div className="grid">
                <section className="card span-8 xl-12" aria-labelledby="storeTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="storeTitle">Storage Allocation</h2>
                            <p className="card-sub">
                                {metrics?.formatted_total_size || '0 MB'} used across {metrics?.total_files || files.length} files
                            </p>
                        </div>
                    </div>
                    {(() => {
                        const docC = Number(metrics?.doc_count || 0)
                        const imgC = Number(metrics?.image_count || 0)
                        const codeC = Number(metrics?.code_count || 0)
                        const archC = Number(metrics?.archive_count || 0)
                        const totalC = docC + imgC + codeC + archC
                        const pct = (c) => (totalC > 0 ? `${Math.round((c / totalC) * 100)}%` : '0%')
                        return (
                            <div className="stacked-bar" role="img">
                                {docC > 0 && <span style={{ '--v': pct(docC), '--c': 'var(--chart-ink)' }}></span>}
                                {imgC > 0 && <span style={{ '--v': pct(imgC), '--c': 'var(--blue)' }}></span>}
                                {codeC > 0 && <span style={{ '--v': pct(codeC), '--c': 'var(--pink)' }}></span>}
                                {archC > 0 && <span style={{ '--v': pct(archC), '--c': 'var(--chart-mid)' }}></span>}
                            </div>
                        )
                    })()}
                    <ul className="legend mt-4">
                        <li><span className="mark c-ink"></span>Documents ({metrics?.doc_count || 0})</li>
                        <li><span className="mark c-blue"></span>Images &amp; Mockups ({metrics?.image_count || 0})</li>
                        <li><span className="mark c-pink"></span>Code &amp; Configs ({metrics?.code_count || 0})</li>
                        <li><span className="mark c-soft"></span>Archives ({metrics?.archive_count || 0})</li>
                    </ul>
                </section>

                <section className="card card--accent span-4 xl-12">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title">Quick Directories</h2>
                            <p className="card-sub">{allFolders.length} active folders</p>
                        </div>
                        <span className="kpi-icon"><PiFolderFill style={{ width: '1.25rem', height: '1.25rem' }} /></span>
                    </div>
                    <div className="stack gap-2 mt-2">
                        <div className="row between">
                            <span className="t-xs t-3 d-block uppercase fw-6">Jump to folder:</span>
                            {isInsideFolder && (
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => setCurrentFolderId(null)}
                                >
                                    All Files
                                </button>
                            )}
                        </div>
                        <div className="row wrap gap-2" style={{ maxHeight: '100px', overflowY: 'auto' }}>
                            {allFolders.map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    className="btn btn--sm"
                                    style={{
                                        padding: '0.2rem 0.55rem',
                                        fontSize: '0.8rem',
                                        backgroundColor: currentFolderId === f.id ? 'var(--yellow)' : 'var(--surface-2)',
                                        color: currentFolderId === f.id ? '#0b0b0b' : 'var(--text)',
                                        borderColor: currentFolderId === f.id ? 'var(--yellow)' : 'var(--surface-3)',
                                    }}
                                    onClick={() => setCurrentFolderId(f.id)}
                                >
                                    <span
                                        style={{
                                            width: '7px',
                                            height: '7px',
                                            borderRadius: '50%',
                                            backgroundColor: f.color || 'var(--yellow)',
                                            display: 'inline-block',
                                            marginRight: '5px',
                                        }}
                                    />
                                    {f.name} ({f.files_count || 0})
                                </button>
                            ))}
                        </div>
                    </div>
                </section>
            </div>

            {/* Main File Manager Workspace Card */}
            <section className="card mt-6" aria-label="Files and Folders Explorer" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Explorer Breadcrumb Header */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.9rem 1.25rem',
                        backgroundColor: 'var(--surface-2)',
                        borderBottom: '1px solid var(--surface-3)',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        {isInsideFolder ? (
                            <>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        padding: '0.35rem 0.65rem',
                                        fontWeight: 600,
                                    }}
                                    onClick={() => setCurrentFolderId(null)}
                                >
                                    <PiArrowLeftBold style={{ width: '0.95rem', height: '0.95rem' }} /> Back
                                </button>
                                <span style={{ color: 'var(--text-3)', fontWeight: 600 }}>/</span>
                                <button
                                    type="button"
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        cursor: 'pointer',
                                        color: 'var(--text-2)',
                                        fontSize: '0.92rem',
                                    }}
                                    onClick={() => setCurrentFolderId(null)}
                                >
                                    All Files
                                </button>
                                <span style={{ color: 'var(--text-3)', fontWeight: 600 }}>/</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span
                                        style={{
                                            width: '10px',
                                            height: '10px',
                                            borderRadius: '50%',
                                            backgroundColor: currentFolder?.color || 'var(--yellow)',
                                            display: 'inline-block',
                                        }}
                                    />
                                    <strong style={{ fontSize: '0.98rem', color: 'var(--text)' }}>
                                        {folderDisplayName}
                                    </strong>
                                </div>
                            </>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <PiFolderFill style={{ width: '1.25rem', height: '1.25rem', color: 'var(--yellow)' }} />
                                <strong style={{ fontSize: '1rem', color: 'var(--text)' }}>
                                    All Files &amp; Directories
                                </strong>
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span className="t-xs t-3">
                            {isInsideFolder ? (
                                <><strong>{files.length}</strong> {files.length === 1 ? 'file' : 'files'}</>
                            ) : (
                                <>
                                    <strong>{folders.length}</strong> {folders.length === 1 ? 'folder' : 'folders'},{' '}
                                    <strong>{files.length}</strong> root {files.length === 1 ? 'file' : 'files'}
                                </>
                            )}
                        </span>
                        {isInsideFolder && (
                            <button
                                type="button"
                                className="btn btn--sm btn--primary"
                                onClick={() => {
                                    setUploadForm({
                                        name: '',
                                        folder_id: currentFolderId,
                                        client_id: currentFolder?.client_id || '',
                                        project_id: currentFolder?.project_id || '',
                                        notes: '',
                                    })
                                    setSelectedUploadFile(null)
                                    setUploadDialogOpen(true)
                                }}
                            >
                                <svg className="icon" aria-hidden="true"><use href="#i-upload"/></svg>
                                Upload to {folderDisplayName}
                            </button>
                        )}
                    </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div className="toolbar" style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--surface-3)' }}>
                    <div className="chips" role="group" aria-label="Filter by type">
                        {FILE_TYPES.map((ft) => (
                            <button
                                key={ft.key}
                                type="button"
                                className="chip"
                                aria-pressed={typeFilter === ft.key}
                                onClick={() => setTypeFilter(ft.key)}
                            >
                                {ft.label}
                            </button>
                        ))}
                    </div>

                    <label className="search" style={{ marginLeft: 'auto' }}>
                        <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                        <span className="sr-only">Search files</span>
                        <input
                            type="search"
                            placeholder="Search in this viewâ€¦"
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                        />
                    </label>

                    <div className="chips" role="group" aria-label="Filter by client">
                        <button
                            type="button"
                            className="chip"
                            aria-pressed={clientFilter === 'ALL'}
                            onClick={() => setClientFilter('ALL')}
                        >
                            All Clients
                        </button>
                        {(Array.isArray(clients) ? clients : []).map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                className="chip"
                                aria-pressed={clientFilter === String(c.id)}
                                onClick={() => setClientFilter(String(c.id))}
                            >
                                {c.company_name || c.name}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Table Content */}
                {loading && folders.length === 0 && files.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                        <p className="t-sm t-3">Loading directories and filesâ€¦</p>
                    </div>
                ) : !isInsideFolder && folders.length === 0 && files.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <p className="t-sm t-3">No folders or files found. Click "New folder" or "Upload" to begin.</p>
                    </div>
                ) : isInsideFolder && files.length === 0 && folders.length === 0 ? (
                    <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                        <p className="t-md fw-6 mb-1">This folder is empty</p>
                        <p className="t-sm t-3 mb-4">No files or subfolders have been added to "{folderDisplayName}" yet.</p>
                        <div className="row gap-2" style={{ justifyContent: 'center' }}>
                            <button
                                type="button"
                                className="btn"
                                onClick={() => setCurrentFolderId(null)}
                            >
                                <PiArrowLeftBold /> Go to All Files
                            </button>
                            <button
                                type="button"
                                className="btn btn--primary"
                                onClick={() => {
                                    setUploadForm({
                                        name: '',
                                        folder_id: currentFolderId,
                                        client_id: currentFolder?.client_id || '',
                                        project_id: currentFolder?.project_id || '',
                                        notes: '',
                                    })
                                    setSelectedUploadFile(null)
                                    setUploadDialogOpen(true)
                                }}
                            >
                                <svg className="icon" aria-hidden="true"><use href="#i-upload"/></svg>
                                Upload file here
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Type</th>
                                    <th>Client / Project</th>
                                    <th>Size</th>
                                    <th>Uploaded</th>
                                    <th className="ta-r">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {/* Inside folder: Back navigation row */}
                                {isInsideFolder && (
                                    <tr
                                        style={{ cursor: 'pointer', backgroundColor: 'var(--surface-2)' }}
                                        onClick={() => setCurrentFolderId(null)}
                                        title="Click to go back to All Files"
                                    >
                                        <td colSpan={6} style={{ padding: '0.65rem 1rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-2)' }}>
                                                <PiArrowLeftBold style={{ width: '1rem', height: '1rem', color: 'var(--yellow)' }} />
                                                <strong style={{ fontSize: '0.88rem' }}>.. (Go Back to All Files)</strong>
                                            </div>
                                        </td>
                                    </tr>
                                )}

                                {/* Folders List (Displayed at Root or Subfolders) */}
                                {folders.map((folder) => (
                                    <tr
                                        key={`folder-${folder.id}`}
                                        className="folder-table-row"
                                        style={{ cursor: 'pointer' }}
                                        onClick={() => setCurrentFolderId(folder.id)}
                                        title={`Click to open "${folder.name}" folder`}
                                    >
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <div
                                                    style={{
                                                        width: '2.35rem',
                                                        height: '2.35rem',
                                                        borderRadius: 'var(--r-sm, 8px)',
                                                        backgroundColor: folder.color ? `${folder.color}22` : 'var(--surface-2)',
                                                        border: `1px solid ${folder.color || 'var(--surface-3)'}`,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <PiFolderFill
                                                        style={{
                                                            width: '1.35rem',
                                                            height: '1.35rem',
                                                            color: folder.color || 'var(--yellow)',
                                                        }}
                                                    />
                                                </div>
                                                <div>
                                                    <strong
                                                        style={{
                                                            display: 'block',
                                                            fontSize: '0.93rem',
                                                            color: 'var(--text)',
                                                        }}
                                                    >
                                                        {folder.name}
                                                    </strong>
                                                    <small className="t-3">
                                                        {folder.files_count || 0} {folder.files_count === 1 ? 'file' : 'files'}
                                                    </small>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span
                                                className="badge"
                                                style={{
                                                    backgroundColor: 'var(--surface-2)',
                                                    border: '1px solid var(--surface-3)',
                                                    color: 'var(--text-2)',
                                                    fontSize: '0.75rem',
                                                }}
                                            >
                                                Directory
                                            </span>
                                        </td>
                                        <td>
                                            <div>
                                                <span className="t-sm d-block">
                                                    {folder.client?.company_name || folder.client?.name || '—'}
                                                </span>
                                                <small className="t-3">{folder.project?.name || ''}</small>
                                            </div>
                                        </td>
                                        <td className="mono num t-3">—</td>
                                        <td className="mono t-xs">
                                            {folder.created_at
                                                ? new Date(folder.created_at).toLocaleDateString('en-GB', {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      year: 'numeric',
                                                  })
                                                : '—'}
                                        </td>
                                        <td className="ta-r" onClick={(e) => e.stopPropagation()}>
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Open Folder"
                                                    onClick={() => setCurrentFolderId(folder.id)}
                                                >
                                                    <PiFolderOpenFill style={{ width: '1.05rem', height: '1.05rem' }} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Folder"
                                                    onClick={() => {
                                                        setEditingFolder(folder)
                                                        setFolderForm({
                                                            name: folder.name,
                                                            client_id: folder.client_id || '',
                                                            project_id: folder.project_id || '',
                                                            color: folder.color || '#6366F1',
                                                        })
                                                        setFolderDialogOpen(true)
                                                    }}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Delete Folder"
                                                    onClick={() => handleDeleteFolder(folder.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}

                                {/* Files List */}
                                {files.map((file) => {
                                    const ext = getFileExt(file)
                                    const typeBadge = getFileTypeBadge(file)
                                    return (
                                    <tr
                                        key={`file-${file.id}`}
                                        className="folder-table-row"
                                        style={{ cursor: 'pointer' }}
                                        onClick={() => handleOpenViewer(file)}
                                        title="Click to preview file"
                                    >
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <div
                                                    style={{
                                                        width: '2.35rem',
                                                        height: '2.35rem',
                                                        borderRadius: 'var(--r-sm, 8px)',
                                                        backgroundColor: 'var(--surface-2)',
                                                        border: '1px solid var(--surface-3)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {getFileIcon(file.file_type, ext)}
                                                </div>
                                                <div>
                                                    <strong
                                                        style={{
                                                            display: 'block',
                                                            fontSize: '0.93rem',
                                                            color: 'var(--text)',
                                                        }}
                                                    >
                                                        {file.name}
                                                    </strong>
                                                    <small className="t-3">
                                                        {file.notes || file.original_name || 'No description'}
                                                    </small>
                                                </div>
                                            </div>
                                        </td>
                                        <td onClick={(e) => e.stopPropagation()}>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                                                <span className={`badge ${typeBadge.cls}`} style={{ fontSize: '0.74rem' }}>
                                                    {typeBadge.label}
                                                </span>
                                                {file.folder && (
                                                    <button
                                                        type="button"
                                                        className="badge"
                                                        style={{
                                                            backgroundColor: 'var(--surface-2)',
                                                            borderColor: file.folder.color || 'var(--surface-3)',
                                                            cursor: 'pointer',
                                                            fontSize: '0.72rem',
                                                        }}
                                                        onClick={() => setCurrentFolderId(file.folder.id)}
                                                        title={`Go to ${file.folder.name}`}
                                                    >
                                                        <PiFolderFill style={{ width: '0.72rem', height: '0.72rem', marginRight: '3px' }} />
                                                        {file.folder.name}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <div>
                                                <span className="t-sm d-block">
                                                    {file.client?.company_name || file.client?.name || '—'}
                                                </span>
                                                <small className="t-3">{file.project?.name || ''}</small>
                                            </div>
                                        </td>
                                        <td className="mono num">{file.formatted_size || file.size_formatted || '—'}</td>
                                        <td className="mono t-xs">
                                            {file.created_at
                                                ? new Date(file.created_at).toLocaleDateString('en-GB', {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      year: 'numeric',
                                                  })
                                                : '—'}
                                        </td>
                                        <td className="ta-r" onClick={(e) => e.stopPropagation()}>
                                            <div className="row gap-1" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="View File / Document"
                                                    onClick={() => handleOpenViewer(file)}
                                                >
                                                    <PiEyeBold style={{ width: '1rem', height: '1rem' }} />
                                                </button>
                                                <a
                                                    href={file.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    download
                                                    className="icon-btn icon-btn--sm"
                                                    title="Download File"
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-download"/></svg>
                                                </a>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Edit Details"
                                                    onClick={() => {
                                                        setEditingFile(file)
                                                        setEditFileForm({
                                                            name: file.name,
                                                            folder_id: file.folder_id || '',
                                                            notes: file.notes || '',
                                                        })
                                                        setEditFileDialogOpen(true)
                                                    }}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn icon-btn--sm"
                                                    title="Delete File"
                                                    onClick={() => handleDeleteFile(file.id)}
                                                >
                                                    <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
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

            {/* Folder Modal */}
            {folderDialogOpen && (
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
                    <div className="modal" style={{ display: 'block', margin: 0 }}>
                        <form onSubmit={handleCreateOrEditFolder}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingFolder ? 'Edit Folder' : 'New Folder'}</h2>
                                    <p>Organize assets by project or client.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setFolderDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="field mt-3">
                                <label className="label">Folder Name *</label>
                                <input
                                    className="control"
                                    required
                                    value={folderForm.name}
                                    onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })}
                                    placeholder="e.g. Invoices & Contracts, Logos, Wireframes"
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Folder Color</label>
                                <div className="row gap-2 mt-1">
                                    {FOLDER_COLORS.map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            style={{
                                                width: '24px',
                                                height: '24px',
                                                borderRadius: '50%',
                                                backgroundColor: c,
                                                border: folderForm.color === c ? '2px solid var(--text)' : '1px solid var(--surface-3)',
                                                cursor: 'pointer',
                                            }}
                                            onClick={() => setFolderForm({ ...folderForm, color: c })}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="field mt-3">
                                <label className="label">Client (Optional)</label>
                                <PicaSelect
                                    value={folderForm.client_id}
                                    onChange={(e) => setFolderForm({ ...folderForm, client_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- No Client --' },
                                        ...(Array.isArray(clients) ? clients : []).map((c) => ({
                                            value: c.id,
                                            label: c.company_name || c.name,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Project (Optional)</label>
                                <PicaSelect
                                    value={folderForm.project_id}
                                    onChange={(e) => setFolderForm({ ...folderForm, project_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- No Project --' },
                                        ...(Array.isArray(projects) ? projects : []).map((p) => ({
                                            value: p.id,
                                            label: p.name,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setFolderDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary">
                                    {editingFolder ? 'Update Folder' : 'Create Folder'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Upload Modal */}
            {uploadDialogOpen && (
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
                    <div className="modal" style={{ display: 'block', margin: 0 }}>
                        <form onSubmit={handleUploadSubmit}>
                            <div className="modal-head">
                                <div>
                                    <h2>Upload File</h2>
                                    <p>Upload project contracts, images, configs, or documents.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setUploadDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="field mt-3">
                                <label className="label">Select File *</label>
                                <input
                                    className="control"
                                    type="file"
                                    required
                                    onChange={(e) => setSelectedUploadFile(e.target.files[0])}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Display Name (Optional)</label>
                                <input
                                    className="control"
                                    value={uploadForm.name}
                                    onChange={(e) => setUploadForm({ ...uploadForm, name: e.target.value })}
                                    placeholder="Leave blank to use file name"
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Target Folder</label>
                                <PicaSelect
                                    value={uploadForm.folder_id}
                                    onChange={(e) => setUploadForm({ ...uploadForm, folder_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- Root (No Folder) --' },
                                        ...allFolders.map((f) => ({
                                            value: f.id,
                                            label: f.name,
                                            color: f.color,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Client (Optional)</label>
                                <PicaSelect
                                    value={uploadForm.client_id}
                                    onChange={(e) => setUploadForm({ ...uploadForm, client_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- No Client --' },
                                        ...(Array.isArray(clients) ? clients : []).map((c) => ({
                                            value: c.id,
                                            label: c.company_name || c.name,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Project (Optional)</label>
                                <PicaSelect
                                    value={uploadForm.project_id}
                                    onChange={(e) => setUploadForm({ ...uploadForm, project_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- No Project --' },
                                        ...(Array.isArray(projects) ? projects : []).map((p) => ({
                                            value: p.id,
                                            label: p.name,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Notes / Description (Optional)</label>
                                <input
                                    className="control"
                                    value={uploadForm.notes}
                                    onChange={(e) => setUploadForm({ ...uploadForm, notes: e.target.value })}
                                    placeholder="e.g. Approved logo vector set, staging keys"
                                />
                            </div>

                            <div className="form-actions mt-4">
                                <button type="button" className="btn" onClick={() => setUploadDialogOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={uploadSubmitting}>
                                    {uploadSubmitting ? 'Uploading…' : 'Upload File'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit File Modal */}
            {editFileDialogOpen && editingFile && (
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
                    <div className="modal" style={{ display: 'block', margin: 0 }}>
                        <form onSubmit={handleEditFileSubmit}>
                            <div className="modal-head">
                                <div>
                                    <h2>Edit File</h2>
                                    <p>Update file details or move to another folder.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setEditFileDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="field mt-3">
                                <label className="label">File Display Name *</label>
                                <input
                                    className="control"
                                    required
                                    value={editFileForm.name}
                                    onChange={(e) => setEditFileForm({ ...editFileForm, name: e.target.value })}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Target Folder</label>
                                <PicaSelect
                                    value={editFileForm.folder_id}
                                    onChange={(e) => setEditFileForm({ ...editFileForm, folder_id: e.target.value })}
                                    options={[
                                        { value: '', label: '-- Root (No Folder) --' },
                                        ...allFolders.map((f) => ({
                                            value: f.id,
                                            label: f.name,
                                            color: f.color,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="field mt-3">
                                <label className="label">Notes / Description</label>
                                <input
                                    className="control"
                                    value={editFileForm.notes}
                                    onChange={(e) => setEditFileForm({ ...editFileForm, notes: e.target.value })}
                                />
                            </div>

                            <div className="form-actions mt-4">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => setEditFileDialogOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary">
                                    Update Details
                                </button>
                            </div>
                            </form>
                        </div>
                    </div>
                )}

            {/* Built-in Document & File Viewer Modal */}
            {viewerFile && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setViewerFile(null)
                    }}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 110,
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
                            width: 'min(62rem, 96vw)',
                            maxHeight: '92vh',
                            overflowY: 'auto',
                        }}
                    >
                        <div style={{ padding: 'var(--s-5)' }}>
                            <div className="row between mb-4 pb-3" style={{ borderBottom: '1px solid var(--surface-3)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                    {getFileIcon(viewerFile.file_type, getFileExt(viewerFile))}
                                    <div style={{ minWidth: 0 }}>
                                        <h2 className="card-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {viewerFile.name}
                                        </h2>
                                        <div className="row gap-2 mt-1">
                                            <span className={`badge ${getFileTypeBadge(viewerFile).cls}`}>
                                                {getFileTypeBadge(viewerFile).label}
                                            </span>
                                            <span className="t-xs t-3 mono">{viewerFile.formatted_size || viewerFile.size_formatted || ''}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="row gap-2">
                                    <a
                                        href={getSafeFileUrl(viewerFile)}
                                        target="_blank"
                                        rel="noreferrer"
                                        download
                                        className="btn btn--sm"
                                    >
                                        <svg className="icon icon--sm" aria-hidden="true"><use href="#i-download"/></svg>
                                        Download
                                    </a>
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        onClick={() => setViewerFile(null)}
                                        title="Close (Esc)"
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    </button>
                                </div>
                            </div>

                            {(() => {
                                const ext = getFileExt(viewerFile)
                                const fileUrl = getSafeFileUrl(viewerFile)
                                if (viewerLoading) {
                                    return (
                                        <div style={{ padding: '3rem', textAlign: 'center' }}>
                                            <div className="spinner" style={{ margin: '0 auto 0.75rem' }} />
                                            <p className="t-sm t-3">Loading document preview…</p>
                                        </div>
                                    )
                                }
                                if (viewerError) {
                                    return (
                                        <div style={{ padding: '2.5rem', textAlign: 'center', backgroundColor: 'var(--surface-2)', borderRadius: 'var(--r-sm, 8px)' }}>
                                            <p className="t-sm" style={{ color: '#ef4444' }}>{viewerError}</p>
                                        </div>
                                    )
                                }
                                if (ext === 'pdf') {
                                    return (
                                        <iframe
                                            src={fileUrl}
                                            title={viewerFile.name}
                                            style={{
                                                width: '100%',
                                                height: '72vh',
                                                border: '1px solid var(--surface-3)',
                                                borderRadius: 'var(--r-sm, 8px)',
                                                backgroundColor: '#ffffff',
                                            }}
                                        />
                                    )
                                }
                                if (viewerFile.file_type === 'image' || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
                                    return (
                                        <div style={{ textAlign: 'center', padding: '1rem', backgroundColor: 'var(--surface-2)', borderRadius: 'var(--r-sm, 8px)' }}>
                                            <img
                                                src={fileUrl}
                                                alt={viewerFile.name}
                                                style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: '8px', margin: '0 auto' }}
                                            />
                                        </div>
                                    )
                                }
                                if (viewerHtml) {
                                    return (
                                        <div
                                            className="document-prose"
                                            style={{ padding: '0.5rem 0.25rem', overflowX: 'auto' }}
                                            dangerouslySetInnerHTML={{ __html: viewerHtml }}
                                        />
                                    )
                                }
                                if (viewerContent) {
                                    return (
                                        <pre
                                            style={{
                                                padding: '1rem',
                                                borderRadius: 'var(--r-sm, 8px)',
                                                backgroundColor: 'var(--surface-2)',
                                                border: '1px solid var(--surface-3)',
                                                overflowX: 'auto',
                                                maxHeight: '70vh',
                                                fontSize: '0.84rem',
                                                lineHeight: 1.55,
                                                fontFamily: 'var(--font-mono)',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word',
                                            }}
                                        >
                                            {viewerContent}
                                        </pre>
                                    )
                                }
                                return (
                                    <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'var(--surface-2)', borderRadius: 'var(--r-sm, 8px)' }}>
                                        <p className="t-sm t-2 mb-3">
                                            Preview is not available for <strong>.{ext || 'binary'}</strong> files.
                                        </p>
                                        <a
                                            href={fileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            download
                                            className="btn btn--primary"
                                        >
                                            Download File
                                        </a>
                                    </div>
                                )
                            })()}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default FileManager
