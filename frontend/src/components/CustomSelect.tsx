import { useEffect, useId, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id?: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  variant?: 'light' | 'dark';
}

export function CustomSelect({
  id,
  label,
  value,
  options,
  onChange,
  variant = 'light',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const buttonId = id || generatedId;

  const selectedOption =
    options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const isDark = variant === 'dark';

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={buttonId}
        className={`mb-1 block text-xs font-semibold ${
          isDark ? 'text-slate-300' : 'text-slate-600'
        }`}
      >
        {label}
      </label>

      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-200 focus:ring-4 focus:outline-none ${
          isDark
            ? 'border-white/15 bg-slate-900/90 text-white hover:border-indigo-400/50 focus:border-indigo-400 focus:ring-indigo-500/20'
            : 'border-slate-200 bg-slate-50/80 text-slate-900 hover:border-indigo-300 hover:bg-white focus:border-indigo-500 focus:bg-white focus:ring-indigo-500/10'
        }`}
      >
        <span className="truncate capitalize">{selectedOption?.label}</span>
        <svg
          className={`ml-2 h-4 w-4 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-indigo-500' : 'text-slate-400'
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={`animate-scale-in absolute z-50 mt-2 max-h-60 w-full overflow-auto rounded-2xl border p-1.5 shadow-2xl ${
            isDark
              ? 'border-white/15 bg-slate-900 text-slate-100'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold capitalize transition ${
                    selected
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                      : isDark
                        ? 'text-slate-200 hover:bg-white/10'
                        : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && <span className="text-xs">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
