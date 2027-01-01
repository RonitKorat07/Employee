import { useEffect, useState } from 'react'
import { Cake, CalendarClock, PartyPopper, Search, Users } from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData } from '../../common/apiService.js'
import { decodeToken } from '../../common/authStorage.js'
import { ROLES } from '../../common/roles.js'
import Badge from '../../components/ui/Badge.jsx'
import Card from '../../components/ui/Card.jsx'
import Select from '../../components/ui/Select.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

const FILTER_OPTIONS = [
  { value: 'all', label: 'All users' },
  { value: 'today', label: 'Today' },
  { value: '30days', label: 'Next 30 days' },
  { value: 'month', label: 'This month' },
]

const toDateKey = (dateStr) => (dateStr ? String(dateStr).slice(0, 10) : '')

const parseLocalDate = (dateStr) => new Date(`${toDateKey(dateStr)}T00:00:00`)

const formatDate = (dateStr) => {
  const key = toDateKey(dateStr)
  if (!key) return 'Not set'
  return parseLocalDate(key).toLocaleDateString('en-US', {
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

const getDaysLeftBadge = (daysleft, istoday) => {
  if (daysleft === null || daysleft === undefined) {
    return <span className="text-xs text-text-muted">Not set</span>
  }
  if (istoday || daysleft === 0) {
    return (
      <Badge dot variant="success">
        Today
      </Badge>
    )
  }
  if (daysleft === 1) {
    return <Badge variant="warning">1 day left</Badge>
  }
  if (daysleft <= 30) {
    return <Badge variant="primary">{daysleft} days left</Badge>
  }
  return (
    <span className="font-medium text-text-secondary">{daysleft} days left</span>
  )
}

function Birthdays() {
  const currentUser = decodeToken()
  const toast = useToast()

  const [birthdays, setBirthdays] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchBirthdays = async () => {
      try {
        setLoading(true)
        const data = await getData(API_ENDPOINTS.USERS.BIRTHDAYS)
        setBirthdays(data.birthdays || [])
      } catch (err) {
        toast.error(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchBirthdays()
  }, [])

  const currentMonth = new Date().getMonth()

  const todayBirthdays = birthdays.filter(
    (person) => Boolean(person.istoday) || person.daysleft === 0,
  )

  const myBirthdayToday = todayBirthdays.find(
    (person) => Number(person.id) === Number(currentUser?.id),
  )

  const otherTodayBirthdays = todayBirthdays.filter(
    (person) => Number(person.id) !== Number(currentUser?.id),
  )

  const upcoming30Count = birthdays.filter(
    (person) =>
      person.daysleft !== null &&
      person.daysleft !== undefined &&
      person.daysleft >= 0 &&
      person.daysleft <= 30,
  ).length

  const filteredBirthdays = birthdays.filter((person) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      person.name?.toLowerCase().includes(q) ||
      person.email?.toLowerCase().includes(q) ||
      person.departmentname?.toLowerCase().includes(q) ||
      getRoleLabel(person.rolename).toLowerCase().includes(q)

    if (!matchesSearch) return false

    if (filter === 'today') {
      return Boolean(person.istoday) || person.daysleft === 0
    }
    if (filter === '30days') {
      return (
        person.daysleft !== null &&
        person.daysleft !== undefined &&
        person.daysleft >= 0 &&
        person.daysleft <= 30
      )
    }
    if (filter === 'month') {
      const key = toDateKey(person.dob)
      if (!key) return false
      return parseLocalDate(key).getMonth() === currentMonth
    }
    return true
  })

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div className="shrink-0">
        <h1 className="text-lg font-bold text-text sm:text-xl">Birthdays</h1>
        <p className="text-xs text-text-muted">
          See everyone&apos;s birthdate and how many days are left for their next birthday.
        </p>
      </div>

      {/* Small, simple personal wish card when today is the logged-in user's birthday */}
      {!loading && myBirthdayToday && (
        <Card className="flex shrink-0 items-center gap-3 border-primary-ring bg-primary-soft/50 px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white">
            <PartyPopper className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-snug">
            <p className="text-sm font-semibold text-text">
              Happy Birthday, {myBirthdayToday.name}!
            </p>
            <p className="text-xs text-text-secondary">
              Wishing you a great day and a wonderful year ahead.
            </p>
          </div>
        </Card>
      )}

      {/* Small wish card(s) for other users whose birthday is today */}
      {!loading && otherTodayBirthdays.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-2.5">
          {otherTodayBirthdays.map((person) => (
            <Card
              key={`wish-${person.id}`}
              className="inline-flex items-center gap-2.5 border-success-border bg-success-soft/70 px-3 py-2"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
                <Cake className="h-3.5 w-3.5" />
              </div>
              <div className="leading-tight">
                <p className="text-[13px] font-semibold text-text">
                  {person.name}
                </p>
                <p className="text-[11px] text-success">Happy Birthday!</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total users"
          value={birthdays.length}
          subtitle="Active team members"
          icon={Users}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Today's birthdays"
          value={todayBirthdays.length}
          subtitle={
            todayBirthdays.length === 0
              ? 'No birthdays today'
              : todayBirthdays.map((p) => p.name).join(', ')
          }
          icon={Cake}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Next 30 days"
          value={upcoming30Count}
          subtitle="Including today"
          icon={CalendarClock}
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
              placeholder="Search user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-2 pr-3 pl-9 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <Select
            value={filter}
            onChange={setFilter}
            options={FILTER_OPTIONS}
            className="w-full sm:w-40"
          />
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading birthdays...
          </div>
        ) : filteredBirthdays.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-bg text-text-muted">
              <Cake className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-[13px] font-semibold text-text">
              No users found
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Try changing your search or filter.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Birthdate</th>
                  <th className="px-4 py-2.5">Next birthday</th>
                  <th className="px-4 py-2.5">Days left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBirthdays.map((person) => {
                  const isToday =
                    Boolean(person.istoday) || person.daysleft === 0
                  const isMe = Number(person.id) === Number(currentUser?.id)
                  return (
                    <tr
                      key={person.id}
                      className={`transition ${
                        isToday ? 'bg-success-soft/50 hover:bg-success-soft/80' : 'hover:bg-bg/70'
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              isToday
                                ? 'bg-success text-white'
                                : 'bg-primary-soft text-primary'
                            }`}
                          >
                            {getInitials(person.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-medium text-text">
                              <span className="truncate">{person.name}</span>
                              {isMe && (
                                <span className="text-[11px] font-normal text-text-muted">
                                  (You)
                                </span>
                              )}
                              {isToday && (
                                <Cake className="h-3.5 w-3.5 shrink-0 text-success" />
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
                          <span className="text-text-secondary">
                            {person.departmentname}
                          </span>
                        ) : (
                          <span className="text-xs italic text-text-muted">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge variant={isRoleHr(person.rolename) ? 'primary' : 'warning'}>
                          {getRoleLabel(person.rolename)}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text-secondary">
                        {formatDate(person.dob)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                        {person.nextbirthday ? formatDate(person.nextbirthday) : '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {getDaysLeftBadge(person.daysleft, isToday)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

export default Birthdays
