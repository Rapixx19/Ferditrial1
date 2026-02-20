'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
// DashboardLayout is provided by the route layout, do not import here
// import { DashboardLayout } from '@/components/layout';
import { PageWrapper } from '@/components/layout';
import { useSecurity } from '@/lib/hooks/use-security';
import { toast } from '@/lib/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRelativeTime } from '@/lib/utils';

// Password strength calculator
function calculatePasswordStrength(password: string): { strength: number; label: string; color: string } {
  let strength = 0;

  if (password.length >= 8) strength += 25;
  if (password.length >= 12) strength += 15;
  if (/[a-z]/.test(password)) strength += 15;
  if (/[A-Z]/.test(password)) strength += 15;
  if (/[0-9]/.test(password)) strength += 15;
  if (/[^a-zA-Z0-9]/.test(password)) strength += 15;

  if (strength < 40) return { strength, label: 'Weak', color: 'bg-red-500' };
  if (strength < 70) return { strength, label: 'Medium', color: 'bg-yellow-500' };
  return { strength, label: 'Strong', color: 'bg-green-500' };
}

// Skeleton components
function SecurityCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <Skeleton className="h-6 w-32 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-9 w-28" />
        </div>
      </CardHeader>
    </Card>
  );
}

function SessionsSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-8 w-16" />
        </div>
      ))}
    </div>
  );
}

