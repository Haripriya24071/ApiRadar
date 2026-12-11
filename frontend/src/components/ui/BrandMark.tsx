import React from 'react'

export default function BrandMark({ size = 22 }: { size?: number }) {
  const width = Math.round(size * 1.3)
  return (
    <svg
      width={width}
      height={size}
      viewBox="0 0 34 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Compact, subtle "a" tucked before π */}
      <path
        d="M3.5 14.5C4.2 13.2 5.6 12.6 7.1 12.6C9 12.6 10.2 13.7 10.2 15.6V20.5M10.2 16.5H5.5C3.8 16.5 2.8 17.3 2.8 18.5C2.8 19.7 3.8 20.5 5.6 20.5C7.6 20.5 9.1 19.7 10.2 18.3"
        stroke="#111111"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Crisp geometric π */}
      <path d="M14 8.5H30" stroke="#111111" strokeWidth="2.6" strokeLinecap="square" />
      <path d="M18.2 8.5V20.5" stroke="#111111" strokeWidth="2.6" strokeLinecap="square" />
      <path
        d="M25.2 8.5V18.2C25.2 19.6 26.2 20.5 27.6 20.5"
        stroke="#111111"
        strokeWidth="2.6"
        strokeLinecap="square"
      />
      {/* Subtle emerald radar dot */}
      <circle cx="30.5" cy="14" r="2" fill="#10B981" />
    </svg>
  )
}
