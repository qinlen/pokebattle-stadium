import React from 'react'

interface BoostArrowIconProps {
  className?: string
  size?: number
}

/**
 * Metin karakteri yerine kullanılan, yukarı doğru hareketli çift ok (Boosted) SVG grafiği.
 * `prefers-reduced-motion: reduce` altında CSS ile sabitlenir.
 */
export const BoostArrowIcon: React.FC<BoostArrowIconProps> = ({ className = '', size = 14 }) => (
  <svg
    className={`pb-boost-arrow ${className}`.trim()}
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <path
      className="pb-boost-arrow-top"
      d="M3.5 8.2L8 3.7L12.5 8.2"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      className="pb-boost-arrow-bot"
      d="M4.2 12.6L8 8.8L11.8 12.6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
