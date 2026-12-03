import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import { connectToDatabase } from './mongodb';
import { Activity, Profile, UserSession } from './models';
import { getDevStore, isLocalDevNoDb, newDevId } from './dev-store';
import type { UserRole } from './types';

const COOKIE_NAME = 'mc_session';

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (value) return new TextEncoder().encode(value);
  if (isLocalDevNoDb()) {
    return new TextEncoder().encode(getDevStore().jwtSecret);
  }
  throw new Error('SESSION_SECRET is not configured.');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(
  profileId: string,
  meta?: { userAgent?: string; ip?: string },
  claims?: { phone?: string; name?: string; role?: UserRole; isGuest?: boolean }
): Promise<string> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const token = await new SignJWT({
    sub: profileId,
    jti,
    ...(claims?.phone ? { phone: claims.phone } : {}),
    ...(claims?.name ? { name: claims.name } : {}),
    ...(claims?.role ? { role: claims.role } : {}),
    ...(claims?.isGuest !== undefined ? { isGuest: claims.isGuest } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret());

  if (isLocalDevNoDb()) {
    getDevStore().sessions.set(jti, {
      tokenId: jti,
      userId: profileId,
      expiresAt: expiresAt.getTime(),
      revokedAt: null,
    });
  } else {
    await UserSession.create({
      tokenId: jti,
      userId: profileId,
      userAgent: meta?.userAgent || 'unknown',
      ip: meta?.ip || 'local',
      expiresAt,
    }).catch(() => {});
  }

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return jti;
}

export async function clearSession() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret());
      if (typeof payload.jti === 'string') {
        if (isLocalDevNoDb()) {
          const sess = getDevStore().sessions.get(payload.jti);
          if (sess) sess.revokedAt = Date.now();
        } else {
          await connectToDatabase();
          await UserSession.updateOne({ tokenId: payload.jti }, { revokedAt: new Date() });
        }
      }
    } catch {
      // ignore invalid token during logout
    }
  }
  cookies().set(COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export async function getSessionPayload(): Promise<{
  profileId: string;
  jti: string | null;
  phone?: string;
  name?: string;
  role?: UserRole;
  isGuest?: boolean;
} | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.sub !== 'string') return null;
    return {
      profileId: payload.sub,
      jti: typeof payload.jti === 'string' ? payload.jti : null,
      phone: typeof payload.phone === 'string' ? payload.phone : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      role: payload.role === 'admin' || payload.role === 'client_manager' ? payload.role : undefined,
      isGuest: typeof payload.isGuest === 'boolean' ? payload.isGuest : undefined,
    };
  } catch {
    return null;
  }
}

export async function getSessionProfileId(): Promise<string | null> {
  const parsed = await getSessionPayload();
  return parsed?.profileId ?? null;
}

export interface AuthenticatedContext {
  profile: {
    id: string;
    phone: string;
    name: string;
    role: UserRole;
    active: boolean;
  };
}

export async function requireAuth(): Promise<
  { ok: true; ctx: AuthenticatedContext } | { ok: false; response: NextResponse }
> {
  const parsed = await getSessionPayload();
  if (!parsed) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  if (isLocalDevNoDb()) {
    const store = getDevStore();
    if (parsed.jti) {
      const sess = store.sessions.get(parsed.jti);
      if (sess && (sess.revokedAt || sess.expiresAt < Date.now())) {
        return { ok: false, response: NextResponse.json({ error: 'Session expired' }, { status: 401 }) };
      }
    }
    let doc = store.profiles.find((p) => p._id === parsed.profileId && p.active);
    if (!doc && parsed.phone) {
      doc = store.profiles.find((p) => p.phone === parsed.phone && p.active);
    }
    if (!doc && parsed.name && parsed.role) {
      // Rehydrate signed JWT user (e.g. guest or account across dev server restart / Vercel cold start)
      doc = {
        _id: parsed.profileId,
        phone: parsed.phone || `session-${parsed.profileId.slice(0, 8)}`,
        name: parsed.name,
        passwordHash: '',
        role: parsed.role,
        active: true,
        isGuest: Boolean(parsed.isGuest),
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      store.profiles.push(doc);
    }
    if (!doc) {
      return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }
    return {
      ok: true,
      ctx: {
        profile: {
          id: doc._id,
          phone: doc.phone,
          name: doc.name,
          role: doc.role,
          active: doc.active,
        },
      },
    };
  }

  try {
    await connectToDatabase();
    if (parsed.jti) {
      const session = await UserSession.findOne({ tokenId: parsed.jti }).lean();
      if (session && (session.revokedAt || new Date(session.expiresAt) < new Date())) {
        return { ok: false, response: NextResponse.json({ error: 'Session expired' }, { status: 401 }) };
      }
    }

    const doc = await Profile.findOne({ _id: parsed.profileId, active: true }).select('phone name role active');
    if (!doc) {
      return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }

    return {
      ok: true,
      ctx: {
        profile: {
          id: String(doc._id),
          phone: doc.phone,
          name: doc.name,
          role: doc.role as UserRole,
          active: doc.active,
        },
      },
    };
  } catch (error) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: error instanceof Error ? error.message : 'Authentication service error' },
        { status: 500 }
      ),
    };
  }
}

export async function requireAdmin(): Promise<
  { ok: true; ctx: AuthenticatedContext } | { ok: false; response: NextResponse }
> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (auth.ctx.profile.role !== 'admin') {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Admin permission required.' }, { status: 403 }),
    };
  }
  return auth;
}

export async function recordActivity(params: {
  userId: string;
  userRole?: UserRole;
  action: string;
  entityType: string;
  entityId?: string | null;
  entityName?: string;
  details?: string;
  metadata?: Record<string, unknown>;
}) {
  if (isLocalDevNoDb()) {
    const store = getDevStore();
    const user = store.profiles.find((p) => p._id === params.userId);
    store.activities.unshift({
      _id: newDevId(),
      userId: user ? { _id: user._id, name: user.name, role: user.role } : { _id: params.userId, name: 'Team' },
      userRole: params.userRole || user?.role,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      entityName: params.entityName ?? '',
      details: params.details ?? '',
      metadata: params.metadata ?? {},
      createdAt: new Date().toISOString(),
    });
    if (store.activities.length > 200) store.activities.length = 200;
    return;
  }

  await Activity.create({
    userId: params.userId,
    userRole: params.userRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId ?? null,
    entityName: params.entityName ?? '',
    details: params.details ?? '',
    metadata: params.metadata ?? {},
  }).catch(() => {});
}
