import { useState, useEffect, useRef } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker'
import mammoth from 'mammoth'
import * as XLSX from 'xlsx'
import {
    PiMagnifyingGlassPlusBold,
    PiMagnifyingGlassMinusBold,
    PiArrowClockwiseBold,
    PiArrowsOutBold,
    PiArrowsInBold,
    PiCaretLeftBold,
    PiCaretRightBold,
    PiCopyBold,
    PiCheckBold,
    PiDownloadSimpleBold,
    PiXBold,
    PiFilePdfFill,
    PiFileImageFill,
    PiFileTextFill,
    PiFileCodeFill,
    PiFileArchiveFill,
    PiFileFill,
} from 'react-icons/pi'

if (!pdfjsLib.GlobalWorkerOptions.workerPort) {
    try {
        pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker()
    } catch {
        // Fallback if Web Worker construction is restricted
    }
}

export const getFileExt = (file) => {
    const raw =
        file?.extension ||
        (file?.original_name && file.original_name.includes('.') ? file.original_name.split('.').pop() : '') ||
        (file?.file_path && file.file_path.includes('.') ? file.file_path.split('.').pop() : '') ||
        ''
    return raw.toLowerCase().trim()
}

export const getFileViewUrl = (file) => {
    if (file?.id) return `/api/files/${file.id}/view`
    if (file?.file_path) return `/storage/${String(file.file_path).replace(/^\/+/, '')}`
    return file?.url || ''
}

export const getFileDownloadUrl = (file) => {
    if (file?.id) return `/api/files/${file.id}/download`
    return getFileViewUrl(file)
}

export const getFileTypeBadge = (file) => {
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

export const getFileIcon = (fileType, ext = '') => {
    if (ext === 'pdf') return <PiFilePdfFill style={{ width: '1.35rem', height: '1.35rem', color: '#EF4444' }} />
    if (fileType === 'image' || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
        return <PiFileImageFill style={{ width: '1.35rem', height: '1.35rem', color: 'var(--pink, #ff2d87)' }} />
    }
    switch (fileType) {
        case 'document':
            return <PiFileTextFill style={{ width: '1.35rem', height: '1.35rem', color: 'var(--blue, #1f7bff)' }} />
        case 'code':
            return <PiFileCodeFill style={{ width: '1.35rem', height: '1.35rem', color: '#10B981' }} />
        case 'archive':
            return <PiFileArchiveFill style={{ width: '1.35rem', height: '1.35rem', color: '#F59E0B' }} />
        default:
            return <PiFileFill style={{ width: '1.35rem', height: '1.35rem', color: 'var(--text-3, #8f8f8a)' }} />
    }
}

const PdfCanvasPages = ({ pdfDoc, scale, rotation, currentPage, onPageVisible }) => {
    const containerRef = useRef(null)

    useEffect(() => {
        if (!pdfDoc || !containerRef.current) return
        let cancelled = false

        const renderAllPages = async () => {
            const container = containerRef.current
            container.innerHTML = ''

            for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
                if (cancelled) return
                const page = await pdfDoc.getPage(pageNum)
                if (cancelled) return

                const viewport = page.getViewport({ scale, rotation })
                const outputScale = window.devicePixelRatio || 1

                const wrapper = document.createElement('div')
                wrapper.dataset.page = String(pageNum)
                wrapper.style.marginBottom = '16px'
                wrapper.style.display = 'flex'
                wrapper.style.flexDirection = 'column'
                wrapper.style.alignItems = 'center'

                const canvas = document.createElement('canvas')
                canvas.width = Math.floor(viewport.width * outputScale)
                canvas.height = Math.floor(viewport.height * outputScale)
                canvas.style.width = `${Math.floor(viewport.width)}px`
                canvas.style.maxWidth = '100%'
                canvas.style.height = 'auto'
                canvas.style.borderRadius = '8px'
                canvas.style.boxShadow = '0 4px 18px rgba(0,0,0,0.18)'
                canvas.style.backgroundColor = '#ffffff'

                const ctx = canvas.getContext('2d')
                const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null

                await page.render({
                    canvasContext: ctx,
                    transform,
                    viewport,
                }).promise

                const label = document.createElement('span')
                label.textContent = `Page ${pageNum} of ${pdfDoc.numPages}`
                label.style.fontSize = '11px'
                label.style.color = 'var(--text-3)'
                label.style.marginTop = '6px'

                wrapper.appendChild(canvas)
                wrapper.appendChild(label)
                container.appendChild(wrapper)
            }
        }

        renderAllPages()
        return () => {
            cancelled = true
        }
    }, [pdfDoc, scale, rotation])

    useEffect(() => {
        if (!containerRef.current) return
        const target = containerRef.current.querySelector(`[data-page="${currentPage}"]`)
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }, [currentPage])

    return <div ref={containerRef} style={{ width: '100%', padding: '0.5rem 0' }} />
}

