import { describe, expect, it } from 'vitest'

import { matchRoute, normalizePathname, parseLocation } from './routes'

describe('normalizePathname', () => {
  it('collapses slashes, casing and trailing separators', () => {
    expect(normalizePathname('/App//Pools/')).toBe('/app/pools')
    expect(normalizePathname('/app/')).toBe('/app')
    expect(normalizePathname('/app/?tab=stake')).toBe('/app')
  })

  it('always returns a rooted path', () => {
    expect(normalizePathname('/')).toBe('/')
    expect(normalizePathname('')).toBe('/')
    expect(normalizePathname('app')).toBe('/app')
  })
})

describe('parseLocation', () => {
  it('splits pathname, search and hash', () => {
    expect(parseLocation('/app#pools')).toEqual({ pathname: '/app', hash: '#pools', search: '' })
    expect(parseLocation('/?a=1#x')).toEqual({ pathname: '/', hash: '#x', search: '?a=1' })
    expect(parseLocation('/')).toEqual({ pathname: '/', hash: '', search: '' })
  })
})

describe('matchRoute', () => {
  it('matches the two real routes', () => {
    expect(matchRoute('/')).toBe('landing')
    expect(matchRoute('/app')).toBe('app')
    expect(matchRoute('/APP/')).toBe('app')
  })

  it('reports unknown paths instead of falling back to the landing page', () => {
    expect(matchRoute('/nope')).toBe('notFound')
    expect(matchRoute('/app/pools')).toBe('notFound')
    expect(matchRoute('/index.html')).toBe('notFound')
  })
})
