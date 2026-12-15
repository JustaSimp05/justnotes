import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { settingsLabels } from '../../test/settingsLabels'
import packageJson from '../../../package.json'
import { APP_VERSION } from '../../appVersion'
import { AboutSection } from './AboutSection'

describe('AboutSection', () => {
  it('shows the name, the version and the state of offline use and sync', () => {
    render(<AboutSection labels={settingsLabels.about} version="1.2.3" />)
    expect(screen.getByText('JustNotes')).toBeInTheDocument()
    expect(screen.getByText('1.2.3')).toBeInTheDocument()
    expect(screen.getByText('Offline')).toBeInTheDocument()
    expect(screen.getByText('Sync')).toBeInTheDocument()
    expect(screen.getByText('No accounts yet: notes stay on this device.')).toBeInTheDocument()
  })
})

describe('APP_VERSION', () => {
  it('is the version of package.json', () => {
    expect(APP_VERSION).toBe(packageJson.version)
  })
})
