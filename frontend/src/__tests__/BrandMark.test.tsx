import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import BrandMark from '../components/ui/BrandMark'

describe('BrandMark', () => {
  it('renders an accessible SVG logo mark', () => {
    const { container } = render(<BrandMark size={24} />)
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('height', '24')
  })
})
