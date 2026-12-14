import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { LanguageProvider, languageStorageKey } from '../../i18n/language'
import { EducationCertifications } from './EducationCertifications'

const originalTitle = document.title
const originalLang = document.documentElement.lang

afterEach(() => {
  localStorage.removeItem(languageStorageKey)
  document.documentElement.lang = originalLang
  document.title = originalTitle
})

test('shows the professional certification with its provider and date', () => {
  render(<EducationCertifications />)
  expect(screen.getByRole('heading', { name: 'Certified Software Engineering Professional' })).toHaveAttribute('lang', 'en')
  expect(screen.getByText('ITAcademy · Belgrade, Serbia')).toBeInTheDocument()
  expect(screen.getByText('2018')).toHaveAttribute('datetime', '2018')
})

test.each([
  ['en', 'Anthropic certificates (19)', 'August 2026'],
  ['sr', 'Sertifikati kompanije Anthropic (19)', 'avgust 2026.'],
])('lists all Anthropic courses in English on the %s page', (language, heading, date) => {
  localStorage.setItem(languageStorageKey, language)
  render(<LanguageProvider><EducationCertifications /></LanguageProvider>)

  expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  expect(screen.getByText(date)).toHaveAttribute('datetime', '2026-08')
  const courses = screen.getByRole('list', { name: heading })
  expect(courses).toHaveAttribute('lang', 'en')
  const titles = within(courses).getAllByRole('listitem').map(item => item.textContent)
  expect(titles.sort()).toEqual([
    'AI Capabilities and Limitations',
    'AI Fluency Framework & Foundations',
    'AI Fluency for Builders',
    'AI Fluency for Small Businesses',
    'AI Fluency for educators',
    'AI Fluency for nonprofits',
    'AI Fluency for students',
    'Building with the Claude API',
    'Claude 101',
    'Claude Code 101',
    'Claude Code in Action',
    'Claude Platform 101',
    'Claude in Amazon Bedrock',
    'Claude on Google Cloud',
    'Introduction to Model Context Protocol',
    'Introduction to agent skills',
    'Introduction to subagents',
    'Model Context Protocol: Advanced Topics',
    'Teaching the AI Fluency Framework',
  ])
})
