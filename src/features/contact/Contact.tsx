import { useEffect, useId, useRef, useState } from 'react'
import './Contact.css'
import { useLanguage } from '../../i18n/language'

const githubUrl = 'https://github.com/srdjan7991-sudo'
const cvFormats = [
  { name: 'Word', extension: 'docx' },
  { name: 'PDF', extension: 'pdf' },
]

function CvDownload() {
  const { text: { contact } } = useLanguage()
  const [open, setOpen] = useState(false)
  const optionsId = useId()
  const picker = useRef<HTMLLIElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDivElement>(null)

  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const element = picker.current
    if (!open || !element) return
    options.current?.scrollIntoView?.({ block: 'nearest' })
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !element?.contains(event.target)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    element.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('focusin', dismissOutside)
      element.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <li className="contact-cv" ref={picker}>
      <button type="button" className="ui-pill" ref={trigger} aria-expanded={open} aria-controls={optionsId}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setOpen(!open)
        }}>
        {contact.cv} <span className="contact-file-type">({contact.cvLanguage})</span>
        <span className="contact-chevron" aria-hidden="true" />
      </button>
      <div className="contact-cv-options" id={optionsId} ref={options} hidden={!open}>
        {cvFormats.map(({ name, extension }) => (
          <a key={extension} href={`${import.meta.env.BASE_URL}Srdjan_Pajic_CV.${extension}`} download onClick={close}>
            {name} <span className="contact-file-type">(.{extension})</span>
            <span className="contact-arrow" aria-hidden="true">↓</span>
          </a>
        ))}
      </div>
    </li>
  )
}

export function Contact() {
  const { text } = useLanguage()
  return (
    <section id="contact" className="contact-section" aria-labelledby="contact-title" tabIndex={-1}>
      <div className="container contact-inner">
        <div className="contact-copy">
          <p className="contact-signature">Srdjan Pajic</p>
          <h2 id="contact-title" className="section-title">{text.sections.contact.title}</h2>
          <p className="contact-description">{text.contact.description}</p>
        </div>
        <ul className="contact-links">
          <li><a className="ui-pill ui-pill--accent" href="mailto:srdjan.7991@gmail.com">{text.contact.email} <span className="contact-arrow" aria-hidden="true">↗</span></a></li>
          <li><a className="ui-pill" href="https://www.linkedin.com/in/srdjan-pajic-6a8911281/" target="_blank" rel="noopener noreferrer">LinkedIn <span className="contact-arrow" aria-hidden="true">↗</span></a></li>
          <li><a className="ui-pill" href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub <span className="contact-arrow" aria-hidden="true">↗</span></a></li>
          <CvDownload />
        </ul>
      </div>
    </section>
  )
}
