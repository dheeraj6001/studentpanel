# CloudSolution panels (React)

React + Vite + Tailwind versions of the backend's panel pages
(`backend/app/templates/{students,superadmin,admin}`). The public website
themes (`psofts`, `examrankers`, …) stay server-rendered by the backend.

| URL | Panel | Status |
|---|---|---|
| `/student/*` | Student | Done |
| `/superadmin/*` | Superadmin | Done (includes Live chat, API docs and Database from the old standalone `superadmin` repo) |
| `/admin/*` | Institute admin | Done (merged from the old `adminpanel` repo) |

URLs match the backend's own panel URLs, so links and bookmarks carry over.

## Run

```bash
npm install
npm run dev        # http://localhost:5173, proxies /auth /api /assets to the backend
```

Or `./run.sh` in the repo root starts the backend and this app together.

| Variable | Purpose |
|---|---|
| `VITE_BACKEND_URL` | Backend the dev server proxies to (`.env` sets `https://psofts.com`; use `http://localhost:8000` for a local backend) |
| `VITE_API_URL` | For a build hosted on another domain than the API; add this site to the backend's `CORS_ORIGINS` |

Against the live site (`https://psofts.com`), the student dashboard, reports,
test list and result pages need `/api/student/overview/*`, which exists only
once the backend with `overviewController.py` is deployed. Until then those four
pages show an error there; everything else uses endpoints already live.

## Layout

```
src/
  App.jsx            routes each panel; panels are lazy-loaded bundles
  api/               fetch wrapper (token, errors, 401 sign-out), useApi hook
  auth/              session for all roles, RequireRole guard, "open admin as" / switch back
  components/        PanelLayout, Modal, Drawer, RichHtml (DOMPurify + MathJax), tables, filters…
  utils/             formatting, Razorpay checkout
  student/           api.js, StudentApp.jsx (routes + menu), pages/
  superadmin/        api.js, SuperadminApp.jsx, useListState.js, pages/
  admin/             AdminApp.jsx (routes), its own api/, auth/, components/, pages/
```

The admin panel keeps its own look (brand colours in `index.css`, applied while
`<html>` has the `admin-panel` class) and its own API client, but signs in through
the shared session (`src/api/client.js`), so "Open admin panel" in superadmin lands
signed in and offers "Back to Superadmin". An `#admin_token=…` link from the old
standalone superadmin app still works on any URL of this app.

Each panel's `api.js` has one function per backend endpoint it uses. Pages
that were rendered on the server got small JSON twins in
`backend/app/controllers/student/overviewController.py`
(`/api/student/overview/*`).
# studentpanel
