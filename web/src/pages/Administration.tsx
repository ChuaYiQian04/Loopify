import { useState } from 'react'
import { AdminOverview } from '../components/AdminOverview'
import { AdminRecords } from '../components/AdminRecords'
import { ReportQueue } from '../components/ReportQueue'
import { Button } from '../components/Button'
import { Categories } from './Categories'
import { sections, type Section } from '../services/admin'
import './Administration.css'

export function Administration() {
  const [section, select] = useState<Section>('overview')
  return (
    <div className="administration">
      <h1>Administration</h1>
      <div className="admin-sections" role="group" aria-label="Administration sections">
        {(Object.keys(sections) as Section[]).map((key) => (
          <Button key={key} variant="plain" aria-pressed={section === key} onClick={() => select(key)}>
            {sections[key]}
          </Button>
        ))}
      </div>
      {section === 'overview' ? (
        <AdminOverview select={select} />
      ) : section === 'reports' ? (
        <ReportQueue />
      ) : section === 'categories' ? (
        <Categories />
      ) : (
        <AdminRecords section={section} key={section} />
      )}
    </div>
  )
}
