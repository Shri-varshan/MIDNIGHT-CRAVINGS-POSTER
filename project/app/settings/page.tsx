'use client';

import { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/app-shell';
import { useAuth } from '@/lib/auth-mongo';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, KeyRound, Server } from 'lucide-react';

export default function SettingsPage() {
  const { profile } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    fetch('/api/ai/analyze')
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() => setAiStatus({ connected: false, error: 'Could not reach status endpoint' }));
  }, []);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    setPwMsg(null);
    const res = await fetch('/api/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    setPwBusy(false);
    if (!res.ok) setPwMsg(data.error || 'Could not update password.');
    else {
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated successfully.');
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Settings & System Status"
        description="Manage your account security and inspect connected AI & storage services."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <KeyRound className="h-4 w-4" /> Change Password
            </div>
            <p className="text-xs text-zinc-500">
              Signed in as <span className="font-medium text-zinc-800">{profile?.name}</span> ({profile?.phone})
            </p>
            <form onSubmit={changePassword} className="space-y-3">
              <div className="space-y-1">
                <Label>Current password</Label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>New password (min 8 chars)</Label>
                <Input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              {pwMsg && <p className="text-sm text-zinc-700 bg-zinc-100 rounded px-3 py-2">{pwMsg}</p>}
              <Button
                type="submit"
                disabled={pwBusy}
                className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                {pwBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Update password
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-semibold text-zinc-900">
                <Server className="h-4 w-4" /> Python FastAPI AI Service
              </span>
              <Badge variant={aiStatus?.connected ? 'default' : 'destructive'}>
                {aiStatus?.connected ? 'Connected' : 'Offline / Unconfigured'}
              </Badge>
            </div>
            {aiStatus?.connected && aiStatus.providers ? (
              <div className="text-sm space-y-2 text-zinc-600">
                <p>OCR engine: <code className="font-mono text-zinc-900">{aiStatus.providers.ocr_engine}</code></p>
                <p>Segmentation: <code className="font-mono text-zinc-900">{aiStatus.providers.segmentation_engine}</code></p>
                <p>Inpainting: <code className="font-mono text-zinc-900">{aiStatus.providers.inpainting_engine}</code></p>
                <p>Copywriting LLM: <code className="font-mono text-zinc-900">{aiStatus.providers.llm_provider}</code></p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">
                {aiStatus?.error || 'Start the FastAPI service in ai-service/ and set AI_SERVICE_URL in .env.local.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
