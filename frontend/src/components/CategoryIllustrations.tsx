interface CategoryCharacterProps {
  categoryId: string;
}

export function CategoryCharacter({ categoryId }: CategoryCharacterProps) {
  switch (categoryId) {
    case 'music':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <path d="M35 62a25 25 0 0 1 50 0" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
          <rect x="27" y="56" width="12" height="22" rx="6" fill="#f0abfc" />
          <rect x="81" y="56" width="12" height="22" rx="6" fill="#f0abfc" />
          <circle cx="60" cy="56" r="14" fill="#fde68a" />
          <path d="M44 92c3-12 29-12 32 0" fill="#e879f9" />
          <path d="M90 28v18a5 5 0 1 1-4-4.9V32l12-3v13a5 5 0 1 1-4-4.9V28l-4 0Z" fill="#fde047" />
        </svg>
      );
    case 'dance':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <circle cx="62" cy="30" r="10" fill="#fde68a" />
          <path d="M34 52c10-10 22-8 28-2l22-14" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M60 46 52 74l-14 20M58 70l22 22" stroke="#fbcfe8" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M52 46h16l6 24H46l6-24Z" fill="#f43f5e" />
        </svg>
      );
    case 'games':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <rect x="24" y="45" width="72" height="36" rx="18" fill="#e0f2fe" />
          <path d="M40 57v12M34 63h12" stroke="#0284c7" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="76" cy="58" r="3.8" fill="#6366f1" />
          <circle cx="84" cy="65" r="3.8" fill="#ec4899" />
          <circle cx="76" cy="69" r="3.8" fill="#10b981" />
          <path d="M56 36l4-10 4 10" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'sports':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <path d="M42 36h36v18a18 18 0 0 1-36 0V36Z" fill="#fde047" />
          <path d="M42 41H30c0 11 5 17 12 17M78 41h12c0 11-5 17-12 17" stroke="#fef08a" strokeWidth="4" fill="none" />
          <path d="M60 72v14M46 86h28" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
    case 'theatre':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <path d="M28 38c12-5 22-5 30 0v22c0 12-7 20-15 22-8-2-15-10-15-22V38Z" fill="#fde68a" />
          <path d="M62 44c12-5 22-5 30 0v22c0 12-7 20-15 22-8-2-15-10-15-22V44Z" fill="#fecdd3" />
          <path d="M36 63c4 5 10 5 14 0" stroke="#9f1239" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M70 72c4-5 10-5 14 0" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'conference':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <rect x="51" y="28" width="18" height="30" rx="9" fill="#e0f2fe" />
          <path d="M40 52a20 20 0 0 0 40 0M60 72v16M46 88h28" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'comedy':
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <circle cx="60" cy="60" r="26" fill="#fef08a" />
          <circle cx="51" cy="54" r="3" fill="#0f172a" />
          <circle cx="69" cy="54" r="3" fill="#0f172a" />
          <path d="M48 66c4 9 20 9 24 0Z" fill="#ea580c" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="h-20 w-20 drop-shadow-lg" aria-hidden="true">
          <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.12)" />
          <path d="M32 50a4 4 0 0 1 4-4h48a4 4 0 0 1 4 4v5a5 5 0 0 0 0 10v5a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4v-5a5 5 0 0 0 0-10v-5Z" fill="#e0e7ff" />
          <path d="M68 46v28" stroke="#4f46e5" strokeWidth="3" strokeDasharray="4 4" />
        </svg>
      );
  }
}
