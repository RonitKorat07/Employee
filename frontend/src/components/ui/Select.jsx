import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'

function Select({
  label,
  id,
  options = [],
  value,
  onChange,
  placeholder = 'Select option',
  error = '',
  icon: Icon,
  disabled = false,
  searchable = true,
  searchPlaceholder = 'Search...',
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapperRef = useRef(null)
  const searchInputRef = useRef(null)

  const selectedOption = options.find((opt) =>
    typeof opt === 'object' ? opt.value === value : opt === value,
  )
  const selectedLabel = selectedOption
    ? typeof selectedOption === 'object'
      ? selectedOption.label
      : selectedOption
    : placeholder

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'object' ? opt : { value: opt, label: String(opt) },
  )

  const filteredOptions = searchable
    ? normalizedOptions.filter((opt) => {
        const q = query.trim().toLowerCase()
        if (!q) return true
        return (
          String(opt.label || '').toLowerCase().includes(q) ||
          String(opt.keywords || '').toLowerCase().includes(q)
        )
      })
    : normalizedOptions

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
        setQuery('')
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  useEffect(() => {
    if (open && searchable) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus()
      }, 20)
      return () => clearTimeout(timer)
    }
  }, [open, searchable])

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev
      if (!next) setQuery('')
      return next
    })
  }

  const handleSelect = (optValue) => {
    onChange(optValue)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="mb-1 block text-xs font-medium text-text-secondary"
        >
          {label}
        </label>
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`relative flex h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-surface text-left text-[13px] outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
          Icon ? 'pl-9 pr-2.5' : 'px-3'
        } ${
          error
            ? 'border-danger focus:ring-2 focus:ring-danger-soft'
            : open
              ? 'border-primary ring-2 ring-primary-ring/60'
              : 'border-border hover:border-border-strong'
        }`}
      >
        {Icon && (
          <Icon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        )}
        <span
          className={`truncate ${
            selectedOption ? 'font-medium text-text' : 'text-text-muted'
          }`}
        >
          {selectedLabel}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1 overflow-hidden rounded-lg border border-border bg-surface shadow-[0_10px_28px_rgba(17,24,39,0.12)]">
          {searchable && (
            <div className="border-b border-border bg-bg/60 p-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-md border border-border bg-surface py-1.5 pr-7 pl-8 text-xs text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-ring/50"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      searchInputRef.current?.focus()
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:bg-surface-alt hover:text-text"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-3 text-center text-xs text-text-muted">
                No matching options
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value

                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition ${
                      isSelected
                        ? 'bg-primary-soft font-semibold text-primary'
                        : 'text-text-secondary hover:bg-surface-alt hover:text-text'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  )
}

export default Select
