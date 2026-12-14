import type { ComponentProps } from 'react'

type ButtonProps = ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'icon' | 'plain' }

export function Button({
  variant = 'secondary',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  const style = { primary: 'button primary', secondary: 'button', icon: 'icon', plain: '' }[variant]
  return <button type={type} className={[style, className].filter(Boolean).join(' ')} {...props} />
}
