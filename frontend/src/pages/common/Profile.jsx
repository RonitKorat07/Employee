import { useEffect, useState } from 'react'
import {
  Building2,
  Cake,
  CheckCircle2,
  Lock,
  Mail,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData, patchData } from '../../common/apiService.js'
import { decodeToken, saveTokens } from '../../common/authStorage.js'
import { ROLES } from '../../common/roles.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

const toDateKey = (dateStr) => (dateStr ? String(dateStr).slice(0, 10) : '')

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'

const getTodayKey = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

const getDaysToNextBirthday = (dob) => {
  const key = toDateKey(dob)
  if (!key) return null

  const [, mStr, dStr] = key.split('-')
  const month = Number(mStr)
  const day = Number(dStr)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const year = today.getFullYear()

  const buildDate = (y) => {
    const safeDay = month === 2 && day === 29 && !isLeapYear(y) ? 28 : day
    return new Date(y, month - 1, safeDay)
  }

  let next = buildDate(year)
  if (next < today) next = buildDate(year + 1)
  return Math.round((next.getTime() - today.getTime()) / 86400000)
}

function Profile() {
  const tokenUser = decodeToken()
  const toast = useToast()

  const [profile, setProfile] = useState(tokenUser)
  const [form, setForm] = useState({
    name: tokenUser?.name || '',
    dob: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const isHr = String(profile?.rolename || tokenUser?.rolename || '').toLowerCase() === ROLES.HR
  const roleLabel = isHr ? 'HR' : 'Employee'

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        const data = await getData(API_ENDPOINTS.USERS.PROFILE)
        if (data.user) {
          setProfile(data.user)
          setForm({
            name: data.user.name || '',
            dob: toDateKey(data.user.dob),
          })
        }
      } catch (err) {
        toast.error(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  const initialDob = toDateKey(profile?.dob)
  const hasChanges =
    form.name.trim() !== (profile?.name || '').trim() ||
    form.dob !== initialDob

  const daysToBirthday = getDaysToNextBirthday(profile?.dob)

  const handleReset = () => {
    setForm({
      name: profile?.name || '',
      dob: toDateKey(profile?.dob),
    })
    setFormError('')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')

    const cleanName = form.name.trim()
    if (!cleanName) {
      setFormError('Full name is required.')
      return
    }

    if (form.dob && form.dob > getTodayKey()) {
      setFormError('Date of birth cannot be in the future.')
      return
    }

    try {
      setSaving(true)
      const data = await patchData(API_ENDPOINTS.USERS.PROFILE, {
        name: cleanName,
        dob: form.dob || null,
      })

      if (data.user) {
        setProfile(data.user)
        setForm({
          name: data.user.name || '',
          dob: toDateKey(data.user.dob),
        })
      }

      if (data.accessToken) {
        saveTokens(data.accessToken)
        window.dispatchEvent(new Event('auth-updated'))
      }

      toast.success('Profile updated successfully')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex w-full flex-1 items-center justify-center py-4">
      <Card className="w-full max-w-2xl p-0 shadow-[0_4px_20px_rgba(17,24,39,0.05)]">
        {/* Top Title + Round Avatar & Name */}
        <div className="px-6 pt-5">
          <h1 className="text-sm font-bold text-text">Profile Data</h1>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-white shadow-xs">
                {getInitials(profile?.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-text">
                  {profile?.name || 'User'}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {profile?.email || '-'}
                </p>
              </div>
            </div>

            {daysToBirthday !== null && (
              <Badge
                variant={daysToBirthday === 0 ? 'success' : 'warning'}
                className="px-2.5 py-1"
              >
                <Cake className="h-3 w-3" />
                <span>
                  {daysToBirthday === 0
                    ? 'Happy Birthday Today!'
                    : daysToBirthday === 1
                      ? 'Birthday tomorrow'
                      : `Birthday in ${daysToBirthday} days`}
                </span>
              </Badge>
            )}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <p className="px-6 py-10 text-center text-[13px] text-text-muted">
            Loading profile...
          </p>
        ) : (
          <div className="space-y-5 px-6 pt-4 pb-6">
            {/* Editable Block (2 fields + Save inside the block) */}
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-border bg-bg/50 p-4"
            >
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Update Personal Details
              </p>

              {formError && (
                <Alert variant="danger" className="mb-3">
                  {formError}
                </Alert>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Input
                  id="profile-name"
                  label="Full Name"
                  icon={User}
                  placeholder="Enter your full name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />

                <Input
                  id="profile-dob"
                  label="Date of Birth"
                  type="date"
                  max={getTodayKey()}
                  value={form.dob}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, dob: e.target.value }))
                  }
                />
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                {hasChanges && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={saving}
                    onClick={handleReset}
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  size="sm"
                  type="submit"
                  loading={saving}
                  disabled={!hasChanges}
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Changes</span>
                </Button>
              </div>
            </form>

            {/* Plain Read-only Fields */}
            <div>
              <div className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                <Lock className="h-3 w-3" />
                <span>Account Details (Read-only)</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-text-muted" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-text-muted">Email Address</p>
                    <p className="truncate text-[13px] font-medium text-text">
                      {profile?.email || '-'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-text-muted" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-text-muted">Role</p>
                    <p className="truncate text-[13px] font-medium text-text">
                      {roleLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-text-muted" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-text-muted">Department</p>
                    <p className="truncate text-[13px] font-medium text-text">
                      {profile?.departmentname || 'Unassigned'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      profile?.isactive === false
                        ? 'text-danger'
                        : 'text-success'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-text-muted">Status</p>
                    <p
                      className={`text-[13px] font-medium ${
                        profile?.isactive === false
                          ? 'text-danger'
                          : 'text-success'
                      }`}
                    >
                      {profile?.isactive === false ? 'Inactive' : 'Active'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

export default Profile
