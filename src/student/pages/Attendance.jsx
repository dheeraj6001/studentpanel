import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { getAttendance } from '../api'
import { Badge, Empty, ErrorBox, Loading, PageHeader, Stat } from '../../components/Status'

const TONE = { present: 'ok', late: 'warn', absent: 'bad' }

export default function Attendance() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [range, setRange] = useState({})
  const { data, error, loading, reload } = useApi(() => getAttendance(range), [range])

  return (
    <>
      <PageHeader title="Attendance" subtitle="Your attendance across all sessions">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setRange({ date_from: from, date_to: to })
          }}
        >
          <input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <button className="btn">Apply</button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setFrom('')
              setTo('')
              setRange({})
            }}
          >
            Reset
          </button>
        </form>
      </PageHeader>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon="results" label="Attendance" value={data.percentage != null ? `${data.percentage}%` : '—'} />
            <Stat icon="checkCircle" tone="ok" label="Present" value={data.counts?.present ?? 0} />
            <Stat icon="clock" tone="amber" label="Late" value={data.counts?.late ?? 0} />
            <Stat icon="xCircle" tone="bad" label="Absent" value={data.counts?.absent ?? 0} />
          </div>
          {(data.history || []).length === 0 ? (
            <Empty icon="calendar">No attendance recorded yet.</Empty>
          ) : (
            <div className="card overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="th">Date</th>
                      <th className="th">Session</th>
                      <th className="th">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.map((h, i) => (
                      <tr key={i}>
                        <td className="td">{h.date}</td>
                        <td className="td">{h.title}</td>
                        <td className="td">
                          <Badge tone={TONE[h.status]}><span className="capitalize">{h.status}</span></Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}
