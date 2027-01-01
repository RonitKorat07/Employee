import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { deleteData, getData, postData, putData } from '../../common/apiService.js'
import { decodeToken } from '../../common/authStorage.js'
import { ROLES } from '../../common/roles.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import Modal from '../../components/ui/Modal.jsx'
import Select from '../../components/ui/Select.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

const EMPTY_FORM = {
  title: '',
  fromdate: '',
  todate: '',
  type: 'Public',
  description: '',
}

const HOLIDAY_TYPE_OPTIONS = [
  { value: 'Public', label: 'Public' },
  { value: 'Optional', label: 'Optional' },
  { value: 'Company', label: 'Company' },
]

const toDateKey = (dateStr) => (dateStr ? String(dateStr).slice(0, 10) : '')

const parseLocalDate = (dateStr) => new Date(`${toDateKey(dateStr)}T00:00:00`)

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  return parseLocalDate(dateStr).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatRange = (fromdate, todate) => {
  const fromKey = toDateKey(fromdate)
  const toKey = toDateKey(todate || fromdate)
  if (!fromKey) return '-'
  if (fromKey === toKey) return formatDate(fromKey)
  return `${formatDate(fromKey)} - ${formatDate(toKey)}`
}

const getTotalDays = (fromdate, todate) => {
  const from = parseLocalDate(fromdate)
  const to = parseLocalDate(todate || fromdate)
  const diffMs = to.getTime() - from.getTime()
  return Math.max(1, Math.round(diffMs / 86400000) + 1)
}

const getDayLabel = (fromdate, todate) => {
  const fromKey = toDateKey(fromdate)
  const toKey = toDateKey(todate || fromdate)
  if (!fromKey) return '-'
  if (fromKey === toKey) {
    return parseLocalDate(fromKey).toLocaleDateString('en-US', {
      weekday: 'long',
    })
  }
  const startDay = parseLocalDate(fromKey).toLocaleDateString('en-US', {
    weekday: 'short',
  })
  const endDay = parseLocalDate(toKey).toLocaleDateString('en-US', {
    weekday: 'short',
  })
  return `${startDay} - ${endDay}`
}

const isUpcoming = (todate, fromdate) => {
  const key = toDateKey(todate || fromdate)
  if (!key) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return parseLocalDate(key) >= today
}

const getTypeVariant = (type) => {
  if (type === 'Public') return 'primary'
  if (type === 'Optional') return 'warning'
  return 'success'
}

