'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-mongo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Flame, Loader2, PhoneCall } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const { signIn, signUp, guestSignIn } = useAuth();
  const router = useRouter();
  const [guestBusy, setGuestBusy] = useState(false);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const [suPhone, setSuPhone] = useState('');
  const [suName, setSuName] = useState('');
  const [suPassword, setSuPassword] = useState('');
  const [suError, setSuError] = useState<string | null>(null);
  const [suBusy, setSuBusy] = useState(false);

  const [recPhone, setRecPhone] = useState('');
  const [recOtp, setRecOtp] = useState('');
  const [recNewPass, setRecNewPass] = useState('');
  const [recStep, setRecStep] = useState<'request' | 'verify'>('request');
  const [recMsg, setRecMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [recBusy, setRecBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    const { error } = await signIn(loginPhone, loginPassword);
    setLoginBusy(false);
    if (error) setLoginError(error);
    else router.replace('/');
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setSuBusy(true);
    setSuError(null);
    const { error } = await signUp(suPhone, suName, suPassword, 'client_manager');
    setSuBusy(false);
    if (error) setSuError(error);
    else router.replace('/');
  }

  async function handleRecover(e: React.FormEvent) {
    e.preventDefault();
    setRecBusy(true);
    setRecMsg(null);
    try {
      const payload =
        recStep === 'request'
          ? { step: 'request', phone: recPhone }
          : { step: 'verify', phone: recPhone, otp: recOtp, newPassword: recNewPass };
      const res = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecMsg({ type: 'error', text: data.error || 'Recovery request failed.' });
      } else if (recStep === 'request') {
        setRecStep('verify');
        setRecMsg({ type: 'ok', text: data.message || 'Verification code sent via SMS.' });
      } else {
        setRecMsg({ type: 'ok', text: 'Password updated. You can sign in now.' });
        setRecStep('request');
      }
    } catch {
      setRecMsg({ type: 'error', text: 'Could not reach recovery service.' });
    }
    setRecBusy(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 relative overflow-hidden px-4 py-8">
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 25%, #FACC15 0, transparent 42%), radial-gradient(circle at 80% 75%, #EAB308 0, transparent 40%)',
        }}
      />
      <Card className="w-full max-w-md relative z-10 border-zinc-800 bg-zinc-900/95 backdrop-blur text-zinc-100">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-400 text-zinc-950 shadow-lg">
            <Flame className="h-7 w-7" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">Midnight Cravings</CardTitle>
          <CardDescription className="text-zinc-400">
            AI Poster Creation Studio — sign in with your phone number
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login">
            <TabsList className="grid w-full grid-cols-3 bg-zinc-800">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
              <TabsTrigger value="recover">Recover</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4 pt-3">
                <div className="space-y-2">
                  <Label htmlFor="login-phone" className="text-zinc-300">Phone number</Label>
                  <div className="relative">
                    <PhoneCall className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                    <Input
                      id="login-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      className="pl-9 bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password" className="text-zinc-300">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Your password"
                    className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                </div>
                {loginError && (
                  <p role="alert" aria-live="polite" className="text-sm text-red-400 bg-red-950/50 border border-red-900 rounded-md px-3 py-2">
                    {loginError}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                  disabled={loginBusy}
                >
                  {loginBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
                </Button>
                {process.env.NEXT_PUBLIC_ALLOW_GUEST !== 'false' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-white"
                    disabled={guestBusy}
                    onClick={async () => {
                      setGuestBusy(true);
                      setLoginError(null);
                      const { error } = await guestSignIn();
                      setGuestBusy(false);
                      if (error) setLoginError(error);
                      else router.replace('/');
                    }}
                  >
                    {guestBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Continue as guest'}
                  </Button>
                )}
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleSignUp} className="space-y-4 pt-3">
                <div className="space-y-2">
                  <Label htmlFor="su-name" className="text-zinc-300">Full name</Label>
                  <Input
                    id="su-name"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Aarav Sharma"
                    className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                    value={suName}
                    onChange={(e) => setSuName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="su-phone" className="text-zinc-300">Phone number</Label>
                  <Input
                    id="su-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                    value={suPhone}
                    onChange={(e) => setSuPhone(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="su-password" className="text-zinc-300">Password</Label>
                  <Input
                    id="su-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                    value={suPassword}
                    onChange={(e) => setSuPassword(e.target.value)}
                    required
                    minLength={8}
                  />
                </div>
                <p className="text-xs text-zinc-400">
                  The first registered team account becomes Admin; subsequent accounts join as Client Managers.
                </p>
                {suError && (
                  <p role="alert" aria-live="polite" className="text-sm text-red-400 bg-red-950/50 border border-red-900 rounded-md px-3 py-2">
                    {suError}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                  disabled={suBusy}
                >
                  {suBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="recover">
              <form onSubmit={handleRecover} className="space-y-4 pt-3">
                <div className="space-y-2">
                  <Label htmlFor="rec-phone" className="text-zinc-300">Registered phone number</Label>
                  <Input
                    id="rec-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                    value={recPhone}
                    onChange={(e) => setRecPhone(e.target.value)}
                    required
                  />
                </div>
                {recStep === 'verify' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="rec-otp" className="text-zinc-300">6-digit SMS OTP</Label>
                      <Input
                        id="rec-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="123456"
                        className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                        value={recOtp}
                        onChange={(e) => setRecOtp(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rec-new-pass" className="text-zinc-300">New password</Label>
                      <Input
                        id="rec-new-pass"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="At least 8 characters"
                        className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-400"
                        value={recNewPass}
                        onChange={(e) => setRecNewPass(e.target.value)}
                        required
                      />
                    </div>
                  </>
                )}
                {recMsg && (
                  <p
                    role={recMsg.type === 'error' ? 'alert' : 'status'}
                    aria-live="polite"
                    className={`text-sm rounded-md px-3 py-2 border ${
                      recMsg.type === 'error'
                        ? 'text-red-400 bg-red-950/50 border-red-900'
                        : 'text-emerald-300 bg-emerald-950/50 border-emerald-900'
                    }`}
                  >
                    {recMsg.text}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
                  disabled={recBusy}
                >
                  {recBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : recStep === 'request' ? (
                    'Send OTP code'
                  ) : (
                    'Verify & reset password'
                  )}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
