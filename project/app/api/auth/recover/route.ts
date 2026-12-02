import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectToDatabase } from '@/lib/mongodb';
import { Profile } from '@/lib/models';
import { hashPassword, recordActivity, verifyPassword } from '@/lib/auth-server';
import { checkRateLimit, getClientIp, normalizePhone } from '@/lib/security';
import { sendOtpSms } from '@/lib/sms';

const requestOtpSchema = z.object({
  step: z.literal('request'),
  phone: z.string().trim().min(7),
});

const verifyOtpSchema = z.object({
  step: z.literal('verify'),
  phone: z.string().trim().min(7),
  otp: z.string().trim().length(6),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`recover:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many recovery requests. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    await connectToDatabase();

    if (body?.step === 'request') {
      const parsed = requestOtpSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Valid phone number is required.' }, { status: 400 });
      }
      const phone = normalizePhone(parsed.data.phone);
      const user = await Profile.findOne({ phone, active: true });
      if (!user) {
        return NextResponse.json({ error: 'No active account found for that phone number.' }, { status: 404 });
      }

      const otp = String(crypto.randomInt(100000, 999999));
      const delivery = await sendOtpSms(phone, otp);
      if (!delivery.sent) {
        return NextResponse.json(
          {
            error: delivery.error || 'SMS provider not configured.',
            provider: delivery.provider,
          },
          { status: 503 }
        );
      }

      user.otpCodeHash = await hashPassword(otp);
      user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      return NextResponse.json({ success: true, message: 'Verification code sent via SMS.' });
    }

    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification input.' },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const user = await Profile.findOne({ phone, active: true });
    if (!user || !user.otpCodeHash || !user.otpExpiresAt) {
      return NextResponse.json({ error: 'No active OTP request found.' }, { status: 400 });
    }
    if (new Date(user.otpExpiresAt) < new Date()) {
      return NextResponse.json({ error: 'Verification code expired.' }, { status: 400 });
    }

    const validOtp = await verifyPassword(parsed.data.otp, user.otpCodeHash);
    if (!validOtp) {
      return NextResponse.json({ error: 'Incorrect verification code.' }, { status: 400 });
    }

    user.passwordHash = await hashPassword(parsed.data.newPassword);
    user.passwordUpdatedAt = new Date();
    user.otpCodeHash = undefined;
    user.otpExpiresAt = undefined;
    await user.save();

    await recordActivity({
      userId: String(user._id),
      userRole: user.role,
      action: 'recovered password via OTP',
      entityType: 'account',
      entityId: String(user._id),
      entityName: user.name,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Password recovery failed.' },
      { status: 500 }
    );
  }
}
