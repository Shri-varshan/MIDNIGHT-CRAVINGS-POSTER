'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/app-shell';
import { useAuth } from '@/lib/auth-mongo';
import type { Profile } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, UserPlus, ShieldAlert } from 'lucide-react';

export default function UsersPage() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'client_manager' | 'admin'>('client_manager');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/users', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (profile?.role === 'admin') void load();
    else setLoading(false);
  }, [profile, load]);

  if (profile?.role !== 'admin') {
    return (
      <AppShell>
        <Card>
          <CardContent className="py-16 text-center space-y-2">
            <ShieldAlert className="h-8 w-8 text-amber-500 mx-auto" />
            <p className="font-semibold text-zinc-900">Admin access required</p>
            <p className="text-sm text-zinc-500">Only Admin accounts can manage Client Manager accounts.</p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, name, password, role }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || 'Could not create user.');
      return;
    }
    setPhone('');
    setName('');
    setPassword('');
    await load();
  }

  async function toggleActive(u: Profile) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !u.active }),
    });
    if (!res.ok) {
      const data = await res.json();
      window.alert(data.error || 'Update failed.');
      return;
    }
    await load();
  }

  return (
    <AppShell>
      <PageHeader
        title="Team Accounts"
        description="Create, activate, and deactivate Client Manager and Admin accounts."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <h2 className="font-semibold text-zinc-900 mb-4 flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> Create account
            </h2>
            <form onSubmit={createUser} className="space-y-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Phone number</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." required />
              </div>
              <div className="space-y-1">
                <Label>Initial password</Label>
                <Input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as 'admin' | 'client_manager')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="client_manager">Client Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <Button
                type="submit"
                disabled={busy}
                className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create team member'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <h2 className="font-semibold text-zinc-900 mb-4">Registered accounts</h2>
            {loading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-zinc-900">{u.name}</p>
                        <Badge variant="secondary" className="text-xs">
                          {u.role === 'admin' ? 'Admin' : 'Client Manager'}
                        </Badge>
                        {!u.active && (
                          <Badge variant="destructive" className="text-xs">Deactivated</Badge>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">{u.phone}</p>
                    </div>
                    {u.id !== profile.id && (
                      <Button
                        size="sm"
                        variant={u.active ? 'outline' : 'default'}
                        onClick={() => toggleActive(u)}
                      >
                        {u.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
