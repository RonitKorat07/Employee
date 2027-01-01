import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  CalendarClock,
  CalendarOff,
  CalendarX,
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData, patchData, postData } from '../../common/apiService.js'
import { ROLES } from '../../common/roles.js'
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

const EMPTY_SUMMARY = {
  totalrequests: 0,
  pendingrequests: 0,
  approvedrequests: 0,
  rejectedrequests: 0,
  cancelledrequests: 0,
  approveddays: 0,
}

const EMPTY_FILTERS = {
  userId: 'all',
  departmentId: 'all',
  leaveTypeId: 'all',
  status: 'all',
  fromDate: '',
  toDate: '',
}

const EMPTY_HR_FORM = {
  userId: '',
  leaveTypeId: '',
  fromDate: '',
  toDate: '',
  reason: '',
  hrReason: '',
}

const getRoleLabel = (role) =>
  String(role || '').toLowerCase() === ROLES.HR ? 'HR' : 'Employee'

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'

function LeaveManagement() {
  const toast = useToast()

  const [leaves, setLeaves] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [leaveTypes, setLeaveTypes] = useState([])
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [loading, setLoading] = useState(true)

  const [reviewLeave, setReviewLeave] = useState(null)
  const [hrRemark, setHrRemark] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [actionLoading, setActionLoading] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [hrForm, setHrForm] = useState(EMPTY_HR_FORM)
  const [hrFormError, setHrFormError] = useState('')
  const [savingHrLeave, setSavingHrLeave] = useState(false)

  const fetchMeta = async () => {
    try {
      const [usersData, deptData, typesData] = await Promise.all([
        getData(API_ENDPOINTS.USERS.LIST),
        getData(`${API_ENDPOINTS.DEPARTMENTS.LIST}?includeInactive=true`),
        getData(API_ENDPOINTS.LEAVE_TYPES.LIST),
      ])
      setUsers(usersData.users || [])
      setDepartments(deptData.departments || [])
      setLeaveTypes(typesData.leaveTypes || [])
    } catch (err) {
      toast.error(err.message)
    }
  }

  const fetchAllLeaves = async (currentFilters = filters) => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (currentFilters.userId && currentFilters.userId !== 'all') {
        params.set('userId', currentFilters.userId)
      }
      if (currentFilters.departmentId && currentFilters.departmentId !== 'all') {
        params.set('departmentId', currentFilters.departmentId)
      }
      if (currentFilters.leaveTypeId && currentFilters.leaveTypeId !== 'all') {
        params.set('leaveTypeId', currentFilters.leaveTypeId)
      }
      if (currentFilters.status && currentFilters.status !== 'all') {
        params.set('status', currentFilters.status)
      }
      if (currentFilters.fromDate) params.set('fromDate', currentFilters.fromDate)
      if (currentFilters.toDate) params.set('toDate', currentFilters.toDate)

      const query = params.toString() ? `?${params.toString()}` : ''
      const data = await getData(`${API_ENDPOINTS.LEAVES.ALL}${query}`)
      setLeaves(data.leaves || [])
      setSummary(data.summary || EMPTY_SUMMARY)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMeta()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAllLeaves(filters)
    }, 200)
    return () => clearTimeout(timer)
  }, [filters])

  const activeEmployees = users.filter(
    (u) =>
      u.isactive !== false &&
      String(u.rolename || '').toLowerCase() === ROLES.EMPLOYEE,
  )

  const userOptions = activeEmployees.map((u) => ({
    value: String(u.id),
    label: u.name,
    keywords: u.email || '',
  }))

  const userFilterOptions = [
    { value: 'all', label: 'All employees' },
    ...userOptions,
  ]

  const departmentFilterOptions = [
    { value: 'all', label: 'All departments' },
    { value: '-1', label: 'Unassigned' },
    ...departments.map((d) => ({
      value: String(d.id),
      label: d.isactive ? d.name : `${d.name} (Inactive)`,
    })),
  ]

  const leaveTypeOptions = leaveTypes.map((t) => ({
    value: String(t.id),
    label: t.name,
  }))

  const leaveTypeFilterOptions = [
    { value: 'all', label: 'All leave types' },
    ...leaveTypeOptions,
  ]

  const handleFilterFromChange = (e) => {
    const nextFrom = e.target.value
    setFilters((prev) => ({
      ...prev,
      fromDate: nextFrom,
      toDate: prev.toDate && nextFrom && prev.toDate < nextFrom ? nextFrom : prev.toDate,
    }))
  }

  const hasActiveFilters =
    filters.userId !== 'all' ||
    filters.departmentId !== 'all' ||
    filters.leaveTypeId !== 'all' ||
    filters.status !== 'all' ||
    Boolean(filters.fromDate) ||
    Boolean(filters.toDate)

  const openReviewModal = (leave) => {
    setReviewLeave(leave)
    setHrRemark(leave.hrreason || '')
    setReviewError('')
  }

  const handleApprove = async () => {
    if (!reviewLeave) return
    setReviewError('')
    try {
      setActionLoading('approve')
      await patchData(API_ENDPOINTS.LEAVES.APPROVE(reviewLeave.id), {
        hrReason: hrRemark.trim() || undefined,
      })
      toast.success('Leave request approved')
      setReviewLeave(null)
      fetchAllLeaves(filters)
    } catch (err) {
      setReviewError(err.message)
    } finally {
      setActionLoading('')
    }
  }

  const handleReject = async () => {
    if (!reviewLeave) return
    setReviewError('')

    if (!hrRemark.trim()) {
      setReviewError('Rejection reason is required to reject a leave request.')
      return
    }

    try {
      setActionLoading('reject')
      await patchData(API_ENDPOINTS.LEAVES.REJECT(reviewLeave.id), {
        hrReason: hrRemark.trim(),
      })
      toast.success('Leave request rejected')
      setReviewLeave(null)
      fetchAllLeaves(filters)
    } catch (err) {
      setReviewError(err.message)
    } finally {
      setActionLoading('')
    }
  }

  const openAddModal = () => {
    setHrForm({
      ...EMPTY_HR_FORM,
      userId: activeEmployees[0] ? String(activeEmployees[0].id) : '',
      leaveTypeId: leaveTypes[0] ? String(leaveTypes[0].id) : '',
    })
    setHrFormError('')
    setAddOpen(true)
  }

  const handleHrFromChange = (e) => {
    const nextFrom = e.target.value
    setHrForm((prev) => ({
      ...prev,
      fromDate: nextFrom,
      toDate: !prev.toDate || prev.toDate < nextFrom ? nextFrom : prev.toDate,
    }))
  }

  const handleHrCreate = async (e) => {
    e.preventDefault()
    setHrFormError('')

    if (
      !hrForm.userId ||
      !hrForm.leaveTypeId ||
      !hrForm.fromDate ||
      !hrForm.toDate ||
      !hrForm.reason.trim()
    ) {
      setHrFormError(
        'Employee, leave type, from date, to date, and reason are required.',
      )
      return
    }

    if (hrForm.toDate < hrForm.fromDate) {
      setHrFormError('To date cannot be earlier than from date.')
      return
    }

    try {
      setSavingHrLeave(true)
      await postData(API_ENDPOINTS.LEAVES.HR_CREATE, {
        userId: Number(hrForm.userId),
        leaveTypeId: Number(hrForm.leaveTypeId),
        fromDate: hrForm.fromDate,
        toDate: hrForm.toDate,
        reason: hrForm.reason.trim(),
        hrReason: hrForm.hrReason.trim() || undefined,
      })
      toast.success('Leave added and approved successfully')
      setAddOpen(false)
      fetchAllLeaves(filters)
    } catch (err) {
      setHrFormError(err.message)
    } finally {
      setSavingHrLeave(false)
    }
  }

  const previewHrDays = calculateLeaveDays(hrForm.fromDate, hrForm.toDate)

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">
            Leave Management
          </h1>
          <p className="text-xs text-text-muted">
            Review employee leave requests, approve or reject, and add manual leaves.
          </p>
        </div>

        <Button onClick={openAddModal} className="self-start sm:self-auto">
          <Plus className="h-3.5 w-3.5" />
          <span>Add Leave</span>
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Requests"
          value={summary.totalrequests}
          subtitle="Across all employees"
          icon={CalendarOff}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Pending Requests"
          value={summary.pendingrequests}
          subtitle="Needs HR action"
          icon={CalendarClock}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
        <StatCard
          label="Approved Requests"
          value={summary.approvedrequests}
          subtitle={`${Number(summary.approveddays || 0)} approved day(s)`}
          icon={CalendarCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Rejected Requests"
          value={summary.rejectedrequests}
          subtitle="Rejected with reason"
          icon={CalendarX}
          iconBg="bg-danger-soft"
          iconColor="text-danger"
        />
      </div>

      {/* Filters & All Employees Table */}
      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
          <Select
            id="hr-filter-employee"
            value={filters.userId}
            onChange={(value) =>
              setFilters((prev) => ({ ...prev, userId: value }))
            }
            options={userFilterOptions}
            searchPlaceholder="Search employee..."
            className="w-full sm:w-44"
          />

          <Select
            id="hr-filter-department"
            value={filters.departmentId}
            onChange={(value) =>
              setFilters((prev) => ({ ...prev, departmentId: value }))
            }
            options={departmentFilterOptions}
            searchPlaceholder="Search department..."
            className="w-full sm:w-44"
          />

          <Select
            id="hr-filter-type"
            value={filters.leaveTypeId}
            onChange={(value) =>
              setFilters((prev) => ({ ...prev, leaveTypeId: value }))
            }
            options={leaveTypeFilterOptions}
            searchable={false}
            className="w-full sm:w-40"
          />

          <Select
            id="hr-filter-status"
            value={filters.status}
            onChange={(value) =>
              setFilters((prev) => ({ ...prev, status: value }))
            }
            options={LEAVE_STATUS_OPTIONS}
            searchable={false}
            className="w-full sm:w-36"
          />

          <div className="flex h-[38px] w-full items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-ring/60 hover:border-border-strong sm:w-auto">
            <input
              id="hr-filter-from"
              type="date"
              aria-label="From date"
              max={filters.toDate || undefined}
              value={filters.fromDate}
              onChange={handleFilterFromChange}
              className="w-full cursor-pointer bg-transparent text-[13px] text-text outline-none sm:w-[126px]"
            />
            <span className="text-xs text-text-muted">to</span>
            <input
              id="hr-filter-to"
              type="date"
              aria-label="To date"
              min={filters.fromDate || undefined}
              value={filters.toDate}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, toDate: e.target.value }))
              }
              className="w-full cursor-pointer bg-transparent text-[13px] text-text outline-none sm:w-[126px]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="inline-flex h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-border bg-bg px-2.5 text-xs font-medium text-text-secondary transition hover:border-border-strong hover:bg-surface-alt hover:text-text sm:ml-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading leave requests...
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
              Try changing filters or add a leave manually.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Leave Type</th>
                  <th className="px-4 py-2.5">From</th>
                  <th className="px-4 py-2.5">To</th>
                  <th className="px-4 py-2.5">Days</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaves.map((leave) => {
                  const statusMeta = getLeaveStatusMeta(leave.status)
                  const isPending = leave.status === 'PENDING'
                  return (
                    <tr
                      key={leave.id}
                      className={`transition ${
                        isPending
                          ? 'bg-warning-soft/30 hover:bg-warning-soft/60'
                          : 'hover:bg-bg/70'
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                            {getInitials(leave.employeename)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-text">
                              {leave.employeename}
                            </p>
                            <p className="truncate text-[11px] text-text-muted">
                              {leave.employeeemail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {leave.departmentname ? (
                          <Badge variant="primary">
                            {leave.departmentname}
                          </Badge>
                        ) : (
                          <span className="text-xs italic text-text-muted">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text-secondary">
                        {leave.leavetypename}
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
                        <button
                          type="button"
                          onClick={() => openReviewModal(leave)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                            isPending
                              ? 'bg-primary text-white hover:bg-primary-hover'
                              : 'text-text-secondary hover:bg-primary-soft hover:text-primary'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{isPending ? 'Review' : 'View'}</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Review / View Leave Modal */}
      <Modal
        open={Boolean(reviewLeave)}
        onClose={() => setReviewLeave(null)}
        title={reviewLeave?.status === 'PENDING' ? 'Review Leave Request' : 'Leave Details'}
        subtitle={reviewLeave ? `Request #${reviewLeave.id}` : undefined}
        maxWidth="max-w-lg"
      >
        {reviewLeave && (() => {
          const statusMeta = getLeaveStatusMeta(reviewLeave.status)
          const isPending = reviewLeave.status === 'PENDING'
          const hrAdded = Number(reviewLeave.createdby) !== Number(reviewLeave.userid)

          return (
            <div className="space-y-3 text-[13px]">
              {reviewError && (
                <Alert variant="danger">{reviewError}</Alert>
              )}

              <div className="flex items-start justify-between gap-2 rounded-lg border border-border bg-bg px-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold text-text">
                    {reviewLeave.employeename}
                    <span className="ml-1.5 text-xs font-normal text-text-muted">
                      (ID: {reviewLeave.userid})
                    </span>
                  </p>
                  <p className="truncate text-xs text-text-muted">
                    {reviewLeave.employeeemail} • {getRoleLabel(reviewLeave.employeerole)}
                  </p>
                </div>
                <Badge dot variant={statusMeta.variant}>
                  {statusMeta.label}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-text-muted">Leave Type</p>
                  <p className="font-medium text-text">
                    {reviewLeave.leavetypename}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">From Date</p>
                  <p className="font-medium text-text">
                    {formatLeaveDate(reviewLeave.fromdate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">To Date</p>
                  <p className="font-medium text-text">
                    {formatLeaveDate(reviewLeave.todate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Total Days</p>
                  <p className="font-medium text-text">
                    {formatDaysLabel(reviewLeave.totaldays)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-text-muted">Employee Reason</p>
                <p className="mt-0.5 rounded-lg border border-border bg-bg/60 px-3 py-2 text-text-secondary">
                  {reviewLeave.reason}
                </p>
              </div>

              {reviewLeave.note && (
                <div>
                  <p className="text-xs text-text-muted">Additional Note</p>
                  <p className="mt-0.5 rounded-lg border border-border bg-bg/60 px-3 py-2 text-text-secondary">
                    {reviewLeave.note}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2.5 text-xs text-text-muted">
                <span>
                  Applied:{' '}
                  <strong className="font-medium text-text-secondary">
                    {formatLeaveDateTime(reviewLeave.createdat)}
                  </strong>
                </span>
                {hrAdded && reviewLeave.creatorname && (
                  <span>
                    Created by HR:{' '}
                    <strong className="font-medium text-text-secondary">
                      {reviewLeave.creatorname}
                    </strong>
                  </span>
                )}
                {reviewLeave.reviewedat && (
                  <span>
                    Reviewed:{' '}
                    <strong className="font-medium text-text-secondary">
                      {formatLeaveDateTime(reviewLeave.reviewedat)}
                    </strong>
                    {reviewLeave.reviewername ? ` by ${reviewLeave.reviewername}` : ''}
                  </span>
                )}
              </div>

              {isPending ? (
                <>
                  <div>
                    <label
                      htmlFor="hr-review-remark"
                      className="mb-1 block text-xs font-medium text-text-secondary"
                    >
                      HR Remarks / Rejection Reason{' '}
                      <span className="text-text-muted">
                        (optional to approve, required to reject)
                      </span>
                    </label>
                    <textarea
                      id="hr-review-remark"
                      rows={3}
                      placeholder="Add remarks or rejection reason..."
                      value={hrRemark}
                      onChange={(e) => setHrRemark(e.target.value)}
                      className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      variant="secondary"
                      onClick={() => setReviewLeave(null)}
                    >
                      Close
                    </Button>
                    <Button
                      variant="danger"
                      loading={actionLoading === 'reject'}
                      disabled={Boolean(actionLoading)}
                      onClick={handleReject}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </Button>
                    <Button
                      variant="success"
                      loading={actionLoading === 'approve'}
                      disabled={Boolean(actionLoading)}
                      onClick={handleApprove}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {reviewLeave.hrreason && (
                    <div
                      className={`rounded-lg border px-3 py-2.5 text-xs ${
                        reviewLeave.status === 'REJECTED'
                          ? 'border-danger-border bg-danger-soft text-danger'
                          : 'border-success-border bg-success-soft text-success'
                      }`}
                    >
                      <p className="font-semibold">
                        {reviewLeave.status === 'REJECTED'
                          ? 'Rejection Reason'
                          : 'HR Remarks'}
                      </p>
                      <p className="mt-0.5 text-text-secondary">
                        {reviewLeave.hrreason}
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Button
                      variant="secondary"
                      onClick={() => setReviewLeave(null)}
                    >
                      Close
                    </Button>
                  </div>
                </>
              )}
            </div>
          )
        })()}
      </Modal>

      {/* HR Add Leave Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Employee Leave"
        subtitle="Manually record a leave (created as Approved)."
        maxWidth="max-w-lg"
      >
        {hrFormError && (
          <Alert variant="danger" className="mb-3">
            {hrFormError}
          </Alert>
        )}

        <form onSubmit={handleHrCreate} className="space-y-3">
          <Select
            id="hr-leave-user"
            label="Select Employee"
            value={hrForm.userId}
            onChange={(value) =>
              setHrForm((prev) => ({ ...prev, userId: value }))
            }
            options={userOptions}
            placeholder="Select employee"
          />

          <Select
            id="hr-leave-type"
            label="Leave Type"
            value={hrForm.leaveTypeId}
            onChange={(value) =>
              setHrForm((prev) => ({ ...prev, leaveTypeId: value }))
            }
            options={leaveTypeOptions}
            placeholder="Select leave type"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              id="hr-leave-from"
              label="From Date"
              type="date"
              value={hrForm.fromDate}
              onChange={handleHrFromChange}
              required
            />
            <Input
              id="hr-leave-to"
              label="To Date"
              type="date"
              min={hrForm.fromDate || undefined}
              value={hrForm.toDate}
              onChange={(e) =>
                setHrForm((prev) => ({ ...prev, toDate: e.target.value }))
              }
              required
            />
          </div>

          {previewHrDays > 0 && (
            <div className="rounded-lg border border-success-border bg-success-soft px-3 py-2 text-xs font-medium text-success">
              Total duration: {formatDaysLabel(previewHrDays)} • Will be saved as Approved
            </div>
          )}

          <div>
            <label
              htmlFor="hr-leave-reason"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Reason
            </label>
            <textarea
              id="hr-leave-reason"
              rows={2}
              required
              placeholder="Reason for this leave..."
              value={hrForm.reason}
              onChange={(e) =>
                setHrForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div>
            <label
              htmlFor="hr-leave-remarks"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              HR Remarks <span className="text-text-muted">(optional)</span>
            </label>
            <textarea
              id="hr-leave-remarks"
              rows={2}
              placeholder="Optional HR remarks..."
              value={hrForm.hrReason}
              onChange={(e) =>
                setHrForm((prev) => ({ ...prev, hrReason: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingHrLeave}>
              Create &amp; Approve
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default LeaveManagement
