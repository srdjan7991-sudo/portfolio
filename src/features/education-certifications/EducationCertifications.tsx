import { PortfolioSection } from '../../components/shared/PortfolioSection'
import './EducationCertifications.css'
import { useLanguage } from '../../i18n/language'

const courseNames = [
  'Claude Code in Action',
  'Claude Code 101',
  'Claude 101',
  'Claude Platform 101',
  'Building with the Claude API',
  'Introduction to subagents',
  'Introduction to agent skills',
  'Introduction to Model Context Protocol',
  'Model Context Protocol: Advanced Topics',
  'Claude on Google Cloud',
  'Claude in Amazon Bedrock',
  'AI Capabilities and Limitations',
  'AI Fluency Framework & Foundations',
  'AI Fluency for Builders',
  'AI Fluency for students',
  'AI Fluency for educators',
  'AI Fluency for nonprofits',
  'AI Fluency for Small Businesses',
  'Teaching the AI Fluency Framework',
]

export function EducationCertifications() {
  const { text: { education } } = useLanguage()
  return (
    <PortfolioSection id="education">
      <ul className="education-credentials">
        <li>
          <time dateTime="2018">2018</time>
          <div>
            <h3 lang="en">Certified Software Engineering Professional</h3>
            <p>ITAcademy · {education.location}</p>
          </div>
        </li>
        <li>
          <time dateTime="2026-08">{education.date}</time>
          <div>
            <h3 id="anthropic-title">{education.courses} <span>({courseNames.length})</span></h3>
            <ul className="education-courses" aria-labelledby="anthropic-title" lang="en">
              {courseNames.map(name => <li key={name}>{name}</li>)}
            </ul>
          </div>
        </li>
      </ul>
    </PortfolioSection>
  )
}
