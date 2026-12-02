export interface OtpDeliveryResult {
  sent: boolean;
  provider: string;
  error?: string;
}

/**
 * Pluggable SMS OTP delivery provider.
 * Supports Twilio via REST when SMS_PROVIDER=twilio and credentials are set.
 * Never simulates SMS delivery in production.
 */
export async function sendOtpSms(phone: string, code: string): Promise<OtpDeliveryResult> {
  const provider = (process.env.SMS_PROVIDER || 'none').toLowerCase();

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;
    if (!sid || !token || !from) {
      return {
        sent: false,
        provider: 'twilio',
        error: 'Twilio SMS credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) are incomplete.',
      };
    }

    const body = new URLSearchParams({
      To: phone,
      From: from,
      Body: `Midnight Cravings Poster Studio verification code: ${code}. Expires in 10 minutes.`,
    });
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!res.ok) {
      const txt = await res.text();
      return { sent: false, provider: 'twilio', error: `Twilio error (${res.status}): ${txt}` };
    }
    return { sent: true, provider: 'twilio' };
  }

  return {
    sent: false,
    provider: 'none',
    error: 'SMS OTP provider is not configured. Set SMS_PROVIDER=twilio and Twilio credentials in server environment variables.',
  };
}
