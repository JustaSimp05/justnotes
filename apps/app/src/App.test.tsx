import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the notes screen inside the app layout', async () => {
    render(<App />)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Nueva nota' })).toBeInTheDocument()
  })
})
