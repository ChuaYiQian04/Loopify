import { OptionPicker } from './OptionPicker'
import { Button } from './Button'
import { Check } from 'lucide-react'
export function Filters({
  cities,
  conditions,
  city,
  condition,
  min,
  max,
  apply,
}: {
  cities: string[]
  conditions: string[]
  city: string
  condition: string
  min: string
  max: string
  apply: (params: Record<string, string>) => void
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
        if (data.min && data.max && Number(data.min) > Number(data.max)) {
          const field = e.currentTarget.querySelector<HTMLInputElement>('[name=max]')!
          field.setCustomValidity('Maximum must be at least the minimum price.')
          field.reportValidity()
          return
        }
        apply(data)
      }}
      onInput={(e) =>
        e.currentTarget.querySelector<HTMLInputElement>('[name=max]')?.setCustomValidity('')
      }
    >
      <OptionPicker
        label="Condition"
        name="condition"
        value={condition}
        choices={['Any condition', ...conditions]}
      />
      <div className="prices">
        <label>
          Min price (RM)
          <input name="min" defaultValue={min} type="number" min="0" step="0.01" />
        </label>
        <label>
          Max price (RM)
          <input name="max" defaultValue={max} type="number" min="0" step="0.01" />
        </label>
      </div>
      <OptionPicker label="Location" name="city" value={city} choices={['All locations', ...cities]} />
      <div className="form-actions">
        <Button
          variant="plain"
          type="button"
          onClick={() => {
            apply({ condition: '', min: '', max: '', city: '' })
          }}
        >
          Reset
        </Button>
        <Button type="submit" variant="primary">
          <Check />
          Apply filters
        </Button>
      </div>
    </form>
  )
}
