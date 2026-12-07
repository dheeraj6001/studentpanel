// Superadmin panel endpoints: app/controllers/superadmin/*.py under /api/superadmin.
import { request } from '../api/client'

const SA = '/api/superadmin'
const get = (path, query) => request(SA + path, { query })
const send = (method, path, body) => request(SA + path, { method, body })

export const dashboard = () => get('/dashboard/overview')

export const institutes = {
  list: (q) => get('/institutes/', q),
  stats: () => get('/institutes/stats'),
  get: (id) => get(`/institutes/edit/${encodeURIComponent(id)}`),
  overview: (id) => get(`/institutes/${encodeURIComponent(id)}/overview`),
  create: (body) => send('POST', '/institutes/', body),
  update: (id, body) => send('PUT', `/institutes/${encodeURIComponent(id)}`, body),
  remove: (id) => send('DELETE', `/institutes/${encodeURIComponent(id)}`),
  setStatus: (id, active) => send('PUT', `/institutes/${encodeURIComponent(id)}/status`, { active }),
  openAdmin: (id) => send('POST', `/institutes/${encodeURIComponent(id)}/open-admin`),
}

export const students = {
  list: (q) => get('/students/', q),
  stats: (q) => get('/students/stats', q),
  institutes: () => get('/students/institutes'),
  get: (id) => get(`/students/${encodeURIComponent(id)}`),
}

export const tests = {
  list: (q) => get('/tests/', q),
  stats: (q) => get('/tests/stats', q),
  institutes: () => get('/tests/institutes'),
  get: (id) => get(`/tests/${encodeURIComponent(id)}`),
  update: (id, body) => send('PUT', `/tests/${encodeURIComponent(id)}`, body),
  remove: (id) => send('DELETE', `/tests/${encodeURIComponent(id)}`),
}

export const questions = {
  list: (q) => get('/qbank/', q),
  stats: (q) => get('/qbank/stats', q),
  institutes: () => get('/qbank/institutes'),
  update: (id, body) => send('PUT', `/qbank/${encodeURIComponent(id)}`, body),
  remove: (id) => send('DELETE', `/qbank/${encodeURIComponent(id)}`),
}

export const enquiries = {
  list: (q) => get('/enquiry/', q),
  stats: () => get('/enquiry/stats'),
  exportCsv: (q) => request(`${SA}/enquiry/export`, { query: q, raw: true }),
  setStatus: (id, status) => send('PUT', `/enquiry/${encodeURIComponent(id)}/status`, { status }),
  comment: (id, comment) => send('PUT', `/enquiry/${encodeURIComponent(id)}/comment`, { comment }),
  remove: (ids) => send('POST', '/enquiry/delete', { ids }),
}

export const support = {
  list: (q) => get('/support/tickets', q),
  get: (id) => get(`/support/tickets/${encodeURIComponent(id)}`),
  reply: (id, message) => send('POST', `/support/tickets/${encodeURIComponent(id)}/reply`, { message }),
  setStatus: (id, status) => send('PUT', `/support/tickets/${encodeURIComponent(id)}/status`, { status }),
}

export const usage = {
  summary: (q) => get('/usage/summary', q),
  module: (key, q) => get(`/usage/modules/${encodeURIComponent(key)}`, q),
  institutes: () => get('/usage/institutes'),
}

export const health = {
  summary: () => get('/health/summary'),
  errors: () => get('/health/errors'),
  institutes: () => get('/health/institutes'),
  routes: (institute_id) => request(`${SA}/health/routes`, { method: 'POST', query: { institute_id } }),
}

export const profile = {
  get: () => get('/profile'),
  update: (body) => send('PUT', '/profile', body),
  password: (current_password, new_password) => send('POST', '/profile/password', { current_password, new_password }),
}
