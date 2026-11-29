/**
 * Route table for the client-side router.
 *
 * Pure functions only, so the matching rules can be unit tested without a DOM.
 * The app has two real routes; anything else renders the not-found page instead
 * of silently falling back to the landing page (which hides broken links).
 */

export type RouteName = 'landing' | 'app' | 'notFound'

export type Location = {
  /** Path without query or hash, always starting with "/". */
  pathname: string
  /** Hash including "#", or "" when absent. */
  hash: string
  /** Query string including "?", or "" when absent. */
  search: string
}

/** Normalise "/App//Pools/" to "/app/pools". */
export function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0] ?? ''
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/')
  const lowercased = collapsed.toLowerCase() || '/'
  const trimmed = lowercased.replace(/(.)\/+$/, '$1')
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

export function parseLocation(input: string): Location {
  const hashIndex = input.indexOf('#')
  const hash = hashIndex === -1 ? '' : input.slice(hashIndex)
  const withoutHash = hashIndex === -1 ? input : input.slice(0, hashIndex)
  const searchIndex = withoutHash.indexOf('?')
  const search = searchIndex === -1 ? '' : withoutHash.slice(searchIndex)
  const pathname = searchIndex === -1 ? withoutHash : withoutHash.slice(0, searchIndex)

  return { pathname: normalizePathname(pathname), hash, search }
}

export function matchRoute(pathname: string): RouteName {
  switch (normalizePathname(pathname)) {
    case '/':
      return 'landing'
    case '/app':
      return 'app'
    default:
      return 'notFound'
  }
}
