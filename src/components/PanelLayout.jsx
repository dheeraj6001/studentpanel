import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Icon from './Icon'
import { Avatar } from './Status'

// Shared shell for the student, admin and superadmin panels.
//
// nav: [{ section: 'Learn', items: [{ to, label, icon, match?: [prefixes], module? }] }]
//   An item with `module` shows only when that module is in `modules`
//   (the institute's enabled feature modules); `modules` null shows all.
export default function PanelLayout({ brand, subtitle, roleLabel, nav, modules = null, profilePath, accent = 'indigo' }) {
  const { user, logout, role } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const displayName = user?.name || user?.email || roleLabel

  const isHere = (item) =>
    (item.match || [item.to]).some((p) => pathname === p || pathname.startsWith(p + '/'))
  const sections = nav
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.module || !modules || modules.includes(i.module)) }))
    .filter((s) => s.items.length)
  const current = sections.flatMap((s) => s.items).find(isHere)

  async function handleLogout() {
    await logout()
    navigate(`/${role || 'student'}/login`, { replace: true })
  }

  const accentBg = {
    indigo: 'from-indigo-500 to-violet-600 shadow-indigo-500/30',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/30',
    rose: 'from-rose-500 to-orange-500 shadow-rose-500/30',
  }[accent]

  return (
    <div className="flex min-h-screen">
      {open && (
        <div className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 shrink-0 flex-col print:hidden border-r border-slate-200 bg-white px-4 py-5 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 px-2">
            <span className={`grid size-9 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm ${accentBg}`}>
              <Icon name="cap" className="size-5" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{brand}</p>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" />
          </button>
        </div>

        <nav className="-mx-1 mt-6 flex flex-1 flex-col gap-1 overflow-y-auto px-1" aria-label="Main navigation">
          {sections.map((s) => (
            <div key={s.section} className="mb-3">
              <p className="mb-1.5 px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">{s.section}</p>
              {s.items.map((item) => {
                const active = isHere(item)
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      name={item.icon}
                      className={`size-5 ${active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`}
                    />
                    {item.label}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <Avatar name={displayName} />
            <NavLink to={profilePath || '#'} className="min-w-0 flex-1" onClick={() => setOpen(false)}>
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{displayName}</p>
              <p className="truncate text-xs text-slate-500">{roleLabel}</p>
            </NavLink>
            <button
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white hover:text-red-600 dark:hover:bg-slate-700"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
            >
              <Icon name="logout" className="size-4.5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 print:hidden items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur md:px-8 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            className="-ml-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="menu" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-slate-400">{roleLabel}</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-900 dark:text-white">{current?.label || 'Overview'}</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm font-medium text-slate-900 sm:block dark:text-white">{displayName}</span>
            <Avatar name={displayName} className="size-8 text-xs" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
