import { useState, useRef, useEffect } from 'react'
import { PiCaretDownBold, PiCheckBold } from 'react-icons/pi'

/**
 * PicaSelect - Premium Custom Dropdown Component
 * Fully themed for Pica design system in both Light and Dark mode.
 * Replaces native OS <select> elements with an accessible, styled popover menu.
 * 
 * Props:
 * - value: currently selected value
 * - onChange: callback when value changes. Supports both `onChange(val)` and `onChange({ target: { value: val } })`
 * - options: Array of { value, label, color, icon, description } or parsed from children
 * - placeholder: default placeholder text
 * - disabled: boolean
 * - className: custom class name
 * - style: custom style object
 * - id: optional id
 * - name: optional name
 */
export const PicaSelect = ({
    value,
    onChange,
    options = [],
    children,
    placeholder = 'Select an option...',
    disabled = false,
    className = '',
    style = {},
    id,
    name,
}) => {
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef(null)

    // Parse options from either `options` prop or `<option>` children
    const parsedOptions = Array.isArray(options) && options.length > 0
        ? options
        : Array.isArray(children)
        ? children.map((c) => ({
              value: c.props.value,
              label: c.props.children,
          }))
        : children && children.props
        ? [{ value: children.props.value, label: children.props.children }]
        : []

    // Find currently selected option
    const selectedOption = parsedOptions.find((opt) => String(opt.value) === String(value))

    // Close on click outside or Escape key
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false)
            }
        }
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsOpen(false)
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
            document.addEventListener('keydown', handleKeyDown)
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [isOpen])

    const handleSelect = (opt) => {
        if (disabled) return
        setIsOpen(false)
        if (onChange) {
            // Emulate native change event so existing handlers work seamlessly
            onChange({
                target: {
                    name,
                    id,
                    value: opt.value,
                },
            })
        }
    }

    return (
        <div
            ref={containerRef}
            className={`pica-select-container ${className}`}
            style={{
                position: 'relative',
                width: '100%',
                ...style,
            }}
        >
            {/* Dropdown Trigger Button */}
            <button
                type="button"
                id={id}
                disabled={disabled}
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className="pica-select-trigger"
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    height: '2.5rem',
                    padding: '0 0.85rem',
                    backgroundColor: 'var(--surface, #ffffff)',
                    color: selectedOption ? 'var(--text, #151514)' : 'var(--text-3, #8f8f8a)',
                    border: isOpen
                        ? '1px solid var(--focus, var(--yellow, #f2ff3a))'
                        : '1px solid var(--surface-3, #dcdcd8)',
                    borderRadius: 'var(--r-md, 12px)',
                    fontSize: '0.9rem',
                    fontFamily: 'var(--font-ui, "Instrument Sans", sans-serif)',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    opacity: disabled ? 0.6 : 1,
                    outline: 'none',
                    boxShadow: isOpen ? '0 0 0 2px rgba(242, 255, 58, 0.25)' : 'none',
                    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
                    textAlign: 'left',
                }}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {selectedOption?.color && (
                        <span
                            style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: selectedOption.color,
                                flexShrink: 0,
                            }}
                        />
                    )}
                    {selectedOption?.icon && (
                        <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                            {selectedOption.icon}
                        </span>
                    )}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </div>

                <PiCaretDownBold
                    style={{
                        width: '0.9rem',
                        height: '0.9rem',
                        color: 'var(--text-3, #8f8f8a)',
                        flexShrink: 0,
                        marginLeft: '0.5rem',
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.18s ease',
                    }}
                />
            </button>

            {/* Custom Themed Dropdown Menu */}
            {isOpen && (
                <div
                    className="pica-select-menu"
                    role="listbox"
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        zIndex: 1050,
                        backgroundColor: 'var(--surface, #ffffff)',
                        border: '1px solid var(--surface-3, #dcdcd8)',
                        borderRadius: 'var(--r-md, 12px)',
                        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.18), 0 3px 8px rgba(0, 0, 0, 0.08)',
                        padding: '0.35rem',
                        maxHeight: '260px',
                        overflowY: 'auto',
                        animation: 'fadeIn 0.12s ease',
                    }}
                >
                    {parsedOptions.length === 0 ? (
                        <div style={{ padding: '0.65rem 0.85rem', color: 'var(--text-3)', fontSize: '0.85rem', textAlign: 'center' }}>
                            No options available
                        </div>
                    ) : (
                        parsedOptions.map((opt, idx) => {
                            const isSelected = String(opt.value) === String(value)
                            return (
                                <div
                                    key={opt.value ?? idx}
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => handleSelect(opt)}
                                    className="pica-select-option"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '0.55rem 0.75rem',
                                        borderRadius: 'var(--r-xs, 6px)',
                                        fontSize: '0.88rem',
                                        fontFamily: 'var(--font-ui, "Instrument Sans", sans-serif)',
                                        color: isSelected ? '#0b0b0b' : 'var(--text, #151514)',
                                        backgroundColor: isSelected
                                            ? 'var(--yellow, #f2ff3a)'
                                            : 'transparent',
                                        fontWeight: isSelected ? '600' : '500',
                                        cursor: 'pointer',
                                        transition: 'background-color 0.1s ease',
                                        marginBottom: idx === parsedOptions.length - 1 ? 0 : '2px',
                                    }}
                                    onMouseEnter={(e) => {
                                        if (!isSelected) {
                                            e.currentTarget.style.backgroundColor = 'var(--surface-2, #f7f7f5)'
                                        }
                                    }}
                                    onMouseLeave={(e) => {
                                        if (!isSelected) {
                                            e.currentTarget.style.backgroundColor = 'transparent'
                                        }
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', overflow: 'hidden' }}>
                                        {opt.color && (
                                            <span
                                                style={{
                                                    width: '8px',
                                                    height: '8px',
                                                    borderRadius: '50%',
                                                    backgroundColor: opt.color,
                                                    flexShrink: 0,
                                                }}
                                            />
                                        )}
                                        {opt.icon && (
                                            <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                                {opt.icon}
                                            </span>
                                        )}
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {opt.label}
                                        </span>
                                    </div>

                                    {isSelected && (
                                        <PiCheckBold
                                            style={{
                                                width: '0.9rem',
                                                height: '0.9rem',
                                                color: '#0b0b0b',
                                                flexShrink: 0,
                                                marginLeft: '0.5rem',
                                            }}
                                        />
                                    )}
                                </div>
                            )
                        })
                    )}
                </div>
            )}
        </div>
    )
}

export default PicaSelect
