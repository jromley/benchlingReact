const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const GINGERBREAD_PASSWORD_KEY = 'gingerbreadPassword'
export const GINGERBREAD_PATH = '/projects/gingerbread'

export async function gingerbreadApi(path, password, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Gingerbread-Password': password,
    },
  })
  if (!res.ok) {
    let detail = null
    try {
      detail = (await res.json()).detail
    } catch {
      // not JSON, fall through to the generic message
    }
    const error = new Error(typeof detail === 'string' ? detail : `Request failed: ${res.status}`)
    error.status = res.status
    throw error
  }
  return res.json()
}
