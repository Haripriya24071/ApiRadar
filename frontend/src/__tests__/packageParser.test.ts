import { describe, it, expect } from 'vitest'
import { parseDependencyFile } from '../lib/packageParser'

describe('parseDependencyFile', () => {
  it('parses package.json dependencies and devDependencies', () => {
    const raw = JSON.stringify({
      dependencies: { stripe: '^14.0.0', openai: '^4.50.0' },
      devDependencies: { typescript: '^5.0.0' },
    })
    const parsed = parseDependencyFile('package.json', raw)
    expect(parsed.dependencies.stripe).toBe('^14.0.0')
    expect(parsed.dependencies.openai).toBe('^4.50.0')
    expect(parsed.devDependencies.typescript).toBe('^5.0.0')
  })

  it('parses requirements.txt packages', () => {
    const raw = 'stripe==10.0.0\nopenai>=1.30.0\n# comment\n'
    const parsed = parseDependencyFile('requirements.txt', raw)
    expect(parsed.dependencies.stripe).toBe('==10.0.0')
    expect(parsed.dependencies.openai).toBe('>=1.30.0')
  })
})
