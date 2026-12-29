import { useT } from '../i18n'
import { AdminOverview } from '../components/AdminOverview'
import { AdminRecords } from '../components/AdminRecords'
import { ReportQueue } from '../components/ReportQueue'
import { Categories } from './Categories'
import { sections, type Section } from '../services/admin'
import './Administration.css'

export function Administration({ section }: { section: Section }) {
  const t = useT()
  return (
    <div className="administration">
      {section === 'overview' ? (
        <AdminOverview />
      ) : (
        <>
          <h1>{t(sections[section])}</h1>
          {section === 'reports' ? (
            <ReportQueue />
          ) : section === 'categories' ? (
            <Categories />
          ) : (
            <AdminRecords section={section} />
          )}
        </>
      )}
    </div>
  )
}
