import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { postData } from '../../common/apiService.js'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import Input from '../../components/ui/Input.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Signup() {
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    dob: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()

    if (!name) {
      setError('Please enter your full name.')
      return
    }
    if (!EMAIL_REGEX.test(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    try {
      setLoading(true)
      await postData(API_ENDPOINTS.AUTH.SIGNUP, {
        name,
        email,
        password: form.password,
        dob: form.dob || null,
      })
      toast.success('Account created! Please sign in.')
      navigate('/login')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Briefcase className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold">Employee Portal</span>
        </div>

        <div className="relative max-w-md space-y-4">
          <h1 className="text-3xl font-bold leading-tight text-white">
            Get started with your employee account.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Create your account in seconds. New accounts are assigned the
            employee role automatically.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2.5 text-[13px] text-slate-200">
              <Users className="h-4 w-4 text-indigo-300" />
              <span>Instant onboarding with employee workspace</span>
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-slate-200">
              <ShieldCheck className="h-4 w-4 text-indigo-300" />
              <span>Passwords securely hashed on the server</span>
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-slate-200">
              <CheckCircle2 className="h-4 w-4 text-indigo-300" />
              <span>Responsive on mobile, tablet, laptop, and 4K</span>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          Employee Portal Management System
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <Briefcase className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-text">Employee Portal</span>
          </div>

          <div className="rounded-xl border border-border bg-surface p-6 shadow-[0_6px_24px_rgba(17,24,39,0.06)]">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-text">
                Create your account
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                Sign up as a new employee to get started
              </p>
            </div>

            {error && (
              <Alert variant="danger" className="mb-4">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <Input
                id="name"
                label="Full name"
                type="text"
                name="name"
                icon={User}
                placeholder="Enter your full name"
                value={form.name}
                onChange={handleChange}
                required
              />

              <Input
                id="email"
                label="Email address"
                type="email"
                name="email"
                icon={Mail}
                placeholder="name@company.com"
                value={form.email}
                onChange={handleChange}
                required
              />

              <Input
                id="password"
                label="Password"
                type="password"
                name="password"
                icon={Lock}
                placeholder="Minimum 6 characters"
                value={form.password}
                onChange={handleChange}
                required
              />

              <Input
                id="dob"
                label="Date of birth"
                type="date"
                name="dob"
                icon={Calendar}
                value={form.dob}
                onChange={handleChange}
              />

              <Button type="submit" fullWidth loading={loading} className="mt-1">
                {loading ? 'Creating account...' : 'Create account'}
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-text-muted">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-primary hover:text-primary-hover"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Signup
