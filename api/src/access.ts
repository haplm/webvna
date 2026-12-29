/**
 * Cryptographic verification of Cloudflare Access JWT (Cf-Access-Jwt-Assertion)
 * using Web Crypto RS256 against the team's /cdn-cgi/access/certs JWKS endpoint.
 */

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

interface JwksResponse {
  keys: JwkKey[];
}

export interface AccessIdentity {
  email: string;
  sub: string;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function decodeJwtPart<T>(part: string): T {
  const text = new TextDecoder().decode(base64UrlToUint8Array(part));
  return JSON.parse(text) as T;
}

export async function verifyCloudflareAccessJwt(
  request: Request,
  teamDomain: string,
  expectedAud: string
): Promise<AccessIdentity | null> {
  const token =
    request.headers.get('Cf-Access-Jwt-Assertion') ||
    request.headers.get('cf-access-jwt-assertion');
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { kid?: string; alg?: string };
  let payload: { aud?: string[] | string; iss?: string; exp?: number; nbf?: number; email?: string; sub?: string };
  try {
    header = decodeJwtPart(parts[0]);
    payload = decodeJwtPart(parts[1]);
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp < nowSec) return null;
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 60) return null;

  const expectedIss = `https://${teamDomain}`;
  if (payload.iss !== expectedIss) return null;

  const audList = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
  if (!audList.includes(expectedAud)) return null;

  try {
    const certsRes = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`, {
      cf: { cacheTtl: 3600, cacheEverything: true },
    });
    if (!certsRes.ok) return null;
    const jwks = (await certsRes.json()) as JwksResponse;
    const jwk = jwks.keys?.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, data);
    if (!valid) return null;

    return {
      email: payload.email || 'admin',
      sub: payload.sub || '',
    };
  } catch {
    return null;
  }
}
