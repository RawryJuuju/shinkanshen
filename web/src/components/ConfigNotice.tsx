import { deploymentIssues } from '../contracts'
import { envIssues } from '../config/env'

/**
 * Surfaces configuration problems (bad RPC override, malformed deployment entry)
 * instead of hiding them: a silent fallback to a public RPC is hard to debug
 * from a deployed dashboard.
 */
export function ConfigNotice() {
  const issues = [...envIssues.map((issue) => `${issue.variable} ${issue.message} (got "${issue.value}")`), ...deploymentIssues]
  if (issues.length === 0) return null

  return (
    <div className="border-b border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs text-amber-100" role="alert">
      <details>
        <summary className="cursor-pointer font-semibold">
          {issues.length} configuration {issues.length === 1 ? 'issue' : 'issues'} detected
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-mono">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}
