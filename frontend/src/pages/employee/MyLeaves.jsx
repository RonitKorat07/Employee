import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  CalendarClock,
  CalendarOff,
  CalendarX,
  Eye,
  Plus,
  XCircle,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData, patchData, postData } from '../../common/apiService.js'
import {
  LEAVE_STATUS_OPTIONS,
  calculateLeaveDays,
  formatDaysLabel,
  formatLeaveDate,
  formatLeaveDateTime,
  getLeaveStatusMeta,
} from '../../common/leaveUtils.js'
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
  leaveTypeId: '',
  fromDate: '',
  toDate: '',
  reason: '',
  note: '',
}

const EMPTY_SUMMARY = {
  totalrequests: 0,
  pendingrequests: 0,
  approvedrequests: 0,
  rejectedrequests: 0,
  cancelledrequests: 0,
  approveddays: 0,
}

function MyLeaves() {
  const toast = useToast()

  const [leaves, setLeaves] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [leaveTypes, setLeaveTypes] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  const [applyOpen, setApplyOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [selectedLeave, setSelectedLeave] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  const fetchLeaveTypes = async () => {
    try {
      const data = await getData(API_ENDPOINTS.LEAVE_TYPES.LIST)
      setLeaveTypes(data.leaveTypes || [])
    } catch (err) {
      toast.error(err.message)
    }
  }

  const fetchMyLeaves = async (status = statusFilter, leaveTypeId = typeFilter) => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (status && status !== 'all') params.set('status', status)
      if (leaveTypeId && leaveTypeId !== 'all') params.set('leaveTypeId', leaveTypeId)
      const query = params.toString() ? `?${params.toString()}` : ''

      const data = await getData(`${API_ENDPOINTS.LEAVES.MY}${query}`)
      setLeaves(data.leaves || [])
      setSummary(data.summary || EMPTY_SUMMARY)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeaveTypes()
  }, [])

  useEffect(() => {
    fetchMyLeaves(statusFilter, typeFilter)
  }, [statusFilter, typeFilter])

  const leaveTypeOptions = leaveTypes.map((t) => ({
    value: String(t.id),
    label: t.name,
  }))

  const leaveTypeFilterOptions = [
    { value: 'all', label: 'All leave types' },
    ...leaveTypeOptions,
  ]

  const previewDays = calculateLeaveDays(form.fromDate, form.toDate)

  const openApplyModal = () => {
    setForm({
      ...EMPTY_FORM,
      leaveTypeId: leaveTypes[0] ? String(leaveTypes[0].id) : '',
    })
    setFormError('')
    setApplyOpen(true)
  }

  const handleFromDateChange = (e) => {
    const nextFrom = e.target.value
    setForm((prev) => ({
      ...prev,
      fromDate: nextFrom,
      toDate: !prev.toDate || prev.toDate < nextFrom ? nextFrom : prev.toDate,
    }))
  }

  const handleApply = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!form.leaveTypeId || !form.fromDate || !form.toDate || !form.reason.trim()) {
      setFormError('Leave type, from date, to date, and reason are required.')
      return
    }

    if (form.toDate < form.fromDate) {
      setFormError('To date cannot be earlier than from date.')
      return
    }

    try {
      setSubmitting(true)
      await postData(API_ENDPOINTS.LEAVES.APPLY, {
        leaveTypeId: Number(form.leaveTypeId),
        fromDate: form.fromDate,
        toDate: form.toDate,
        reason: form.reason.trim(),
        note: form.note.trim() || undefined,
      })
      toast.success('Leave request submitted successfully')
      setApplyOpen(false)
      fetchMyLeaves(statusFilter, typeFilter)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const openDetails = async (leave) => {
    setSelectedLeave(leave)
    try {
      const data = await getData(API_ENDPOINTS.LEAVES.BY_ID(leave.id))
      if (data.leave) setSelectedLeave(data.leave)
    } catch {
      // Keep row data if refresh fails
    }
  }

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return
    try {
      setCancelling(true)
      await patchData(API_ENDPOINTS.LEAVES.CANCEL(cancelTarget.id))
      toast.success('Leave request cancelled')
      setCancelTarget(null)
      setSelectedLeave(null)
      fetchMyLeaves(statusFilter, typeFilter)
    } catch (err) {
      toast.error(err.message)
      setCancelTarget(null)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">My Leaves</h1>
          <p className="text-xs text-text-muted">
            Apply for leave and track your request status.
          </p>
        </div>

        <Button onClick={openApplyModal} className="self-start sm:self-auto">
          <Plus className="h-3.5 w-3.5" />
          <span>Apply Leave</span>
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Requests"
          value={summary.totalrequests}
          subtitle="All submitted leaves"
          icon={CalendarOff}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Pending Leaves"
          value={summary.pendingrequests}
          subtitle="Awaiting HR review"
          icon={CalendarClock}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
        <StatCard
          label="Approved Leaves"
          value={summary.approvedrequests}
          subtitle={`${Number(summary.approveddays || 0)} approved day(s)`}
          icon={CalendarCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Rejected Leaves"
          value={summary.rejectedrequests}
          subtitle="See HR remarks for details"
          icon={CalendarX}
          iconBg="bg-danger-soft"
          iconColor="text-danger"
        />
      </div>

      {/* My Leaves Table */}
      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold text-text-secondary">
            Leave History
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={typeFilter}
              onChange={setTypeFilter}
              options={leaveTypeFilterOptions}
              className="w-full sm:w-44"
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              options={LEAVE_STATUS_OPTIONS}
              className="w-full sm:w-36"
            />
          </div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading your leaves...
          </div>
        ) : leaves.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-bg text-text-muted">
              <CalendarOff className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-[13px] font-semibold text-text">
              No leave requests found
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Click &quot;Apply Leave&quot; to submit your first leave request.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Leave Type</th>
                  <th className="px-4 py-2.5">From Date</th>
                  <th className="px-4 py-2.5">To Date</th>
                  <th className="px-4 py-2.5">Days</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaves.map((leave) => {
                  const statusMeta = getLeaveStatusMeta(leave.status)
                  const isPending = leave.status === 'PENDING'
                  return (
                    <tr key={leave.id} className="transition hover:bg-bg/70">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-text">
                          {leave.leavetypename}
                        </p>
                        <p className="line-clamp-1 max-w-xs text-[11px] text-text-muted">
                          {leave.reason}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {formatLeaveDate(leave.fromdate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {formatLeaveDate(leave.todate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text-secondary">
                        {formatDaysLabel(leave.totaldays)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={statusMeta.variant}>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetails(leave)}
                            title="View details"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-text-secondary transition hover:bg-primary-soft hover:text-primary"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(leave)}
                              title="Cancel request"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition hover:bg-danger-soft"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Cancel</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply Leave"
        subtitle="Submit a new leave request for HR review."
        maxWidth="max-w-lg"
      >
        {formError && (
          <Alert variant="danger" className="mb-3">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleApply} className="space-y-3">
          <Select
            id="leave-type"
            label="Leave Type"
            value={form.leaveTypeId}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, leaveTypeId: value }))
            }
            options={leaveTypeOptions}
            placeholder="Select leave type"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              id="leave-from"
              label="From Date"
              type="date"
              value={form.fromDate}
              onChange={handleFromDateChange}
              required
            />
            <Input
              id="leave-to"
              label="To Date"
              type="date"
              min={form.fromDate || undefined}
              value={form.toDate}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, toDate: e.target.value }))
              }
              required
            />
          </div>

          {previewDays > 0 && (
            <div className="rounded-lg border border-primary-ring/60 bg-primary-soft px-3 py-2 text-xs font-medium text-primary">
              Total duration: {formatDaysLabel(previewDays)}
            </div>
          )}

          <div>
            <label
              htmlFor="leave-reason"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Reason
            </label>
            <textarea
              id="leave-reason"
              rows={3}
              required
              placeholder="Write a clear reason for your leave..."
              value={form.reason}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div>
            <label
              htmlFor="leave-note"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Additional Note <span className="text-text-muted">(optional)</span>
            </label>
            <textarea
              id="leave-note"
              rows={2}
              placeholder="Any handover details or contact info..."
              value={form.note}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, note: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Leave Details Modal */}
      <Modal
        open={Boolean(selectedLeave)}
        onClose={() => setSelectedLeave(null)}
        title="Leave Details"
        subtitle={
          selectedLeave ? `Request #${selectedLeave.id}` : undefined
        }
        maxWidth="max-w-lg"
      >
        {selectedLeave && (() => {
          const statusMeta = getLeaveStatusMeta(selectedLeave.status)
          return (
            <div className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between rounded-lg border border-border bg-bg px-3 py-2.5">
                <div>
                  <p className="text-xs text-text-muted">Leave Type</p>
                  <p className="font-semibold text-text">
                    {selectedLeave.leavetypename}
                  </p>
                </div>
                <Badge dot variant={statusMeta.variant}>
                  {statusMeta.label}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-text-muted">From Date</p>
                  <p className="font-medium text-text">
                    {formatLeaveDate(selectedLeave.fromdate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">To Date</p>
                  <p className="font-medium text-text">
                    {formatLeaveDate(selectedLeave.todate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Total Days</p>
                  <p className="font-medium text-text">
                    {formatDaysLabel(selectedLeave.totaldays)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-text-muted">Reason</p>
                <p className="mt-0.5 rounded-lg border border-border bg-bg/60 px-3 py-2 text-text-secondary">
                  {selectedLeave.reason}
                </p>
              </div>

              {selectedLeave.note && (
                <div>
                  <p className="text-xs text-text-muted">Additional Note</p>
                  <p className="mt-0.5 rounded-lg border border-border bg-bg/60 px-3 py-2 text-text-secondary">
                    {selectedLeave.note}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-text-muted">Applied Date: </span>
                  <span className="font-medium text-text-secondary">
                    {formatLeaveDateTime(selectedLeave.createdat)}
                  </span>
                </div>
                {selectedLeave.reviewedat && (
                  <div>
                    <span className="text-text-muted">Reviewed Date: </span>
                    <span className="font-medium text-text-secondary">
                      {formatLeaveDateTime(selectedLeave.reviewedat)}
                    </span>
                  </div>
                )}
              </div>

              {(selectedLeave.hrreason || selectedLeave.reviewername) && (
                <div
                  className={`rounded-lg border px-3 py-2.5 text-xs ${
                    selectedLeave.status === 'REJECTED'
                      ? 'border-danger-border bg-danger-soft text-danger'
                      : 'border-success-border bg-success-soft text-success'
                  }`}
                >
                  <p className="font-semibold">
                    {selectedLeave.status === 'REJECTED'
                      ? 'Rejection Reason'
                      : 'HR Remarks'}
                    {selectedLeave.reviewername
                      ? ` (${selectedLeave.reviewername})`
                      : ''}
                  </p>
                  <p className="mt-0.5 text-text-secondary">
                    {selectedLeave.hrreason || 'No remarks added.'}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                {selectedLeave.status === 'PENDING' && (
                  <Button
                    variant="danger"
                    onClick={() => setCancelTarget(selectedLeave)}
                  >
                    Cancel Request
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => setSelectedLeave(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          )
        })()}
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Leave Request"
        subtitle={
          cancelTarget
            ? `Cancel ${cancelTarget.leavetypename} from ${formatLeaveDate(cancelTarget.fromdate)} to ${formatLeaveDate(cancelTarget.todate)}?`
            : undefined
        }
      >
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={() => setCancelTarget(null)}>
            Keep Request
          </Button>
          <Button
            variant="danger"
            loading={cancelling}
            onClick={handleConfirmCancel}
          >
            Yes, Cancel
          </Button>
        </div>
      </Modal>
    </div>
  )
}

export default MyLeaves
