import { useEffect, useState } from 'react'
import {
  Building2,
  Calendar,
  Lock,
  Mail,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import {
  getData,
  patchData,
  postData,
  putData,
} from '../../common/apiService.js'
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const STATUS_FORM_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  roleid: '',
  departmentid: '',
  dob: '',
  joiningdate: '',
  isactive: true,
}

const toDateKey = (dateStr) => (dateStr ? String(dateStr).slice(0, 10) : '')

const getTodayKey = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const formatDate = (dateStr) => {
  const key = toDateKey(dateStr)
  if (!key) return '-'
  return new Date(`${key}T00:00:00`).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'

const isRoleHr = (rolename) => String(rolename || '').toLowerCase() === ROLES.HR
const getRoleLabel = (rolename) => (isRoleHr(rolename) ? 'HR' : 'Employee')

function Employees() {
  const currentUser = decodeToken()
  const toast = useToast()

  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [statusTarget, setStatusTarget] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [usersRes, deptRes, rolesRes] = await Promise.all([
        getData(API_ENDPOINTS.USERS.LIST),
        getData(`${API_ENDPOINTS.DEPARTMENTS.LIST}?includeInactive=true`),
        getData(API_ENDPOINTS.USERS.ROLES),
      ])
      setUsers(usersRes.users || [])
      setDepartments(deptRes.departments || [])
      setRoles(rolesRes.roles || [])
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  const roleFilterOptions = [
    { value: 'all', label: 'All roles' },
    ...roles.map((r) => ({
      value: String(r.id),
      label: getRoleLabel(r.name),
    })),
  ]

  const roleFormOptions = roles.map((r) => ({
    value: String(r.id),
    label: getRoleLabel(r.name),
  }))

  const departmentFilterOptions = [
    { value: 'all', label: 'All departments' },
    { value: '-1', label: 'Unassigned' },
    ...departments.map((d) => ({
      value: String(d.id),
      label: d.isactive ? d.name : `${d.name} (Inactive)`,
    })),
  ]

  const getDepartmentFormOptions = () => {
    const activeList = departments.filter(
      (d) =>
        Boolean(d.isactive) ||
        (editingUser && Number(editingUser.departmentid) === Number(d.id)),
    )
    return [
      { value: '', label: 'Unassigned' },
      ...activeList.map((d) => ({
        value: String(d.id),
        label: d.isactive ? d.name : `${d.name} (Inactive)`,
      })),
    ]
  }

  const openCreateModal = () => {
    const defaultRole =
      roles.find((r) => String(r.name).toLowerCase() === ROLES.EMPLOYEE) ||
      roles[0]
    setEditingUser(null)
    setForm({
      ...EMPTY_FORM,
      roleid: defaultRole ? String(defaultRole.id) : '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (user) => {
    setEditingUser(user)
    setForm({
      name: user.name || '',
      email: user.email || '',
      password: '',
      roleid: user.roleid ? String(user.roleid) : '',
      departmentid: user.departmentid ? String(user.departmentid) : '',
      dob: toDateKey(user.dob),
      joiningdate: toDateKey(user.joiningdate),
      isactive: Boolean(user.isactive),
    })
    setFormError('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingUser(null)
    setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    const cleanName = form.name.trim()
    const cleanEmail = form.email.trim().toLowerCase()

    if (!cleanName) {
      setFormError('Full name is required.')
      return
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Please enter a valid email address.')
      return
    }
    if (!editingUser && form.password.length < 6) {
      setFormError('Password must be at least 6 characters long.')
      return
    }
    if (form.dob && form.dob > getTodayKey()) {
      setFormError('Date of birth cannot be in the future.')
      return
    }

    const payload = {
      name: cleanName,
      email: cleanEmail,
      roleid: form.roleid ? Number(form.roleid) : null,
      departmentid: form.departmentid ? Number(form.departmentid) : null,
      dob: form.dob || null,
      joiningdate: form.joiningdate || null,
      isactive: Boolean(form.isactive),
    }

    if (!editingUser) {
      payload.password = form.password
    }

    try {
      setSaving(true)
      if (editingUser) {
        const res = await putData(
          API_ENDPOINTS.USERS.UPDATE(editingUser.id),
          payload,
        )
        toast.success(res.message || 'Employee updated successfully')
      } else {
        const res = await postData(API_ENDPOINTS.USERS.CREATE, payload)
        toast.success(res.message || 'Employee added successfully')
      }
      setModalOpen(false)
      setEditingUser(null)
      await fetchAll()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmStatusToggle = async () => {
    if (!statusTarget) return
    const nextStatus = !statusTarget.isactive
    try {
      setUpdatingStatus(true)
      const res = await patchData(API_ENDPOINTS.USERS.STATUS(statusTarget.id), {
        isactive: nextStatus,
      })
      toast.success(
        res.message ||
          (nextStatus ? 'Employee activated' : 'Employee deactivated'),
      )
      setStatusTarget(null)
      await fetchAll()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUpdatingStatus(false)
    }
  }

  const resetFilters = () => {
    setSearch('')
    setDepartmentFilter('all')
    setRoleFilter('all')
    setStatusFilter('all')
  }

  const hasFilters =
    Boolean(search.trim()) ||
    departmentFilter !== 'all' ||
    roleFilter !== 'all' ||
    statusFilter !== 'all'

  const activeCount = users.filter((u) => Boolean(u.isactive)).length
  const inactiveCount = users.length - activeCount
  const unassignedCount = users.filter((u) => !u.departmentid).length

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.departmentname?.toLowerCase().includes(q)

    if (!matchesSearch) return false

    if (departmentFilter === '-1' && u.departmentid) return false
    if (
      departmentFilter !== 'all' &&
      departmentFilter !== '-1' &&
      String(u.departmentid) !== departmentFilter
    ) {
      return false
    }

    if (roleFilter !== 'all' && String(u.roleid) !== roleFilter) return false
    if (statusFilter === 'active' && !u.isactive) return false
    if (statusFilter === 'inactive' && Boolean(u.isactive)) return false

    return true
  })

  const isEditingSelf =
    editingUser && Number(editingUser.id) === Number(currentUser?.id)

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">Employees</h1>
          <p className="text-xs text-text-muted">
            Manage team members, assign departments, update roles, and control account status.
          </p>
        </div>

        <Button onClick={openCreateModal} className="self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          <span>Add employee</span>
        </Button>
      </div>

      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total users"
          value={users.length}
          subtitle="Employees & HR"
          icon={Users}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Active accounts"
          value={activeCount}
          subtitle="Can sign in"
          icon={UserCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Inactive accounts"
          value={inactiveCount}
          subtitle="Access disabled"
          icon={UserX}
          iconBg="bg-danger-soft"
          iconColor="text-danger"
        />
        <StatCard
          label="Unassigned dept"
          value={unassignedCount}
          subtitle="Need department"
          icon={Building2}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
      </div>

      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border p-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search name, email, department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-2 pr-3 pl-9 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={departmentFilter}
              onChange={setDepartmentFilter}
              options={departmentFilterOptions}
              className="w-full sm:w-52"
            />
            <Select
              value={roleFilter}
              onChange={setRoleFilter}
              options={roleFilterOptions}
              searchable={false}
              className="w-full sm:w-32"
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
              searchable={false}
              className="w-full sm:w-32"
            />
            {hasFilters && (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading employees...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-bg text-text-muted">
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-[13px] font-semibold text-text">
              No employees found
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Try changing your search or filters, or add a new employee.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Birthdate</th>
                  <th className="px-4 py-2.5">Joined</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((person) => {
                  const isActive = Boolean(person.isactive)
                  const isMe = Number(person.id) === Number(currentUser?.id)
                  return (
                    <tr key={person.id} className="transition hover:bg-bg/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              isActive
                                ? 'bg-primary-soft text-primary'
                                : 'bg-surface-alt text-text-muted'
                            }`}
                          >
                            {getInitials(person.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-semibold text-text">
                              <span className="truncate">{person.name}</span>
                              {isMe && (
                                <span className="text-[11px] font-normal text-text-muted">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-text-muted">
                              {person.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {person.departmentname ? (
                          <Badge variant="primary">
                            {person.departmentname}
                          </Badge>
                        ) : (
                          <span className="text-xs italic text-text-muted">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge
                          variant={isRoleHr(person.rolename) ? 'primary' : 'warning'}
                        >
                          {getRoleLabel(person.rolename)}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {formatDate(person.dob)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                        {formatDate(person.joiningdate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={isActive ? 'success' : 'danger'}>
                          {isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(person)}
                            title="Edit employee"
                            className="cursor-pointer rounded-md p-1.5 text-text-muted transition hover:bg-surface-alt hover:text-text"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isMe}
                            onClick={() => setStatusTarget(person)}
                            title={
                              isMe
                                ? 'You cannot deactivate your own account'
                                : isActive
                                  ? 'Deactivate account'
                                  : 'Activate account'
                            }
                            className={`cursor-pointer rounded-md p-1.5 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              isActive
                                ? 'text-text-muted hover:bg-danger-soft hover:text-danger'
                                : 'text-text-muted hover:bg-success-soft hover:text-success'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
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

      {/* Add / Edit Employee Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        maxWidth="max-w-lg"
        title={editingUser ? 'Edit employee' : 'Add employee'}
        subtitle={
          editingUser
            ? 'Update employee details, role, or assign department.'
            : 'Create a new account and assign role & department.'
        }
      >
        {formError && (
          <Alert variant="danger" className="mb-3">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              id="emp-name"
              label="Full Name"
              placeholder="Enter full name"
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              maxLength={100}
              required
            />

            <Input
              id="emp-email"
              label="Email Address"
              type="email"
              icon={Mail}
              placeholder="name@company.com"
              value={form.email}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, email: e.target.value }))
              }
              required
            />
          </div>

          {!editingUser && (
            <Input
              id="emp-password"
              label="Password"
              type="password"
              icon={Lock}
              placeholder="Minimum 6 characters"
              value={form.password}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, password: e.target.value }))
              }
              required
            />
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Select
              id="emp-department"
              label="Department"
              icon={Building2}
              value={form.departmentid}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, departmentid: val }))
              }
              options={getDepartmentFormOptions()}
            />

            <Select
              id="emp-role"
              label="Role"
              value={form.roleid}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, roleid: val }))
              }
              options={roleFormOptions}
              searchable={false}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              id="emp-dob"
              label="Date of Birth (Optional)"
              type="date"
              icon={Calendar}
              max={getTodayKey()}
              value={form.dob}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, dob: e.target.value }))
              }
            />

            <Input
              id="emp-joiningdate"
              label="Joining Date (Optional)"
              type="date"
              icon={Calendar}
              value={form.joiningdate}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, joiningdate: e.target.value }))
              }
            />
          </div>

          {!isEditingSelf && (
            <Select
              id="emp-status"
              label="Account Status"
              value={String(form.isactive)}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, isactive: val === 'true' }))
              }
              options={STATUS_FORM_OPTIONS}
              searchable={false}
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" disabled={saving} onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingUser ? 'Save changes' : 'Add employee'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Confirmation Modal */}
      <Modal
        open={Boolean(statusTarget)}
        onClose={() => !updatingStatus && setStatusTarget(null)}
        title={
          statusTarget?.isactive ? 'Deactivate employee' : 'Activate employee'
        }
        subtitle={statusTarget?.email}
      >
        <div className="space-y-4">
          <p className="text-[13px] text-text-secondary">
            {statusTarget?.isactive ? (
              <>
                Are you sure you want to deactivate{' '}
                <span className="font-semibold text-text">
                  {statusTarget?.name}
                </span>
                ? Their active session will be revoked and they will not be able
                to sign in until reactivated.
              </>
            ) : (
              <>
                Reactivate{' '}
                <span className="font-semibold text-text">
                  {statusTarget?.name}
                </span>
                ? They will be able to sign in again immediately.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={updatingStatus}
              onClick={() => setStatusTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant={statusTarget?.isactive ? 'danger' : 'success'}
              loading={updatingStatus}
              onClick={handleConfirmStatusToggle}
            >
              {statusTarget?.isactive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Employees
