import { createHmac, timingSafeEqual } from 'node:crypto'

export const authCookieName = 'JWT_TOKEN'
const tokenLifetimeSeconds = 7 * 24 * 60 * 60
const tokenLifetimeMilliseconds = tokenLifetimeSeconds * 1000

class InvalidAuthTokenError extends Error {}

function getSecret() {
  const secret = process.env.JWT_TOKEN
  if (!secret) {
    throw new Error('JWT_TOKEN is not set in the environment')
  }

  return secret
}

function encodeJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function decodeSegment(segment) {
  if (!/^[\w-]+$/.test(segment)) {
    throw new InvalidAuthTokenError('Malformed token')
  }

  const decoded = Buffer.from(segment, 'base64url')
  if (decoded.toString('base64url') !== segment) {
    throw new InvalidAuthTokenError('Malformed token')
  }

  return decoded
}

function decodeJson(segment) {
  try {
    const value = JSON.parse(decodeSegment(segment).toString('utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new InvalidAuthTokenError('Malformed token')
    }

    return value
  } catch (error) {
    if (error instanceof InvalidAuthTokenError) throw error
    throw new InvalidAuthTokenError('Malformed token')
  }
}

function sign(data) {
  return createHmac('sha256', getSecret()).update(data).digest('base64url')
}

export function createAuthToken(userId) {
  const now = Math.floor(Date.now() / 1000)
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' })
  const payload = encodeJson({
    sub: userId.toString(),
    iat: now,
    exp: now + tokenLifetimeSeconds,
  })
  const data = `${header}.${payload}`

  return `${data}.${sign(data)}`
}

export function verifyAuthToken(token) {
  if (typeof token !== 'string') {
    throw new InvalidAuthTokenError('Malformed token')
  }

  const parts = token.split('.')
  if (parts.length !== 3) {
    throw new InvalidAuthTokenError('Malformed token')
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts
  const header = decodeJson(encodedHeader)
  const payload = decodeJson(encodedPayload)
  const signature = decodeSegment(encodedSignature)
  const expectedSignature = Buffer.from(sign(`${encodedHeader}.${encodedPayload}`), 'base64url')

  if (
    header.alg !== 'HS256' ||
    header.typ !== 'JWT' ||
    signature.length !== expectedSignature.length ||
    !timingSafeEqual(signature, expectedSignature) ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    !Number.isInteger(payload.exp) ||
    payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new InvalidAuthTokenError('Invalid or expired token')
  }

  return { userId: payload.sub }
}

export function setAuthCookie(res, token) {
  res.cookie(authCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: tokenLifetimeMilliseconds,
    path: '/',
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(authCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })
}

export { InvalidAuthTokenError }
