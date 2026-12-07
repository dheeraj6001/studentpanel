import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { checkout, enrollFree, getPackages, verifyPayment } from '../api'
import { payWithRazorpay } from '../../utils/razorpay'
import Icon from '../../components/Icon'
import { Badge, Empty, ErrorBox, Loading, Notice, PageHeader } from '../../components/Status'

export default function Packages() {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [message, setMessage] = useState(null)
  const { data, error, loading, reload } = useApi(
    () => getPackages({ search: query }).then((r) => r.data || []),
    [query],
  )

  async function handleEnroll(pkg) {
    setBusyId(pkg._id)
    setMessage(null)
    try {
      await enrollFree(pkg._id)
      setMessage({ tone: 'ok', text: `Enrolled in ${pkg.name}` })
      reload()
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message })
    } finally {
      setBusyId(null)
    }
  }

  async function handleBuy(pkg) {
    setBusyId(pkg._id)
    setMessage(null)
    try {
      const { order } = await checkout(pkg._id)
      const payment = await payWithRazorpay(order)
      if (!payment) return
      try {
        await verifyPayment({
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_signature: payment.razorpay_signature,
        })
      } catch (err) {
        throw new Error(
          `We couldn't confirm your payment yet (${err.message}). If money was deducted, the package is added automatically, so there's no need to pay again.`,
          { cause: err },
        )
      }
      setMessage({ tone: 'ok', text: `Payment received. ${pkg.name} is now yours.` })
      reload()
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader title="Packages" subtitle="Test series and courses you can enroll in">
        <form
          className="flex w-full gap-2 sm:w-auto"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(search.trim())
          }}
        >
          <div className="relative flex-1 sm:w-72">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-10"
              placeholder="Search packages"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="btn">Search</button>
        </form>
      </PageHeader>

      {message && (
        <div className="mb-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <Empty icon="packages">No packages found{query ? ` for “${query}”` : ''}.</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => {
            const off = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0
            return (
              <div
                className="card group flex flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-md"
                key={p._id}
              >
                <div className="relative aspect-[16/9] bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-500/10 dark:to-violet-500/10">
                  {p.cover_image ? (
                    <img className="size-full object-cover" src={p.cover_image} alt="" />
                  ) : (
                    <div className="grid size-full place-items-center text-indigo-400">
                      <Icon name="packages" className="size-12" strokeWidth={1.3} />
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex gap-2">
                    {p.owned && (
                      <Badge tone="ok">
                        <Icon name="check" className="size-3" strokeWidth={2.5} /> Enrolled
                      </Badge>
                    )}
                    {!p.owned && off > 0 && <Badge tone="warn">{off}% off</Badge>}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{p.name}</h3>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Icon name="tests" className="size-4" /> {p.test_count} tests
                    </span>
                    {p.validity_days ? (
                      <span className="flex items-center gap-1.5">
                        <Icon name="calendar" className="size-4" /> {p.validity_days} days
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    <p className="text-xl font-semibold text-slate-900 dark:text-white">
                      {p.price > 0 ? `₹${p.price}` : 'Free'}
                      {p.mrp > p.price && <s className="ml-2 text-sm font-normal text-slate-400">₹{p.mrp}</s>}
                    </p>
                    {p.owned ? (
                      <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">You own this</span>
                    ) : p.price > 0 ? (
                      <button className="btn" disabled={busyId === p._id} onClick={() => handleBuy(p)}>
                        {busyId === p._id ? 'Processing…' : 'Buy now'}
                      </button>
                    ) : (
                      <button className="btn" disabled={busyId === p._id} onClick={() => handleEnroll(p)}>
                        {busyId === p._id ? 'Enrolling…' : 'Enroll free'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
