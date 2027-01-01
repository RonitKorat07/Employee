import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg p-4 text-center">
      <div className="max-w-xs rounded-xl border border-border bg-surface p-6 shadow-[0_6px_24px_rgba(17,24,39,0.06)]">
        <p className="text-5xl font-bold text-primary">404</p>
        <h1 className="mt-3 text-base font-bold text-text">Page not found</h1>
        <p className="mt-1 text-xs text-text-muted">
          The page you are looking for does not exist.
        </p>
        <Link to="/login" className="mt-4 inline-block">
          <Button size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to login</span>
          </Button>
        </Link>
      </div>
    </div>
  )
}

export default NotFound
