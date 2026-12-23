// Create a test (and its questions) by dropping in an exported test folder: qs.json + optional answers.json.
import { CircleCheck, FolderUp, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { Button, Card, Field, Notice, PageHeader, Select } from '../components/ui'
import { subjectRows } from '../lib/questions'

const API = '/api/admin/tests/'
const KINDS = [{ value: '', label: 'Not set' }, { value: 'full_mock', label: 'Full mock test' }, { value: 'subject', label: 'Subject test' }, { value: 'previous_year', label: 'Previous year paper' }]

/** Every file inside a dropped item list, folders included. */
async function filesFromDrop(items) {
  const out = []
  const walk = async (entry) => {
    if (entry.isFile) out.push(await new Promise((res, rej) => entry.file(res, rej)))
    else if (entry.isDirectory) {
      const reader = entry.createReader()
      for (;;) {
        const batch = await new Promise((res, rej) => reader.readEntries(res, rej))
        if (!batch.length) break
        for (const e of batch) await walk(e)
      }
    }
  }
  const entries = [...items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean)
  for (const e of entries) await walk(e)
  return out
}

/** Works out which file is the questions and which the answers from what is inside, not just the name. */
async function classify(files) {
  const res = { qs: null, answers: null, ignored: [] }
  for (const file of files.filter((f) => f.name.toLowerCase().endsWith('.json'))) {
    try {
      const json = JSON.parse(await file.text())
      const data = json?.data
      if (Array.isArray(data?.sections)) res.qs = { file, title: data.title, count: data.sections.reduce((n, s) => n + (s.questions?.length || 0), 0) }
      else if (data && typeof data === 'object' && Object.values(data).some((v) => v && typeof v === 'object' && 'correctOption' in v)) res.answers = { file, count: Object.keys(data).length }
      else res.ignored.push(file.name)
    } catch {
      res.ignored.push(file.name)
    }
  }
  return res
}

export function ImportTestPage() {
  const subjects = subjectRows(useApi('/api/admin/tests/getsubjects').stale)
  const [pkg, setPkg] = useState(null)
  const [subjectId, setSubjectId] = useState('')
  const [kind, setKind] = useState('')
  const [publish, setPublish] = useState(false)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  async function load(files) {
    setError('')
    setDone(null)
    const found = await classify(files)
    if (!found.qs) {
      setPkg(null)
      return setError('No questions file found. The folder needs a qs.json file (the one with "sections").')
    }
    setPkg(found)
  }

  async function onDrop(e) {
    e.preventDefault()
    setOver(false)
    load(await filesFromDrop(e.dataTransfer.items))
  }

  async function run() {
    if (!pkg?.qs) return setError('Drop the test folder first.')
    if (!subjectId) return setError('Choose the subject for these questions.')
    const body = new FormData()
    body.append('qs', pkg.qs.file)
    if (pkg.answers) body.append('answers', pkg.answers.file)
    body.append('subject_id', subjectId)
    if (kind) body.append('test_kind', kind)
    body.append('publish', publish ? 'true' : 'false')
    setBusy(true)
    setError('')
    try {
      const res = await request(`${API}import-package`, { method: 'POST', body })
      setDone(res.results)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader preview={false} title="Import test" back={{ to: '/admin/tests', label: 'Tests' }} />
      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <Card title="Test folder">
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            className={`grid place-items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-12 text-center transition ${over ? 'border-brand bg-brand-soft/40' : 'border-line bg-page/60'}`}
          >
            <FolderUp className="size-9 text-brand" />
            <div className="text-sm font-semibold">Drag and drop the test folder here</div>
            <div className="text-xs text-ink-2">It should contain qs.json, and answers.json if you have it.</div>
            <div className="mt-2 flex gap-2">
              <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:bg-page">
                Choose folder
                <input type="file" className="sr-only" webkitdirectory="" directory="" multiple onChange={(e) => { load([...e.target.files]); e.target.value = '' }} />
              </label>
              <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:bg-page">
                Choose files
                <input type="file" accept=".json" className="sr-only" multiple onChange={(e) => { load([...e.target.files]); e.target.value = '' }} />
              </label>
            </div>
          </div>

          {pkg && (
            <ul className="mt-4 grid gap-1.5 text-sm">
              <li className="flex items-center gap-2"><CircleCheck className="size-4 text-green-600" /><b>{pkg.qs.file.name}</b> — {pkg.qs.title || 'Untitled'}, {pkg.qs.count} questions</li>
              {pkg.answers
                ? <li className="flex items-center gap-2"><CircleCheck className="size-4 text-green-600" /><b>{pkg.answers.file.name}</b> — answers and solutions for {pkg.answers.count} questions</li>
                : <li><Notice tone="warning">No answers file. The questions will be saved without an answer key and the test kept as a draft. You can add the answers later in the question bank.</Notice></li>}
            </ul>
          )}
        </Card>

        <Card title="Where it goes">
          <div className="grid gap-4">
            <Field label="Subject" required hint="The imported questions are filed under this subject.">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} options={[{ value: '', label: 'Choose a subject' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} />
            </Field>
            <Field label="Test type"><Select value={kind} onChange={(e) => setKind(e.target.value)} options={KINDS} /></Field>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-brand" checked={publish} disabled={pkg && !pkg.answers} onChange={(e) => setPublish(e.target.checked)} />
              Publish straight away
            </label>
            {error && <Notice tone="error">{error}</Notice>}
            {done && (
              <Notice tone="success">
                Created <b>{done.test_name}</b> with {done.questions} questions ({done.status}).
                {done.without_answer > 0 && ` ${done.without_answer} have no answer key yet.`}
                {done.skipped?.length > 0 && ` Skipped ${done.skipped.length}: ${done.skipped.map((s) => `Q${s.number}`).join(', ')}.`}{' '}
                <Link to={`/admin/tests/${done.test_id}`} className="font-semibold underline">Open the test</Link>
              </Notice>
            )}
            <Button icon={Upload} onClick={run} disabled={busy || !pkg}>{busy ? 'Importing…' : 'Import test'}</Button>
            <p className="text-xs text-ink-2">Importing the same folder twice creates a second copy of the test and its questions.</p>
          </div>
        </Card>
      </div>
    </>
  )
}
