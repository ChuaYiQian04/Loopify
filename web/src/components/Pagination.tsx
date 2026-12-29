import { useT } from '../i18n'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

export function Pagination({
  page,
  pages,
  onPage,
}: {
  page: number
  pages: number
  onPage: (page: number) => void
}) {
  const t = useT()
  if (pages <= 1) return null
  return (
    <div className="pages">
      <Button
        variant="icon"
        aria-label={t("Previous page")}
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft />
      </Button>
      {page} {t("of")} {pages}
      <Button
        variant="icon"
        aria-label={t("Next page")}
        disabled={page === pages}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}
