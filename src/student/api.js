// One function per backend endpoint the student panel uses.
// Backend: app/controllers/student/*.py (mounted under /api/student) and
// app/controllers/public (blog).
import { request } from '../api/client'

// ---- Overview (JSON twins of the server-rendered pages) ----
export const getMe = () => request('/api/student/overview/me')
export const getDashboard = () => request('/api/student/overview/dashboard')
export const getReports = () => request('/api/student/overview/reports')
export const getCatalog = () => request('/api/student/overview/catalog')

// ---- Profile ----
export const getProfile = () => request('/api/student/profile/')
export const updateProfile = (fields) => request('/api/student/profile/', { method: 'PUT', body: fields })
export const changePassword = (current_password, new_password) =>
  request('/api/student/profile/change-password', { method: 'POST', body: { current_password, new_password } })

// ---- Tests, attempts & results ----
export const getTests = () => request('/api/student/tests/')
export const getTestPreview = (testId) => request(`/api/student/tests/preview/${testId}`)
export const getMyAttempts = () => request('/api/student/tests/my-attempts')
// The full result report the Result page shows (score, subjects, comparison,
// every question): overviewController. /tests/result/:id is only a score summary.
export const getResult = (attemptId) => request(`/api/student/overview/result/${attemptId}`)
export const getSolution = (attemptId) => request(`/api/student/tests/solution/${attemptId}`)

// ---- Exam console ----
export const generateTestToken = (testId) =>
  request('/api/student/tests/generate-testtoken', { method: 'POST', body: { testId } })
export const startTest = (testId) => request(`/api/student/tests/starttest/${testId}`)
export const startAttempt = (body) => request('/api/student/tests/start-attempt', { method: 'POST', body })
export const saveResponse = (body) => request('/api/student/tests/save-response', { method: 'POST', body })
export const submitTest = (body) => request('/api/student/tests/submit-test', { method: 'POST', body })

// ---- Packages ----
export const getPackages = ({ page = 1, size = 20, search } = {}) =>
  request('/api/student/packages/', { query: { page, size, search } })
export const enrollFree = (packageId) => request(`/api/student/packages/${packageId}/enroll-free`, { method: 'POST' })
export const checkout = (packageId) => request(`/api/student/packages/${packageId}/checkout`, { method: 'POST' })
export const verifyPayment = (body) => request('/api/student/packages/verify-payment', { method: 'POST', body })

// ---- Library ----
export const getDocuments = () => request('/api/student/documents/')
export const getBooks = () => request('/api/student/books/')
export const streamBook = (bookId) => request(`/api/student/books/${encodeURIComponent(bookId)}/stream`, { raw: true })

// ---- Bookmarks ----
export const getBookmarks = () => request('/api/student/bookmarks/')
export const addBookmark = (questionId) => request(`/api/student/bookmarks/${questionId}`, { method: 'POST' })
export const removeBookmark = (questionId) => request(`/api/student/bookmarks/${questionId}`, { method: 'DELETE' })

// ---- Attendance ----
export const getAttendance = ({ date_from, date_to } = {}) =>
  request('/api/student/attendance/', { query: { date_from, date_to } })
export const checkin = (token) => request('/api/student/attendance/checkin', { method: 'POST', body: { token } })

// ---- News (institute blog) ----
export const getNewsCategories = () => request('/api/blog/categories')
export const getNews = ({ page = 1, limit = 9, category } = {}) => request('/api/blog/', { query: { page, limit, category } })
export const getNewsPost = (slug) => request(`/api/blog/${encodeURIComponent(slug)}`)
