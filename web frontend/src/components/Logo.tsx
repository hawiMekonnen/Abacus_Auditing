import React from 'react';

interface LogoProps {
  collapsed?: boolean;
  variant?: 'dark' | 'light';
}

export const LogoMark: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="40" height="40" rx="10" fill="#1E3A8A" />
    {/* rod lines */}
    <line x1="9" y1="13" x2="31" y2="13" stroke="#3B5BA5" strokeWidth="1.5" />
    <line x1="9" y1="20" x2="31" y2="20" stroke="#3B5BA5" strokeWidth="1.5" />
    <line x1="9" y1="27" x2="31" y2="27" stroke="#3B5BA5" strokeWidth="1.5" />
    {/* beads row 1 — one replaced with accent spark */}
    <circle cx="14" cy="13" r="3" fill="#E2E8F0" />
    <circle cx="26" cy="13" r="3.4" fill="#60A5FA" />
    {/* beads row 2 */}
    <circle cx="19" cy="20" r="3" fill="#E2E8F0" />
    <circle cx="28" cy="20" r="3" fill="#E2E8F0" />
    {/* beads row 3 */}
    <circle cx="13" cy="27" r="3" fill="#E2E8F0" />
    <circle cx="24" cy="27" r="3" fill="#E2E8F0" />
  </svg>
);

export const Logo: React.FC<LogoProps> = ({ collapsed = false, variant = 'light' }) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-brand-900';
  return (
    <div className="flex items-center gap-3 overflow-hidden">
      <LogoMark size={36} />
      {!collapsed && (
        <span className={`font-bold text-lg tracking-tight whitespace-nowrap ${textColor}`}>
          Abacus <span className="text-accent-400 font-semibold">Audit</span>
        </span>
      )}
    </div>
  );
};