/** Тот же рисунок, что и в src/app/icon.svg: конверт в виде реплики чата */
export default function Logo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path fill="#2563eb" d="M7 3h18a5 5 0 015 5v11a5 5 0 01-5 5H14l-6.3 5.2A1 1 0 016 28.4V24a5 5 0 01-4-5V8a5 5 0 015-5z" />
      <path fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" d="M8 9.5l8 6.5 8-6.5" />
    </svg>
  );
}
