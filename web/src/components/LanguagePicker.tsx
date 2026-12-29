import { Languages } from 'lucide-react'
import { changeLanguage, languages, useLanguage, useT } from '../i18n'
import './LanguagePicker.css'

export function LanguagePicker() {
  const language = useLanguage()
  const t = useT()
  return (
    <label className="language-picker">
      <Languages size={16} aria-hidden="true" />
      <select aria-label={t('Language')} value={language} onChange={e => changeLanguage(e.target.value)}>
        {Object.entries(languages).map(([code, name]) => (
          <option key={code} value={code} lang={code}>{name}</option>
        ))}
      </select>
    </label>
  )
}
