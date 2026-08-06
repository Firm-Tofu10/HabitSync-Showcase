import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  description?: string
  className?: string
  actions?: ReactNode
}

export function PageHeader({ title, description, className, actions }: PageHeaderProps) {
  return (
    <header className={className ?? 'app-page-header dashboard-page-header'}>
      <div className="app-page-header__row">
        <div className="app-page-header__text">
          <h1 className="app-page-header__title">{title}</h1>
          {description ? <p className="app-page-header__description">{description}</p> : null}
        </div>
        {actions ? <div className="app-page-header__actions">{actions}</div> : null}
      </div>
    </header>
  )
}
