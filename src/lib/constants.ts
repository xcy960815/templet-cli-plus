export const NPM_REGISTRY = 'https://registry.npmmirror.com'
export const GIT_PROXY_ENV = 'TEMP_GIT_PROXY'
export const TEMPLATE_SOURCES: ReadonlyArray<{ label: string; url: string }> = [
  {
    label: 'raw.githubusercontent.com',
    url: 'https://raw.githubusercontent.com/xcy960815/template-list/master/template-list.json',
  },
  {
    label: 'cdn.jsdelivr.net',
    url: 'https://cdn.jsdelivr.net/gh/xcy960815/template-list/template-list.json',
  },
  {
    label: 'raw.staticdn.net',
    url: 'https://raw.staticdn.net/xcy960815/template-list/master/template-list.json',
  },
]
export const TEMPLATE_CACHE_TTL_MS = 10 * 60 * 1000
export const REQUEST_TIMEOUT_MS = 10_000
