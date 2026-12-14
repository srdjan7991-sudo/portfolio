import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Contact } from './Contact'

test('uses the default mail handler for the email link', () => {
  render(<Contact />)
  const email = screen.getByRole('link', { name: 'Email' })
  expect(email).toHaveAttribute('href', 'mailto:srdjan.7991@gmail.com')
  expect(email).not.toHaveAttribute('target')
})

test.each([
  ['LinkedIn', 'https://www.linkedin.com/in/srdjan-pajic-6a8911281/'],
  ['GitHub', 'https://github.com/srdjan7991-sudo'],
])('opens %s in a new tab without an opener or referrer', (name, href) => {
  render(<Contact />)
  const profile = screen.getByRole('link', { name })
  expect(profile).toHaveAttribute('href', href)
  expect(profile).toHaveAttribute('target', '_blank')
  expect(profile).toHaveAttribute('rel', 'noopener noreferrer')
})

test('offers both CV formats under the configured base URL only while expanded', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  const trigger = screen.getByRole('button', { name: 'Download CV (English)' })
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('link', { name: 'Word (.docx)' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'PDF (.pdf)' })).not.toBeInTheDocument()

  await user.click(trigger)
  expect(trigger).toHaveAttribute('aria-expanded', 'true')
  for (const [name, extension] of [['Word (.docx)', 'docx'], ['PDF (.pdf)', 'pdf']]) {
    const link = screen.getByRole('link', { name })
    expect(link).toHaveAttribute('href', `${import.meta.env.BASE_URL}Srdjan_Pajic_CV.${extension}`)
    expect(link).toHaveAttribute('download')
  }

  await user.click(trigger)
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})

test('Escape returns focus to the CV button and tabbing out leaves focus on the next control', async () => {
  const user = userEvent.setup()
  render(<><Contact /><button>Next</button></>)
  const trigger = screen.getByRole('button', { name: 'Download CV (English)' })
  trigger.focus()
  await user.keyboard('{Enter}')
  screen.getByRole('link', { name: 'Word (.docx)' }).focus()
  await user.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')

  await user.keyboard(' ')
  screen.getByRole('link', { name: 'PDF (.pdf)' }).focus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})

test('dismisses the CV choices when clicking outside', async () => {
  const user = userEvent.setup()
  render(<Contact />)
  const trigger = screen.getByRole('button', { name: 'Download CV (English)' })
  await user.click(trigger)
  await user.click(screen.getByRole('heading', { name: 'Contact' }))
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})