function LoginHistorySkeleton() {
  return (
    <div className="space-y-2">
      <div className="flex gap-4 pb-3 border-b border-gray-200">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex gap-4 py-3">
          {Array.from({ length: 5 }).map((_, j) => (
            <Skeleton key={j} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function SecurityPage() {
  const {
    isLoading,
    isChangingPassword,
    isSettingUpMfa,
    isDisablingMfa,
    isCreatingApiKey,
    mfaStatus,
    mfaSetupData,
    recoveryCodes,
    sessions,
    loginHistory,
    apiKeys,
    changePassword,
    startMfaSetup,
    verifyAndEnableMfa,
    disableMfa,
    revokeSession,
    revokeAllSessions,
    createApiKey,
    revokeApiKey,
  } = useSecurity();

  // Modal states
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showMfaSetup, setShowMfaSetup] = useState(false);
  const [showRecoveryCodes, setShowRecoveryCodes] = useState(false);
  const [showCreateApiKey, setShowCreateApiKey] = useState(false);
  const [showDisableMfa, setShowDisableMfa] = useState(false);

  // Form states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [disableMfaCode, setDisableMfaCode] = useState('');
  const [newApiKeyName, setNewApiKeyName] = useState('');

  const passwordStrength = calculatePasswordStrength(newPassword);

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match', 'Please make sure the passwords match.');
      return;
    }

    if (passwordStrength.strength < 40) {
      toast.error('Password too weak', 'Please choose a stronger password.');
      return;
    }

    const success = await changePassword({
      currentPassword,
      newPassword,
    });

    if (success) {
      setShowChangePassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleStartMfaSetup = async () => {
    const data = await startMfaSetup();
    if (data) {
      setShowMfaSetup(true);
    }
  };

  const handleEnableMfa = async () => {
    if (mfaCode.length !== 6) {
      toast.error('Invalid code', 'Please enter a valid 6-digit code.');
      return;
    }

    const result = await verifyAndEnableMfa(mfaCode);
    if (result) {
      setShowMfaSetup(false);
      setShowRecoveryCodes(true);
      setMfaCode('');
    }
  };

  const handleDisableMfa = async () => {
    if (disableMfaCode.length !== 6) {
      toast.error('Invalid code', 'Please enter a valid 6-digit code.');
      return;
    }

    const success = await disableMfa(disableMfaCode);
    if (success) {
      setShowDisableMfa(false);
      setDisableMfaCode('');
    }
  };

  const handleCreateApiKey = async () => {
    if (!newApiKeyName.trim()) {
      toast.error('Name required', 'Please enter a name for the API key.');
      return;
    }

    const key = await createApiKey(newApiKeyName);
    if (key) {
      setShowCreateApiKey(false);
      setNewApiKeyName('');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await revokeSession(sessionId);
  };

  const handleRevokeAllSessions = async () => {
    await revokeAllSessions();
  };

  const handleRevokeApiKey = async (keyId: string) => {
    await revokeApiKey(keyId);
  };

  const handleCopyRecoveryCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      toast.success('Copied', 'Recovery codes copied to clipboard.');
    } catch {
      toast.error('Copy failed', 'Unable to copy to clipboard. Please copy manually.');
    }
  };

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
              <Link href="/settings" className="hover:text-primary">Settings</Link>
              <span>/</span>
              <span>Security</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Security Settings</h1>
            <p className="text-gray-500 mt-1">Manage your account security and access</p>
          </div>
        </div>

        {/* Password Section */}
        {isLoading ? (
          <SecurityCardSkeleton />
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>Password</CardTitle>
                  <CardDescription>Change your password to keep your account secure</CardDescription>
                </div>
                <Button
                  variant="outline"
                  onClick={() => setShowChangePassword(!showChangePassword)}
                >
                  Change Password
                </Button>
              </div>
            </CardHeader>
            {showChangePassword && (
              <CardContent>
                <div className="max-w-md space-y-4">
                  <Input
                    label="Current Password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                  />
                  <div>
                    <Input
                      label="New Password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter a new password"
                    />
                    {newPassword && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-gray-500">Password strength</span>
                          <span className={`text-xs font-medium ${
                            passwordStrength.label === 'Weak' ? 'text-red-600' :
                            passwordStrength.label === 'Medium' ? 'text-yellow-600' : 'text-green-600'
                          }`}>
                            {passwordStrength.label}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                            style={{ width: `${passwordStrength.strength}%` }}
                          />
                        </div>
                        <ul className="mt-2 text-xs text-gray-500 space-y-1">
                          <li className={newPassword.length >= 8 ? 'text-green-600' : ''}>
                            At least 8 characters
                          </li>
                          <li className={/[A-Z]/.test(newPassword) ? 'text-green-600' : ''}>
                            One uppercase letter
                          </li>
                          <li className={/[0-9]/.test(newPassword) ? 'text-green-600' : ''}>
                            One number
                          </li>
                          <li className={/[^a-zA-Z0-9]/.test(newPassword) ? 'text-green-600' : ''}>
                            One special character
                          </li>
                        </ul>
                      </div>
                    )}
                  </div>
                  <Input
                    label="Confirm New Password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your new password"
                    error={confirmPassword && newPassword !== confirmPassword ? 'Passwords do not match' : undefined}
                  />
                  <div className="flex items-center gap-2">
                    <Button onClick={handleChangePassword} isLoading={isChangingPassword}>
                      Update Password
                    </Button>
                    <Button variant="outline" onClick={() => setShowChangePassword(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>
        )}

        {/* Two-Factor Authentication */}
        {isLoading ? (
          <SecurityCardSkeleton />
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>Two-Factor Authentication</CardTitle>
                  <CardDescription>
                    {mfaStatus.enabled
                      ? 'Two-factor authentication is enabled for your account'
                      : 'Add an extra layer of security to your account'
                    }
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {mfaStatus.enabled ? (
                    <>
                      <Badge variant="success">Enabled</Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowRecoveryCodes(true)}
                      >
                        View Recovery Codes
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        onClick={() => setShowDisableMfa(true)}
                      >
                        Disable
                      </Button>
                    </>
                  ) : (
                    <Button onClick={handleStartMfaSetup} isLoading={isSettingUpMfa}>
                      Enable 2FA
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            {showMfaSetup && !mfaStatus.enabled && mfaSetupData && (
              <CardContent>
                <div className="max-w-md space-y-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-700 mb-4">
                      Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password, etc.)
                    </p>
                    {/* QR Code */}
                    <div className="w-48 h-48 bg-white border border-gray-200 rounded-lg flex items-center justify-center mx-auto mb-4 overflow-hidden">
                      {mfaSetupData.qrCodeDataUrl ? (
                        <Image
                          src={mfaSetupData.qrCodeDataUrl}
                          alt="MFA QR Code"
                          width={192}
                          height={192}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-center">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 text-gray-300 mx-auto mb-2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z" />
                          </svg>
                          <span className="text-sm text-gray-400">QR Code</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 text-center">
                      Or enter this code manually: <code className="bg-gray-200 px-2 py-0.5 rounded">{mfaSetupData.secret}</code>
                    </p>
                  </div>

                  <Input
                    label="Verification Code"
                    type="text"
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  />

                  <div className="flex items-center gap-2">
                    <Button onClick={handleEnableMfa} isLoading={isSettingUpMfa}>
                      Verify & Enable
                    </Button>
                    <Button variant="outline" onClick={() => setShowMfaSetup(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>
        )}

        {/* Active Sessions */}
        {isLoading ? (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <Skeleton className="h-6 w-32 mb-2" />
                  <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-9 w-48" />
              </div>
            </CardHeader>
            <CardContent>
              <SessionsSkeleton />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>Active Sessions</CardTitle>
                  <CardDescription>Manage your active login sessions across devices</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={handleRevokeAllSessions}
                >
                  Sign out all other sessions
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className={`flex items-center justify-between p-4 rounded-lg ${
                      session.current ? 'bg-primary/5 border border-primary/20' : 'bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gray-200 rounded-lg flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-gray-500">
                          {session.device.includes('iPhone') || session.device.includes('Android') ? (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
                          )}
                        </svg>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">{session.device}</p>
                          {session.current && (
                            <Badge variant="success" size="sm">Current</Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-500">
                          {session.location} - IP: {session.ip}
                        </p>
                        <p className="text-xs text-gray-400">
                          Last active: {session.current ? 'Now' : formatRelativeTime(session.lastActive)}
                        </p>
                      </div>
                    </div>
                    {!session.current && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => handleRevokeSession(session.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* API Keys */}
        {isLoading ? (
          <SecurityCardSkeleton />
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>API Keys</CardTitle>
                  <CardDescription>Manage API keys for programmatic access to your account</CardDescription>
                </div>
                <Button onClick={() => setShowCreateApiKey(true)}>
                  Create New Key
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {apiKeys.map((apiKey) => (
                  <div
                    key={apiKey.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{apiKey.name}</p>
                      <p className="text-sm font-mono text-gray-500">{apiKey.key}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        Created {formatRelativeTime(apiKey.createdAt)} {apiKey.lastUsed && `- Last used ${formatRelativeTime(apiKey.lastUsed)}`}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => handleRevokeApiKey(apiKey.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                ))}
                {apiKeys.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <p>No API keys created yet.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Login History */}
        {isLoading ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32 mb-2" />
              <Skeleton className="h-4 w-48" />
            </CardHeader>
            <CardContent>
              <LoginHistorySkeleton />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Login History</CardTitle>
              <CardDescription>Recent login attempts to your account</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">IP Address</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Device</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loginHistory.map((login) => (
                      <tr key={login.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-4 py-3 text-sm text-gray-700">
                          {formatRelativeTime(login.date)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500 font-mono">
                          {login.ip}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {login.location}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {login.device}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={login.status === 'success' ? 'success' : 'danger'}>
                            {login.status === 'success' ? 'Success' : 'Failed'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recovery Codes Modal */}
      <Modal
        isOpen={showRecoveryCodes}
        onClose={() => setShowRecoveryCodes(false)}
        title="Recovery Codes"
        description="Use these codes to access your account if you lose your authenticator device. Each code can only be used once."
      >
        <div className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-yellow-600 mt-0.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-yellow-800">Keep these codes safe!</p>
                <p className="text-sm text-yellow-700">
                  Store them in a secure location. If you lose access to your authenticator app and these codes, you will be locked out of your account.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {recoveryCodes.map((code, index) => (
              <div key={index} className="bg-gray-100 px-3 py-2 rounded font-mono text-sm text-center">
                {code}
              </div>
            ))}
          </div>

          <ModalFooter>
            <Button variant="outline" onClick={() => setShowRecoveryCodes(false)}>
              Close
            </Button>
            <Button onClick={handleCopyRecoveryCodes}>
              Copy All Codes
            </Button>
          </ModalFooter>
        </div>
      </Modal>

      {/* Create API Key Modal */}
      <Modal
        isOpen={showCreateApiKey}
        onClose={() => setShowCreateApiKey(false)}
        title="Create API Key"
        description="Create a new API key for programmatic access to your account."
      >
        <div className="space-y-4">
          <Input
            label="Key Name"
            placeholder="e.g., Production API Key"
            value={newApiKeyName}
            onChange={(e) => setNewApiKeyName(e.target.value)}
          />

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-700">
              Make sure to copy your new API key when it appears. You will not be able to see it again.
            </p>
          </div>

          <ModalFooter>
            <Button variant="outline" onClick={() => setShowCreateApiKey(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateApiKey} isLoading={isCreatingApiKey}>
              Create Key
            </Button>
          </ModalFooter>
        </div>
      </Modal>

      {/* Disable MFA Modal */}
      <Modal
        isOpen={showDisableMfa}
        onClose={() => setShowDisableMfa(false)}
        title="Disable Two-Factor Authentication"
        description="Enter your authenticator code to disable two-factor authentication."
      >
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-red-600 mt-0.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-red-800">Warning</p>
                <p className="text-sm text-red-700">
                  Disabling two-factor authentication will make your account less secure. Only proceed if necessary.
                </p>
              </div>
            </div>
          </div>

          <Input
            label="Verification Code"
            type="text"
            placeholder="Enter 6-digit code"
            maxLength={6}
            value={disableMfaCode}
            onChange={(e) => setDisableMfaCode(e.target.value.replace(/\D/g, ''))}
          />

          <ModalFooter>
            <Button variant="outline" onClick={() => setShowDisableMfa(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDisableMfa} isLoading={isDisablingMfa}>
              Disable 2FA
            </Button>
          </ModalFooter>
        </div>
      </Modal>
    </PageWrapper>
  );
}