function Holidays() {
  const user = decodeToken()
  const toast = useToast()
  const isHr = user?.rolename?.toLowerCase() === ROLES.HR
  const currentYear = new Date().getFullYear()

  const [holidays, setHolidays] = useState([])
  const [selectedYear, setSelectedYear] = useState(String(currentYear))
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const yearOptions = [
    { value: 'all', label: 'All years' },
    { value: String(currentYear - 1), label: String(currentYear - 1) },
    { value: String(currentYear), label: String(currentYear) },
    { value: String(currentYear + 1), label: String(currentYear + 1) },
  ]

  const fetchHolidays = async (year) => {
    try {
      setLoading(true)
      const query = year && year !== 'all' ? `?year=${year}` : ''
      const data = await getData(`${API_ENDPOINTS.HOLIDAYS.LIST}${query}`)
      setHolidays(data.holidays || [])
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHolidays(selectedYear)
  }, [selectedYear])

  const filteredHolidays = holidays.filter((item) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      item.title?.toLowerCase().includes(q) ||
      item.type?.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q)
    )
  })

  const upcomingCount = holidays.filter((h) =>
    isUpcoming(h.todate, h.fromdate),
  ).length
  const totalDaysCount = holidays.reduce(
    (sum, h) => sum + getTotalDays(h.fromdate, h.todate),
    0,
  )

  const openAddModal = () => {
    setEditingHoliday(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (holiday) => {
    setEditingHoliday(holiday)
    setForm({
      title: holiday.title || '',
      fromdate: toDateKey(holiday.fromdate),
      todate: toDateKey(holiday.todate || holiday.fromdate),
      type: holiday.type || 'Public',
      description: holiday.description || '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const handleFromDateChange = (e) => {
    const nextFrom = e.target.value
    setForm((prev) => ({
      ...prev,
      fromdate: nextFrom,
      todate: !prev.todate || prev.todate < nextFrom ? nextFrom : prev.todate,
    }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!form.title.trim() || !form.fromdate) {
      setFormError('Holiday title and from date are required.')
      return
    }

    const finalToDate = form.todate || form.fromdate
    if (finalToDate < form.fromdate) {
      setFormError('To date cannot be earlier than from date.')
      return
    }

    const payload = { ...form, todate: finalToDate }

    try {
      setSaving(true)
      if (editingHoliday) {
        await putData(API_ENDPOINTS.HOLIDAYS.UPDATE(editingHoliday.id), payload)
        toast.success('Holiday updated successfully')
      } else {
        await postData(API_ENDPOINTS.HOLIDAYS.CREATE, payload)
        toast.success('Holiday added successfully')
      }
      setModalOpen(false)
      fetchHolidays(selectedYear)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return

    try {
      setDeleting(true)
      await deleteData(API_ENDPOINTS.HOLIDAYS.DELETE(deleteTarget.id))
      toast.success('Holiday deleted successfully')
      setDeleteTarget(null)
      fetchHolidays(selectedYear)
    } catch (err) {
      toast.error(err.message)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">Holidays</h1>
          <p className="text-xs text-text-muted">
            {isHr
              ? 'Add, update, and manage company holidays.'
              : 'View scheduled company holidays.'}
          </p>
        </div>

        {isHr && (
          <Button onClick={openAddModal} className="self-start sm:self-auto">
            <Plus className="h-3.5 w-3.5" />
            <span>Add holiday</span>
          </Button>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total holidays"
          value={holidays.length}
          subtitle={selectedYear === 'all' ? 'All years' : `Year ${selectedYear}`}
          icon={CalendarDays}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Total days"
          value={totalDaysCount}
          subtitle="Including multi-day holidays"
          icon={CalendarRange}
          iconBg="bg-info-soft"
          iconColor="text-info"
        />
        <StatCard
          label="Upcoming"
          value={upcomingCount}
          subtitle="From today onward"
          icon={CalendarCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
      </div>

      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search holiday..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-2 pr-3 pl-9 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <Select
            value={selectedYear}
            onChange={setSelectedYear}
            options={yearOptions}
            className="w-full sm:w-36"
          />
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading holidays...
          </div>
        ) : filteredHolidays.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-bg text-text-muted">
              <CalendarDays className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-[13px] font-semibold text-text">
              No holidays found
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              {isHr
                ? 'Click "Add holiday" to add your first holiday.'
                : 'No holidays scheduled for the selected filter.'}
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Holiday</th>
                  <th className="px-4 py-2.5">Date range</th>
                  <th className="px-4 py-2.5">Day</th>
                  <th className="px-4 py-2.5">Days</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Status</th>
                  {isHr && <th className="px-4 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHolidays.map((holiday) => {
                  const upcoming = isUpcoming(holiday.todate, holiday.fromdate)
                  const days = getTotalDays(holiday.fromdate, holiday.todate)
                  return (
                    <tr
                      key={holiday.id}
                      className="transition hover:bg-bg/70"
                    >
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-text">{holiday.title}</p>
                        {holiday.description && (
                          <p className="text-[11px] text-text-muted">
                            {holiday.description}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text-secondary">
                        {formatRange(holiday.fromdate, holiday.todate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                        {getDayLabel(holiday.fromdate, holiday.todate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text-secondary">
                        {days} {days === 1 ? 'day' : 'days'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge variant={getTypeVariant(holiday.type)}>
                          {holiday.type}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={upcoming ? 'success' : 'warning'}>
                          {upcoming ? 'Upcoming' : 'Completed'}
                        </Badge>
                      </td>
                      {isHr && (
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(holiday)}
                              title="Edit holiday"
                              className="cursor-pointer rounded-md p-1.5 text-text-muted transition hover:bg-primary-soft hover:text-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(holiday)}
                              title="Delete holiday"
                              className="cursor-pointer rounded-md p-1.5 text-text-muted transition hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Modal (HR Only) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHoliday ? 'Edit holiday' : 'Add holiday'}
        subtitle="Enter holiday details for the company calendar."
      >
        {formError && (
          <Alert variant="danger" className="mb-3">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <Input
            id="holiday-title"
            label="Holiday title"
            placeholder="e.g. Diwali Vacation"
            value={form.title}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, title: e.target.value }))
            }
            required
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              id="holiday-fromdate"
              label="From date"
              type="date"
              value={form.fromdate}
              onChange={handleFromDateChange}
              required
            />

            <Input
              id="holiday-todate"
              label="To date"
              type="date"
              min={form.fromdate || undefined}
              value={form.todate}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, todate: e.target.value }))
              }
              required
            />
          </div>

          <Select
            id="holiday-type"
            label="Type"
            options={HOLIDAY_TYPE_OPTIONS}
            value={form.type}
            onChange={(value) => setForm((prev) => ({ ...prev, type: value }))}
          />

          <div>
            <label
              htmlFor="holiday-description"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Description
            </label>
            <textarea
              id="holiday-description"
              rows={2}
              placeholder="Optional short note..."
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingHoliday ? 'Save changes' : 'Add holiday'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal (HR Only) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete holiday"
        subtitle={`Are you sure you want to delete "${deleteTarget?.title || ''}"?`}
      >
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={handleConfirmDelete}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  )
}

export default Holidays
