import React from 'react';

interface AutomationStudioLogoProps {
  size?: number;
  variant?: 'blue-on-white' | 'white-on-blue';
  className?: string;
}

/**
 * Simple, high-contrast 2-color (#0265B8 & #FFFFFF) Automation Studio emblem:
 * Precision chamfered PLC badge combining IEC ladder power rails + rung contact/coil geometry.
 */
export const AutomationStudioLogo: React.FC<AutomationStudioLogoProps> = ({
  size = 24,
  variant = 'white-on-blue',
  className = '',
}) => {
  const bg = variant === 'blue-on-white' ? '#0265B8' : '#FFFFFF';
  const fg = variant === 'blue-on-white' ? '#FFFFFF' : '#0265B8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Automation Studio Icon"
    >
      <rect width="32" height="32" rx="7" fill={bg} />
      {/* Left & Right IEC Ladder Power Rails */}
      <rect x="6" y="7" width="2.4" height="18" rx="1.2" fill={fg} />
      <rect x="23.6" y="7" width="2.4" height="18" rx="1.2" fill={fg} />
      {/* Top Ladder Rung: NO Contact -| |- */}
      <path d="M8.4 11.5H13.5M18.5 11.5H23.6" stroke={fg} strokeWidth="2.2" strokeLinecap="round" />
      <rect x="13.2" y="8.2" width="2.1" height="6.6" rx="0.8" fill={fg} />
      <rect x="16.7" y="8.2" width="2.1" height="6.6" rx="0.8" fill={fg} />
      {/* Bottom Branch / Output Node -( )- */}
      <path d="M10.8 11.5V20.5H13.6M18.4 20.5H23.6" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="20.5" r="3.1" stroke={fg} strokeWidth="2.2" />
    </svg>
  );
};
