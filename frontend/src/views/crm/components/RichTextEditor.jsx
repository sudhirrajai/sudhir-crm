import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'

const RichTextEditor = ({ value = '', onChange, onUploadImage, placeholder = 'Write details…' }) => {
    const fileInputRef = useRef(null)
    const [uploadingImg, setUploadingImg] = useState(false)

    const editor = useEditor({
        extensions: [
            StarterKit,
            Underline,
            Link.configure({
                openOnClick: false,
                HTMLAttributes: {
                    target: '_blank',
                    rel: 'noopener noreferrer',
                },
            }),
            Image.configure({
                inline: false,
                allowBase64: true,
                HTMLAttributes: {
                    style: 'max-width: 100%; height: auto; border-radius: 6px; margin: 0.5rem 0;',
                },
            }),
        ],
        content: value || '',
        onUpdate: ({ editor: ed }) => {
            const html = ed.getHTML()
            const isEmpty = html === '<p></p>' || ed.getText().trim() === ''
            onChange?.(isEmpty ? '' : html)
        },
        editorProps: {
            attributes: {
                class: 'rich-task-editor-body',
                'data-placeholder': placeholder,
                style: 'min-height: 110px; max-height: 240px; overflow-y: auto; padding: 0.65rem 0.75rem; outline: none; font-size: 0.875rem; line-height: 1.55; color: var(--text);',
            },
        },
    })

    useEffect(() => {
        if (!editor) return
        const incoming = value || ''
        if (incoming !== editor.getHTML() && !(incoming === '' && editor.getText().trim() === '')) {
            editor.commands.setContent(incoming, false)
        }
    }, [value, editor])

    if (!editor) return null

    const setLink = () => {
        const prevUrl = editor.getAttributes('link').href || ''
        const url = window.prompt('Enter URL:', prevUrl)
        if (url === null) return
        if (url.trim() === '') {
            editor.chain().focus().extendMarkRange('link').unsetLink().run()
            return
        }
        editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
    }

    const btnStyle = (active) => ({
        padding: '0.2rem 0.45rem',
        fontSize: '0.75rem',
        fontWeight: 600,
        borderRadius: 'var(--r-xs, 4px)',
        border: '1px solid transparent',
        background: active ? 'var(--yellow)' : 'transparent',
        color: active ? '#0b0b0b' : 'var(--text-2)',
        cursor: 'pointer',
    })

    return (
        <div
            style={{
                border: '1px solid var(--surface-3)',
                borderRadius: 'var(--r-md, 8px)',
                backgroundColor: 'var(--surface-2)',
                overflow: 'hidden',
            }}
        >
            <div
                className="row gap-1"
                style={{
                    flexWrap: 'wrap',
                    padding: '0.35rem 0.5rem',
                    borderBottom: '1px solid var(--surface-3)',
                    backgroundColor: 'var(--surface)',
                }}
            >
                <button
                    type="button"
                    style={btnStyle(editor.isActive('bold'))}
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    title="Bold"
                >
                    B
                </button>
                <button
                    type="button"
                    style={{ ...btnStyle(editor.isActive('italic')), fontStyle: 'italic' }}
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    title="Italic"
                >
                    I
                </button>
                <button
                    type="button"
                    style={{ ...btnStyle(editor.isActive('underline')), textDecoration: 'underline' }}
                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                    title="Underline"
                >
                    U
                </button>
                <button
                    type="button"
                    style={{ ...btnStyle(editor.isActive('strike')), textDecoration: 'line-through' }}
                    onClick={() => editor.chain().focus().toggleStrike().run()}
                    title="Strikethrough"
                >
                    S
                </button>
                <span style={{ width: '1px', height: '1rem', background: 'var(--surface-3)', margin: '0 0.15rem' }} />
                <button
                    type="button"
                    style={btnStyle(editor.isActive('bulletList'))}
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    title="Bullet List"
                >
                    • List
                </button>
                <button
                    type="button"
                    style={btnStyle(editor.isActive('orderedList'))}
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    title="Numbered List"
                >
                    1. List
                </button>
                <button
                    type="button"
                    style={btnStyle(editor.isActive('blockquote'))}
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                    title="Quote"
                >
                    “ Quote
                </button>
                <button
                    type="button"
                    style={btnStyle(editor.isActive('codeBlock'))}
                    onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                    title="Code Block"
                >
                    {'</>'}
                </button>
                <button
                    type="button"
                    style={btnStyle(editor.isActive('link'))}
                    onClick={setLink}
                    title="Insert Link"
                >
                    Link
                </button>
                <button
                    type="button"
                    style={btnStyle(false)}
                    disabled={uploadingImg}
                    onClick={() => {
                        if (onUploadImage) {
                            fileInputRef.current?.click()
                        } else {
                            const url = window.prompt('Enter image URL:')
                            if (url && url.trim()) {
                                editor.chain().focus().setImage({ src: url.trim() }).run()
                            }
                        }
                    }}
                    title="Insert Image"
                >
                    {uploadingImg ? 'Uploading…' : '🖼 Image'}
                </button>
                {onUploadImage && (
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                            const file = e.target.files?.[0]
                            e.target.value = ''
                            if (!file) return
                            try {
                                setUploadingImg(true)
                                const url = await onUploadImage(file)
                                if (url) {
                                    editor.chain().focus().setImage({ src: url }).run()
                                }
                            } catch (err) {
                                alert(err?.message || 'Failed to upload image')
                            } finally {
                                setUploadingImg(false)
                            }
                        }}
                    />
                )}
            </div>
            <EditorContent editor={editor} />
        </div>
    )
}

export default RichTextEditor
