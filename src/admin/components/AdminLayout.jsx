import { ArrowLeft, ChevronRight, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../auth/AuthContext'
import { logout, useSession } from '../auth/auth'
import { MENU } from '../data/menu'
import { visibleMenu } from '../lib/features'
import BrandMark from './BrandMark'
import NotificationBell from './NotificationBell'

const navClass = ({ isActive }) =>
  'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ' +
  (isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-page hover:text-ink')

const subClass = ({ isActive }) =>
  'flex h-9 items-center rounded-lg px-3 text-[13px] font-semibold transition ' +
  (isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-page hover:text-ink')

const SIDE_KEY = 'admin.sideHidden'

const initials = (name, email) =>
  (name || email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')

// Is this path on (or under) the menu item's route?
const onRoute = (pathname, to) => pathname === to || pathname.startsWith(to + '/')

// `end` when a sibling sits under this item's path (Question bank /questions vs Topics /questions/topics).
function MenuLink({ item, items, onNavigate, sub }) {
  const end = items.some((o) => o.to !== item.to && o.to.startsWith(item.to + '/'))
  return (
    <NavLink to={item.to} end={end} onClick={onNavigate} className={sub ? subClass : navClass}>
      {!sub && <item.icon className="size-[18px] shrink-0" />}
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

// A section as a tree node: click to open/close; opens by itself while one of its pages is showing.
function MenuGroup({ group, pathname, onNavigate }) {
  const active = group.items.some((n) => onRoute(pathname, n.to))
  const [open, setOpen] = useState(active)
  const [seen, setSeen] = useState(pathname)
  if (seen !== pathname) {
    setSeen(pathname)
    if (active && !open) setOpen(true)
  }
  const Icon = group.icon || group.items[0].icon
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={
          'flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ' +
          (active ? 'text-ink' : 'text-ink-2 hover:bg-page hover:text-ink')
        }
      >
        <Icon className={'size-[18px] shrink-0 ' + (active ? 'text-brand' : '')} />
        <span className="truncate">{group.section}</span>
        <ChevronRight className={'ml-auto size-4 shrink-0 transition-transform ' + (open ? 'rotate-90' : '')} />
      </button>
      {open && (
        <div className="relative mt-0.5 mb-1 ml-[21px] grid gap-0.5 border-l border-line pl-3">
          {group.items.map((n) => (
            <MenuLink key={n.to} item={n} items={group.items} onNavigate={onNavigate} sub />
          ))}
        </div>
      )}
    </div>
  )
}

export default function AdminLayout() {
  const user = useSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Opened from the superadmin panel ("Open admin panel"): offer the way back.
  const { returnSession, switchBack } = useAuth()
  const backToSuperadmin = () => {
    navigate('/superadmin/institutes')
    switchBack()
  }
  const [menuOpen, setMenuOpen] = useState(false) // small screens: drawer
  // Desktop: hide/show the side menu; remembered between visits.
  const [sideHidden, setSideHidden] = useState(() => localStorage.getItem(SIDE_KEY) === '1')
  const toggleSide = () =>
    setSideHidden((h) => {
      localStorage.setItem(SIDE_KEY, h ? '0' : '1')
      return !h
    })

  return (
    <div className="min-h-screen">
      {/* sidebar: slide-out drawer on small screens; on desktop a fixed column that slides away when hidden */}
      <aside
        className={
          'fixed inset-y-0 left-0 z-30 flex w-68 flex-col border-r border-line bg-white shadow-2xl transition-transform duration-300 ease-in-out ' +
          'lg:w-[260px] lg:shadow-none ' +
          (menuOpen ? 'translate-x-0 ' : '-translate-x-full ') +
          (sideHidden ? 'lg:-translate-x-full' : 'lg:translate-x-0')
        }
      >
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 text-lg font-bold">
          <BrandMark />
          <span>
            psofts <b className="text-brand">Admin</b>
          </span>
          <button
            type="button"
            onClick={toggleSide}
            aria-label="Hide menu"
            title="Hide menu"
            className="ml-auto hidden size-8 place-items-center rounded-lg text-ink-2 hover:bg-page hover:text-ink lg:grid"
          >
            <PanelLeftClose className="size-[18px]" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <div className="grid gap-0.5">
            {visibleMenu(MENU, user?.features).map((group) =>
              group.items.length > 1 && group.section ? (
                <MenuGroup key={group.section} group={group} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
              ) : (
                group.items.map((n) => <MenuLink key={n.to} item={n} items={group.items} onNavigate={() => setMenuOpen(false)} />)
              ),
            )}
          </div>
        </nav>
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={logout}
            className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-2 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="size-[18px]" />
            Log out
          </button>
        </div>
      </aside>
      {menuOpen && <div className="fixed inset-0 z-20 bg-ink/35 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <div className={'flex min-w-0 flex-col transition-[padding] duration-300 ease-in-out ' + (sideHidden ? 'lg:pl-0' : 'lg:pl-[260px]')}>
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3.5 border-b border-line bg-white/90 px-4 backdrop-blur lg:px-7">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-page lg:hidden"
          >
            <MenuIcon className="size-5" />
          </button>
          {sideHidden && (
            <button
              type="button"
              onClick={toggleSide}
              aria-label="Show menu"
              title="Show menu"
              className="hidden size-9 place-items-center rounded-lg text-ink-2 hover:bg-page hover:text-ink lg:grid"
            >
              <PanelLeftOpen className="size-5" />
            </button>
          )}
          <div className="flex-1" />
          {returnSession?.role === 'superadmin' && (
            <button
              type="button"
              onClick={backToSuperadmin}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-2.5 text-sm font-semibold text-ink-2 transition hover:border-brand/40 hover:text-brand sm:px-3.5"
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Back to Superadmin</span>
            </button>
          )}
          <NotificationBell />
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-linear-135 from-brand-light via-brand to-brand-dark text-sm font-bold text-white">
              {initials(user?.name, user?.email)}
            </div>
            <div className="hidden min-w-0 leading-tight sm:grid">
              <strong className="text-sm">{user?.name || 'Admin'}</strong>
              <small className="truncate text-xs text-ink-2">
                {user?.email}
                {user?.isStaff ? ' · Staff' : ''}
              </small>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-2.5 text-sm font-semibold text-ink-2 transition hover:border-red-200 hover:text-red-600 sm:px-3.5"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </header>
        <main className="w-full max-w-7xl p-4 lg:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
