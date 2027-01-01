import { useEffect, useState } from 'react'
import {
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  UserX,
  Users,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import {
  deleteData,
  getData,
  postData,
  putData,
} from '../../common/apiService.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import Modal from '../../components/ui/Modal.jsx'
import Select from '../../components/ui/Select.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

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
  description: '',
  isactive: true,
}

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function Departments() {
  const toast = useToast()

  const [departments, setDepartments] = useState([])
  const [unassignedCount, setUnassignedCount] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingDept, setEditingDept] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      const [deptRes, usersRes] = await Promise.all([
        getData(`${API_ENDPOINTS.DEPARTMENTS.LIST}?includeInactive=true`),
        getData(API_ENDPOINTS.USERS.LIST),
      ])
      setDepartments(deptRes.departments || [])
      const users = usersRes.users || []
      setUnassignedCount(users.filter((u) => !u.departmentid).length)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const openCreateModal = () => {
    setEditingDept(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (dept) => {
    setEditingDept(dept)
    setForm({
      name: dept.name || '',
      description: dept.description || '',
      isactive: Boolean(dept.isactive),
    })
    setFormError('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingDept(null)
    setFormError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    const cleanName = form.name.trim()
    const cleanDesc = form.description.trim()

    if (!cleanName) {
      setFormError('Department name is required.')
      return
    }
    if (cleanName.length > 100) {
      setFormError('Department name must be 100 characters or fewer.')
      return
    }
    if (cleanDesc.length > 300) {
      setFormError('Description must be 300 characters or fewer.')
      return
    }

    const payload = {
      name: cleanName,
      description: cleanDesc || null,
      isactive: Boolean(form.isactive),
    }

    try {
      setSaving(true)
      if (editingDept) {
        const res = await putData(
          API_ENDPOINTS.DEPARTMENTS.UPDATE(editingDept.id),
          payload,
        )
        toast.success(res.message || 'Department updated successfully')
      } else {
        const res = await postData(API_ENDPOINTS.DEPARTMENTS.CREATE, payload)
        toast.success(res.message || 'Department created successfully')
      }
      setModalOpen(false)
      setEditingDept(null)
      await fetchData()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (dept) => {
    try {
      setTogglingId(dept.id)
      const res = await putData(API_ENDPOINTS.DEPARTMENTS.UPDATE(dept.id), {
        name: dept.name,
        description: dept.description || null,
        isactive: !dept.isactive,
      })
      toast.success(
        res.message ||
          (!dept.isactive ? 'Department activated' : 'Department deactivated'),
      )
      await fetchData()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      const res = await deleteData(
        API_ENDPOINTS.DEPARTMENTS.DELETE(deleteTarget.id),
      )
      toast.success(res.message || 'Department deleted successfully')
      setDeleteTarget(null)
      await fetchData()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const activeDeptCount = departments.filter((d) => Boolean(d.isactive)).length
  const totalAssigned = departments.reduce(
    (sum, d) => sum + Number(d.employeecount || 0),
    0,
  )

  const filteredDepartments = departments.filter((dept) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      dept.name?.toLowerCase().includes(q) ||
      dept.description?.toLowerCase().includes(q)

    if (!matchesSearch) return false
    if (statusFilter === 'active') return Boolean(dept.isactive)
    if (statusFilter === 'inactive') return !dept.isactive
    return true
  })

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">Departments</h1>
          <p className="text-xs text-text-muted">
            Create and manage organization departments and view employee counts.
          </p>
        </div>

        <Button onClick={openCreateModal} className="self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          <span>Add department</span>
        </Button>
      </div>

      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total departments"
          value={departments.length}
          subtitle="All configured teams"
          icon={Building2}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Active departments"
          value={activeDeptCount}
          subtitle={`${departments.length - activeDeptCount} inactive`}
          icon={CheckCircle2}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Assigned employees"
          value={totalAssigned}
          subtitle="Mapped to a department"
          icon={Users}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Unassigned users"
          value={unassignedCount}
          subtitle="No department yet"
          icon={UserX}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
      </div>

      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-2 pr-3 pl-9 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
            searchable={false}
            className="w-full sm:w-40"
          />
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading departments...
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-bg text-text-muted">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-[13px] font-semibold text-text">
              {departments.length === 0
                ? 'No departments added yet'
                : 'No departments found'}
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              {departments.length === 0
                ? 'Click "Add department" to create your first department.'
                : 'Try changing your search or status filter.'}
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Employees</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Updated</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDepartments.map((dept) => {
                  const empCount = Number(dept.employeecount || 0)
                  const activeEmpCount = Number(dept.activeemployeecount || 0)
                  const isActive = Boolean(dept.isactive)
                  return (
                    <tr key={dept.id} className="transition hover:bg-bg/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <span className="font-semibold text-text">
                            {dept.name}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-2.5 text-text-secondary">
                        <p className="truncate">{dept.description || '-'}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={empCount > 0 ? 'primary' : 'warning'}>
                            {empCount} {empCount === 1 ? 'member' : 'members'}
                          </Badge>
                          {empCount > 0 && activeEmpCount !== empCount && (
                            <span className="text-[11px] text-text-muted">
                              ({activeEmpCount} active)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={isActive ? 'success' : 'danger'}>
                          {isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                        {formatDate(dept.updatedat || dept.createdat)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(dept)}
                            title="Edit department"
                            className="cursor-pointer rounded-md p-1.5 text-text-muted transition hover:bg-surface-alt hover:text-text"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === dept.id}
                            onClick={() => handleToggleStatus(dept)}
                            title={isActive ? 'Deactivate' : 'Activate'}
                            className={`cursor-pointer rounded-md p-1.5 transition disabled:opacity-50 ${
                              isActive
                                ? 'text-text-muted hover:bg-warning-soft hover:text-warning'
                                : 'text-text-muted hover:bg-success-soft hover:text-success'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(dept)}
                            title={
                              empCount > 0
                                ? 'Cannot delete while employees are assigned'
                                : 'Delete department'
                            }
                            className={`cursor-pointer rounded-md p-1.5 transition ${
                              empCount > 0
                                ? 'text-text-muted/50 hover:bg-danger-soft/50 hover:text-danger'
                                : 'text-text-muted hover:bg-danger-soft hover:text-danger'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingDept ? 'Edit department' : 'Add department'}
        subtitle={
          editingDept
            ? 'Update department details and availability.'
            : 'Create a new department to assign employees.'
        }
      >
        {formError && (
          <Alert variant="danger" className="mb-3">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            id="dept-name"
            label="Department Name"
            placeholder="e.g., Engineering, Sales, HR"
            value={form.name}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, name: e.target.value }))
            }
            maxLength={100}
            required
          />

          <div>
            <label
              htmlFor="dept-description"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Description (Optional)
            </label>
            <textarea
              id="dept-description"
              rows={3}
              maxLength={300}
              placeholder="Brief summary of responsibilities..."
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <Select
            id="dept-status"
            label="Status"
            value={String(form.isactive)}
            onChange={(val) =>
              setForm((prev) => ({ ...prev, isactive: val === 'true' }))
            }
            options={STATUS_FORM_OPTIONS}
            searchable={false}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              disabled={saving}
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingDept ? 'Save changes' : 'Create department'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete department"
        subtitle={deleteTarget?.name}
      >
        {Number(deleteTarget?.employeecount || 0) > 0 ? (
          <div className="space-y-4">
            <Alert variant="warning">
              This department has{' '}
              <strong>{deleteTarget.employeecount}</strong> assigned employee(s).
              Reassign them first from the Employees page, or deactivate this
              department instead.
            </Alert>
            <div className="flex justify-end">
              <Button
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[13px] text-text-secondary">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-text">
                {deleteTarget?.name}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button variant="danger" loading={deleting} onClick={handleDelete}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Departments