const NativeFileViewer = ({ file, onClose }) => {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [pdfDoc, setPdfDoc] = useState(null)
    const [numPages, setNumPages] = useState(0)
    const [currentPage, setCurrentPage] = useState(1)
    const [zoom, setZoom] = useState(1.15)
    const [rotation, setRotation] = useState(0)
    const [fullscreen, setFullscreen] = useState(false)
    const [htmlContent, setHtmlContent] = useState('')
    const [textContent, setTextContent] = useState('')
    const [sheets, setSheets] = useState([])
    const [activeSheet, setActiveSheet] = useState(0)
    const [fontSize, setFontSize] = useState(14)
    const [copied, setCopied] = useState(false)

    const ext = getFileExt(file)
    const viewUrl = getFileViewUrl(file)
    const downloadUrl = getFileDownloadUrl(file)
    const isPdf = ext === 'pdf'
    const isImage = file?.file_type === 'image' || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)
    const isDocx = ext === 'docx'
    const isSpreadsheet = ['xlsx', 'xls', 'csv'].includes(ext)
    const isHtml = ['html', 'htm'].includes(ext)
    const isText = ['txt', 'md', 'json', 'xml', 'sql', 'js', 'jsx', 'ts', 'tsx', 'php', 'css', 'yml', 'yaml', 'log', 'env'].includes(ext)

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    useEffect(() => {
        if (!file) return
        setLoading(false)
        setError('')
        setPdfDoc(null)
        setNumPages(0)
        setCurrentPage(1)
        setZoom(isPdf ? 1.15 : 1)
        setRotation(0)
        setHtmlContent('')
        setTextContent('')
        setSheets([])
        setActiveSheet(0)

        if (isImage) return
        if (!isPdf && !isDocx && !isSpreadsheet && !isHtml && !isText) return

        let cancelled = false
        const load = async () => {
            try {
                setLoading(true)
                const resp = await fetch(viewUrl)
                if (!resp.ok) {
                    throw new Error(`Unable to load file (HTTP ${resp.status})`)
                }

                if (isPdf) {
                    const data = await resp.arrayBuffer()
                    const loaded = await pdfjsLib.getDocument({ data }).promise
                    if (!cancelled) {
                        setPdfDoc(loaded)
                        setNumPages(loaded.numPages)
                    }
                } else if (isDocx) {
                    const arrayBuffer = await resp.arrayBuffer()
                    const result = await mammoth.convertToHtml({ arrayBuffer })
                    if (!cancelled) {
                        setHtmlContent(result.value || '<p>Empty Word document.</p>')
                    }
                } else if (isSpreadsheet) {
                    const arrayBuffer = await resp.arrayBuffer()
                    const workbook = XLSX.read(arrayBuffer, { type: 'array' })
                    const parsed = workbook.SheetNames.map((name) => ({
                        name,
                        html: XLSX.utils.sheet_to_html(workbook.Sheets[name], { editable: false }),
                    }))
                    if (!cancelled) {
                        setSheets(parsed)
                        setActiveSheet(0)
                    }
                } else if (isHtml) {
                    const txt = await resp.text()
                    if (txt.includes('<div id="root">')) {
                        throw new Error('Document file was not found on storage.')
                    }
                    if (!cancelled) setHtmlContent(txt)
                } else if (isText) {
                    const txt = await resp.text()
                    if (txt.includes('<div id="root">')) {
                        throw new Error('Text file was not found on storage.')
                    }
                    if (!cancelled) setTextContent(txt)
                }
            } catch (err) {
                if (!cancelled) setError(err?.message || 'Failed to render document.')
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        load()
        return () => {
            cancelled = true
        }
    }, [file])

    if (!file) return null

    const badge = getFileTypeBadge(file)

    const handleCopyText = async () => {
        if (!textContent) return
        try {
            await navigator.clipboard.writeText(textContent)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        } catch {}
    }

    return (
        <div
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.()
            }}
            style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'var(--scrim)',
                zIndex: 120,
                display: 'grid',
                placeItems: 'center',
                padding: fullscreen ? 0 : 'var(--s-3)',
            }}
        >
            <div
                className="modal modal--wide"
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    margin: 0,
                    padding: 0,
                    width: fullscreen ? '100vw' : 'min(68rem, 96vw)',
                    height: fullscreen ? '100vh' : '92vh',
                    maxHeight: fullscreen ? '100vh' : '92vh',
                    borderRadius: fullscreen ? 0 : 'var(--r-lg, 16px)',
                    overflow: 'hidden',
                }}
            >
                {/* Native Pica Viewer Topbar */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.75rem 1rem',
                        backgroundColor: 'var(--surface-2)',
                        borderBottom: '1px solid var(--surface-3)',
                        flexWrap: 'wrap',
                        flexShrink: 0,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 12rem' }}>
                        {getFileIcon(file.file_type, ext)}
                        <div style={{ minWidth: 0 }}>
                            <strong style={{ display: 'block', fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {file.name || file.original_name}
                            </strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '2px' }}>
                                <span className={`badge ${badge.cls}`} style={{ fontSize: '0.7rem' }}>{badge.label}</span>
                                {(file.formatted_size || file.size_formatted) && (
                                    <span className="t-xs t-3 mono">{file.formatted_size || file.size_formatted}</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Native Controls Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {isPdf && numPages > 0 && (
                            <>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    disabled={currentPage <= 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    title="Previous Page"
                                >
                                    <PiCaretLeftBold />
                                </button>
                                <span className="mono t-xs" style={{ padding: '0 0.35rem' }}>
                                    {currentPage} / {numPages}
                                </span>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    disabled={currentPage >= numPages}
                                    onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                                    title="Next Page"
                                >
                                    <PiCaretRightBold />
                                </button>
                                <span style={{ width: '1px', height: '1.25rem', background: 'var(--surface-3)', margin: '0 0.2rem' }} />
                            </>
                        )}

                        {(isPdf || isImage) && (
                            <>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                                    title="Zoom Out"
                                >
                                    <PiMagnifyingGlassMinusBold />
                                </button>
                                <span className="mono t-xs" style={{ minWidth: '3rem', textAlign: 'center' }}>
                                    {Math.round(zoom * 100)}%
                                </span>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                                    title="Zoom In"
                                >
                                    <PiMagnifyingGlassPlusBold />
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setRotation((r) => (r + 90) % 360)}
                                    title="Rotate 90°"
                                >
                                    <PiArrowClockwiseBold />
                                </button>
                            </>
                        )}

                        {(isDocx || isSpreadsheet || isHtml || isText) && (
                            <>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                                    title="Decrease Font Size"
                                >
                                    A-
                                </button>
                                <button
                                    type="button"
                                    className="btn btn--sm"
                                    onClick={() => setFontSize((s) => Math.min(20, s + 1))}
                                    title="Increase Font Size"
                                >
                                    A+
                                </button>
                            </>
                        )}

                        {isText && textContent && (
                            <button
                                type="button"
                                className="btn btn--sm"
                                onClick={handleCopyText}
                                title="Copy Text"
                            >
                                {copied ? <PiCheckBold style={{ color: '#10B981' }} /> : <PiCopyBold />}
                                {copied ? 'Copied' : 'Copy'}
                            </button>
                        )}

                        <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            onClick={() => setFullscreen((f) => !f)}
                            title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                        >
                            {fullscreen ? <PiArrowsInBold /> : <PiArrowsOutBold />}
                        </button>

                        <a
                            href={downloadUrl}
                            download
                            className="btn btn--sm btn--primary"
                            title="Download File"
                        >
                            <PiDownloadSimpleBold />
                            <span>Download</span>
                        </a>

                        <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            onClick={() => onClose?.()}
                            title="Close (Esc)"
                        >
                            <PiXBold />
                        </button>
                    </div>
                </div>

                {/* Multi-Sheet Excel Tabs */}
                {isSpreadsheet && sheets.length > 1 && (
                    <div
                        style={{
                            display: 'flex',
                            gap: '0.4rem',
                            padding: '0.5rem 1rem',
                            backgroundColor: 'var(--surface)',
                            borderBottom: '1px solid var(--surface-3)',
                            overflowX: 'auto',
                            flexShrink: 0,
                        }}
                    >
                        {sheets.map((s, idx) => (
                            <button
                                key={s.name}
                                type="button"
                                className="btn btn--sm"
                                style={{
                                    backgroundColor: activeSheet === idx ? 'var(--yellow)' : 'var(--surface-2)',
                                    color: activeSheet === idx ? '#0b0b0b' : 'var(--text)',
                                    borderColor: activeSheet === idx ? 'var(--yellow)' : 'var(--surface-3)',
                                }}
                                onClick={() => setActiveSheet(idx)}
                            >
                                {s.name}
                            </button>
                        ))}
                    </div>
                )}

                {/* Native Content Canvas */}
                <div
                    style={{
                        flex: 1,
                        overflow: 'auto',
                        padding: isPdf || isImage ? '1.25rem' : '1.5rem',
                        backgroundColor: isPdf || isImage ? 'var(--surface-2)' : 'var(--surface)',
                    }}
                >
                    {loading ? (
                        <div style={{ padding: '4rem 1rem', textAlign: 'center' }}>
                            <div className="spinner" style={{ margin: '0 auto 0.75rem' }} />
                            <p className="t-sm t-3">Rendering document…</p>
                        </div>
                    ) : error ? (
                        <div style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
                            <p className="t-sm" style={{ color: '#ef4444', marginBottom: '1rem' }}>{error}</p>
                            <a href={downloadUrl} download className="btn btn--primary">
                                Download File Instead
                            </a>
                        </div>
                    ) : isPdf && pdfDoc ? (
                        <PdfCanvasPages
                            pdfDoc={pdfDoc}
                            scale={zoom}
                            rotation={rotation}
                            currentPage={currentPage}
                        />
                    ) : isImage ? (
                        <div style={{ display: 'grid', placeItems: 'center', minHeight: '100%' }}>
                            <img
                                src={viewUrl}
                                alt={file.name}
                                style={{
                                    maxWidth: zoom === 1 ? '100%' : 'none',
                                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                                    transformOrigin: 'center center',
                                    transition: 'transform 0.15s ease',
                                    borderRadius: '8px',
                                    boxShadow: '0 4px 18px rgba(0,0,0,0.16)',
                                }}
                            />
                        </div>
                    ) : isSpreadsheet && sheets[activeSheet] ? (
                        <div
                            className="document-prose"
                            style={{ fontSize: `${fontSize}px`, overflowX: 'auto' }}
                            dangerouslySetInnerHTML={{ __html: sheets[activeSheet].html }}
                        />
                    ) : htmlContent ? (
                        <div
                            className="document-prose"
                            style={{ fontSize: `${fontSize}px`, maxWidth: '54rem', margin: '0 auto' }}
                            dangerouslySetInnerHTML={{ __html: htmlContent }}
                        />
                    ) : textContent ? (
                        <pre
                            style={{
                                padding: '1rem',
                                borderRadius: 'var(--r-sm, 8px)',
                                backgroundColor: 'var(--surface-2)',
                                border: '1px solid var(--surface-3)',
                                fontSize: `${fontSize}px`,
                                lineHeight: 1.6,
                                fontFamily: 'var(--font-mono)',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                margin: 0,
                            }}
                        >
                            {textContent}
                        </pre>
                    ) : (
                        <div style={{ padding: '3rem 1rem', textAlign: 'center' }}>
                            <p className="t-sm t-2 mb-3">
                                Preview is not available for <strong>.{ext || 'binary'}</strong> files.
                            </p>
                            <a href={downloadUrl} download className="btn btn--primary">
                                <PiDownloadSimpleBold /> Download File
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default NativeFileViewer
