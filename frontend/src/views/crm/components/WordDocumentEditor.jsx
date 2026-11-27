import { useRef, useState, useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import Link from '@tiptap/extension-link'
import {
    PiTextBBold,
    PiTextItalicBold,
    PiTextUnderlineBold,
    PiTextStrikethroughBold,
    PiTextAlignLeftBold,
    PiTextAlignCenterBold,
    PiTextAlignRightBold,
    PiTextAlignJustifyBold,
    PiTextHOneBold,
    PiTextHTwoBold,
    PiTextHThreeBold,
    PiImageBold,
    PiTableBold,
    PiListBulletsBold,
    PiListNumbersBold,
    PiQuotesBold,
    PiCodeBold,
    PiArrowCounterClockwiseBold,
    PiArrowClockwiseBold,
    PiLinkBold,
    PiUploadSimpleBold,
    PiMinusBold,
    PiTrashBold,
    PiRowsBold,
    PiColumnsBold,
    PiCheckBold,
} from 'react-icons/pi'
import { apiUploadDocumentImage } from '@/services/CrmService'

const WordDocumentEditor = ({ content = '', onChange }) => {
    const fileInputRef = useRef(null)
    const [uploadingImage, setUploadingImage] = useState(false)
    const [imageUrlDialogOpen, setImageUrlDialogOpen] = useState(false)
    const [urlInput, setUrlInput] = useState('')

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                bulletList: { keepMarks: true },
                orderedList: { keepMarks: true },
            }),
            Underline,
            TextAlign.configure({
                types: ['heading', 'paragraph'],
            }),
            Image.configure({
                inline: true,
                allowBase64: true,
            }),
            Table.configure({
                resizable: true,
            }),
            TableRow,
            TableHeader,
            TableCell,
            Link.configure({
                openOnClick: false,
                HTMLAttributes: {
                    class: 'doc-link',
                },
            }),
        ],
        content: content || '<p>Start drafting your document here...</p>',
        editorProps: {
            attributes: {
                class: 'document-prose focus:outline-none min-h-[460px] leading-relaxed',
            },
        },
        onUpdate: ({ editor }) => {
            const html = editor.getHTML()
            onChange?.(html)
        },
    })

    // Sync content if initial template changes from outside
    useEffect(() => {
        if (editor && content !== undefined) {
            const currentHTML = editor.getHTML()
            if (
                content &&
                currentHTML !== content &&
                (currentHTML === '<p></p>' ||
                    currentHTML === '<p>Start drafting your document here...</p>' ||
                    !currentHTML)
            ) {
                editor.commands.setContent(content)
            }
        }
    }, [content, editor])

    if (!editor) {
        return (
            <div style={{ display: 'flex', height: '12rem', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" />
            </div>
        )
    }

    // Handle Local Image File Upload
    const handleImageFileChange = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return

        try {
            setUploadingImage(true)
            const formData = new FormData()
            formData.append('image', file)

            const resp = await apiUploadDocumentImage(formData)
            if (resp?.url) {
                editor.chain().focus().setImage({ src: resp.url, alt: file.name }).run()
            }
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to upload image')
        } finally {
            setUploadingImage(false)
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
        }
    }

    // Handle Web URL Image Insertion
    const handleInsertImageUrl = () => {
        if (urlInput.trim()) {
            editor.chain().focus().setImage({ src: urlInput.trim() }).run()
            setUrlInput('')
            setImageUrlDialogOpen(false)
        }
    }

    // Handle Link
    const handleToggleLink = () => {
        if (editor.isActive('link')) {
            editor.chain().focus().unsetLink().run()
            return
        }
        const url = window.prompt('Enter hyperlink URL:', 'https://')
        if (url) {
            editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
        }
    }

    // Handle Table Insertion
    const handleInsertTable = () => {
        editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    }

    const ToolBtn = ({ onClick, active, disabled, title, children, className = '', style = {} }) => (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={title}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '2.1rem',
                height: '2.1rem',
                padding: '0 0.45rem',
                borderRadius: 'var(--r-xs, 6px)',
                border: active ? '1px solid var(--yellow, #f2ff3a)' : '1px solid var(--surface-3, #e8e8e5)',
                background: active ? 'var(--yellow, #f2ff3a)' : 'var(--surface, #ffffff)',
                color: active ? '#0b0b0b' : 'var(--text, #151514)',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.35 : 1,
                fontSize: '0.85rem',
                fontWeight: active ? '700' : '600',
                transition: 'all 0.15s ease',
                ...style,
            }}
            className={`doc-tool-btn ${className}`}
        >
            {children}
        </button>
    )

    const Separator = () => (
        <span
            style={{
                width: '1px',
                height: '1.5rem',
                backgroundColor: 'var(--surface-3, #e8e8e5)',
                margin: '0 0.25rem',
                display: 'inline-block',
                flexShrink: 0,
            }}
        />
    )

    const wordCount = editor.getText().split(/\s+/).filter(Boolean).length
    const charCount = editor.getText().length

    return (
        <div
            className="word-editor-wrapper"
            style={{
                border: '1px solid var(--surface-3, #e8e8e5)',
                borderRadius: 'var(--r-md, 14px)',
                overflow: 'hidden',
                backgroundColor: 'var(--surface, #ffffff)',
                boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
            }}
        >
            {/* Sticky Word Formatting Ribbon */}
            <div
                style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 20,
                    backgroundColor: 'var(--surface-2, #f7f7f5)',
                    borderBottom: '1px solid var(--surface-3, #e8e8e5)',
                    padding: '0.5rem 0.65rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.35rem',
                }}
            >
                {/* Undo / Redo */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={() => editor.chain().focus().undo().run()}
                        disabled={!editor.can().undo()}
                        title="Undo (Ctrl+Z)"
                    >
                        <PiArrowCounterClockwiseBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().redo().run()}
                        disabled={!editor.can().redo()}
                        title="Redo (Ctrl+Y)"
                    >
                        <PiArrowClockwiseBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* Headings */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setParagraph().run()}
                        active={editor.isActive('paragraph')}
                        title="Normal Text (Paragraph)"
                    >
                        <span>P</span>
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                        active={editor.isActive('heading', { level: 1 })}
                        title="Heading 1"
                    >
                        <PiTextHOneBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                        active={editor.isActive('heading', { level: 2 })}
                        title="Heading 2"
                    >
                        <PiTextHTwoBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                        active={editor.isActive('heading', { level: 3 })}
                        title="Heading 3"
                    >
                        <PiTextHThreeBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* Text Formatting */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleBold().run()}
                        active={editor.isActive('bold')}
                        title="Bold (Ctrl+B)"
                    >
                        <PiTextBBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleItalic().run()}
                        active={editor.isActive('italic')}
                        title="Italic (Ctrl+I)"
                    >
                        <PiTextItalicBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleUnderline().run()}
                        active={editor.isActive('underline')}
                        title="Underline (Ctrl+U)"
                    >
                        <PiTextUnderlineBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleStrike().run()}
                        active={editor.isActive('strike')}
                        title="Strikethrough"
                    >
                        <PiTextStrikethroughBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleCode().run()}
                        active={editor.isActive('code')}
                        title="Inline Code"
                    >
                        <PiCodeBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* Alignment */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setTextAlign('left').run()}
                        active={editor.isActive({ textAlign: 'left' })}
                        title="Align Left"
                    >
                        <PiTextAlignLeftBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setTextAlign('center').run()}
                        active={editor.isActive({ textAlign: 'center' })}
                        title="Align Center"
                    >
                        <PiTextAlignCenterBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setTextAlign('right').run()}
                        active={editor.isActive({ textAlign: 'right' })}
                        title="Align Right"
                    >
                        <PiTextAlignRightBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                        active={editor.isActive({ textAlign: 'justify' })}
                        title="Justify"
                    >
                        <PiTextAlignJustifyBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* Lists & Quotes */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleBulletList().run()}
                        active={editor.isActive('bulletList')}
                        title="Bullet List"
                    >
                        <PiListBulletsBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleOrderedList().run()}
                        active={editor.isActive('orderedList')}
                        title="Numbered List"
                    >
                        <PiListNumbersBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().toggleBlockquote().run()}
                        active={editor.isActive('blockquote')}
                        title="Quote Callout"
                    >
                        <PiQuotesBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => editor.chain().focus().setHorizontalRule().run()}
                        title="Horizontal Page Divider"
                    >
                        <PiMinusBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* Table Suite */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <ToolBtn
                        onClick={handleInsertTable}
                        active={editor.isActive('table')}
                        title="Insert 3x3 Table"
                    >
                        <PiTableBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                    {editor.isActive('table') && (
                        <>
                            <ToolBtn
                                onClick={() => editor.chain().focus().addRowAfter().run()}
                                title="Add Row Below"
                            >
                                <PiRowsBold style={{ width: '1.05rem', height: '1.05rem' }} />
                            </ToolBtn>
                            <ToolBtn
                                onClick={() => editor.chain().focus().addColumnAfter().run()}
                                title="Add Column Right"
                            >
                                <PiColumnsBold style={{ width: '1.05rem', height: '1.05rem' }} />
                            </ToolBtn>
                            <ToolBtn
                                onClick={() => editor.chain().focus().deleteTable().run()}
                                title="Delete Table"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    minWidth: '2.1rem',
                                    height: '2.1rem',
                                    padding: '0 0.45rem',
                                    borderRadius: 'var(--r-xs, 6px)',
                                    border: '1px solid #fee4e2',
                                    background: '#fef3f2',
                                    color: '#d92d20',
                                    cursor: 'pointer',
                                }}
                            >
                                <PiTrashBold style={{ width: '1.05rem', height: '1.05rem' }} />
                            </ToolBtn>
                        </>
                    )}
                </div>

                <Separator />

                {/* Images & Links */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {/* Hidden Local File Input */}
                    <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={handleImageFileChange}
                        style={{ display: 'none' }}
                    />

                    <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        title="Upload & Insert Image from computer"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            height: '2.1rem',
                            padding: '0 0.75rem',
                            borderRadius: 'var(--r-xs, 6px)',
                            border: '1px solid var(--surface-3, #e8e8e5)',
                            background: 'var(--surface, #ffffff)',
                            color: 'var(--text, #151514)',
                            fontSize: '0.82rem',
                            fontWeight: '600',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                        }}
                        className="doc-upload-btn"
                    >
                        <PiUploadSimpleBold style={{ width: '1.05rem', height: '1.05rem' }} />
                        <span>{uploadingImage ? 'Uploading…' : 'Upload Image'}</span>
                    </button>

                    <ToolBtn
                        onClick={() => setImageUrlDialogOpen(!imageUrlDialogOpen)}
                        title="Insert Image by Web URL"
                        active={imageUrlDialogOpen}
                    >
                        <PiImageBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>

                    <ToolBtn
                        onClick={handleToggleLink}
                        active={editor.isActive('link')}
                        title="Hyperlink"
                    >
                        <PiLinkBold style={{ width: '1.05rem', height: '1.05rem' }} />
                    </ToolBtn>
                </div>
            </div>

            {/* Quick URL Image Input Popup */}
            {imageUrlDialogOpen && (
                <div
                    style={{
                        padding: '0.75rem 1rem',
                        backgroundColor: 'var(--surface-2, #f7f7f5)',
                        borderBottom: '1px solid var(--surface-3, #e8e8e5)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                    }}
                >
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <PiImageBold /> Image URL:
                    </span>
                    <input
                        type="url"
                        placeholder="https://example.com/mockup.png"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        className="control"
                        style={{ flex: 1, height: '2.1rem', fontSize: '0.82rem' }}
                    />
                    <button
                        type="button"
                        className="btn btn--sm btn--primary"
                        onClick={handleInsertImageUrl}
                    >
                        <PiCheckBold /> Insert
                    </button>
                    <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => setImageUrlDialogOpen(false)}
                    >
                        Cancel
                    </button>
                </div>
            )}

            {/* Word Page Document Canvas */}
            <div
                style={{
                    backgroundColor: 'var(--surface-2, #f7f7f5)',
                    padding: '1.5rem',
                    display: 'flex',
                    justifyContent: 'center',
                    minHeight: '520px',
                }}
            >
                <div
                    className="word-doc-sheet"
                    style={{
                        width: '100%',
                        maxWidth: '860px',
                        minHeight: '600px',
                        backgroundColor: 'var(--surface, #ffffff)',
                        color: 'var(--text, #0b0b0b)',
                        border: '1px solid var(--surface-3, #e8e8e5)',
                        borderRadius: 'var(--r-sm, 10px)',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                        padding: '2.25rem 2.75rem',
                    }}
                >
                    <EditorContent editor={editor} className="document-canvas-content" />
                </div>
            </div>

            {/* Footer Status Bar (Word-like word count & status) */}
            <div
                style={{
                    padding: '0.5rem 1rem',
                    backgroundColor: 'var(--surface-2, #f7f7f5)',
                    borderTop: '1px solid var(--surface-3, #e8e8e5)',
                    fontSize: '0.78rem',
                    color: 'var(--text-3, #8f8f8a)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span>
                        <strong style={{ color: 'var(--text)' }}>{wordCount}</strong> words
                    </span>
                    <span>•</span>
                    <span>
                        <strong style={{ color: 'var(--text)' }}>{charCount}</strong> characters
                    </span>
                </div>
                <div style={{ color: 'var(--text-3)' }}>
                    Rich Document Mode (HTML formatting, Tables &amp; Image Engine)
                </div>
            </div>
        </div>
    )
}

export default WordDocumentEditor
