// Feature gating. A page's feature id is the first segment of its path ("/admin/idcards/designer" -> "idcards").
// Core pages are always available; everything else needs the backend to list it for the signed-in user.
const CORE = new Set(['settings', 'support'])

// The panel lives under /admin, so that segment is skipped.
export const featureOf = (path) => path.replace(/^\/admin(?=\/|$)/, '').split('/').filter(Boolean)[0] || ''

/** features === null means "not restricted" (backend sent no list), so everything is allowed. */
export const hasFeature = (features, path) => !features || CORE.has(featureOf(path)) || features.includes(featureOf(path))

/** Menu with only allowed items; sections left empty are dropped. */
export function visibleMenu(menu, features) {
  return menu
    .map((g) => ({ ...g, items: g.items.filter((i) => hasFeature(features, i.to)) }))
    .filter((g) => g.items.length)
}

/** Where to land after login: the dashboard if allowed, else the first allowed menu item. */
export function homePath(menu, features) {
  return visibleMenu(menu, features)[0]?.items[0]?.to || '/admin/settings'
}
