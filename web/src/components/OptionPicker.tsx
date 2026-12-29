import { useT } from '../i18n'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import './OptionPicker.css'

type Props = {
  label: string
  choices: string[]
  values?: string[]
  value: string
  onChange?: (value: string) => void
  name?: string
  icon?: LucideIcon
  variant?: 'location' | 'sort' | 'field'
}

export function OptionPicker({
  label,
  choices,
  values,
  value,
  onChange,
  name,
  icon: Icon,
  variant = 'field',
}: Props) {
  const t = useT()
  const id = useId()
  const binding = onChange
    ? { value, onChange: (event: React.ChangeEvent<HTMLSelectElement>) => onChange(event.target.value) }
    : { defaultValue: value }
  return (
    <div className={'picker ' + variant}>
      {variant !== 'sort' && <label htmlFor={id}>{t(label)}</label>}
      <div className="picker-trigger">
        {Icon && <Icon />}
        <select {...binding} name={name} id={id} aria-label={t(label)}>
          {choices.map((text, index) => (
            <option value={values?.[index] ?? (index === 0 ? '' : text)} key={values?.[index] ?? text}>
              {t(text)}
            </option>
          ))}
        </select>
        <ChevronDown className="picker-chevron" />
      </div>
    </div>
  )
}
