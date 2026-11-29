import { Link } from '../components/Link'
import { Logo } from '../components/Logo'

export function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-shk-300/80">Signal lost · 404</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">This carriage does not exist</h1>
        <p className="mx-auto max-w-md text-sm text-slate-400">
          The page you were looking for is not on this line. Head back to the platform or open the staking dashboard.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="btn-primary">
          Back to the site
        </Link>
        <Link to="/app" className="btn-secondary">
          Open the dashboard
        </Link>
      </div>
    </div>
  )
}
