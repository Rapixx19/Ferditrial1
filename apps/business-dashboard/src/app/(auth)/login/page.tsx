'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/hooks';
import { toast } from '@/lib/hooks/use-toast';
import { onboardingApi, authApi } from '@/lib/api';

// Loading spinner component
function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

// Social login button component
function SocialButton({
  provider,
  onClick,
  disabled,
}: {
  provider: 'google' | 'microsoft';
  onClick: () => void;
  disabled: boolean;
}) {
  const icons = {
    google: (
      <svg className="w-5 h-5" viewBox="0 0 24 24">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
    ),
    microsoft: (
      <svg className="w-5 h-5" viewBox="0 0 21 21">
        <rect x="1" y="1" width="9" height="9" fill="#f25022" />
        <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
        <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
        <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
      </svg>
    ),
  };

  const labels = {
    google: 'Continue with Google',
    microsoft: 'Continue with Microsoft',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {icons[provider]}
      {labels[provider]}
    </button>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/2 mx-auto mb-4" />
          <div className="h-4 bg-gray-200 rounded w-2/3 mx-auto mb-8" />
          <div className="space-y-4">
            <div className="h-12 bg-gray-200 rounded-xl" />
            <div className="h-12 bg-gray-200 rounded-xl" />
            <div className="h-12 bg-gray-200 rounded-xl" />
          </div>
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect');

  const isDemoMode =
    process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';

  useEffect(() => {
    if (isDemoMode) {
      const target = redirectPath && redirectPath !== '/login' ? redirectPath : '/dashboard';
      router.replace(target);
    }
  }, [isDemoMode, redirectPath, router]);

  const {
    login,
    verifyMfaChallenge,
    useMfaRecoveryCode: submitMfaRecoveryCode,
    mfaPending,
  } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    mfaCode: '',
    recoveryCode: '',
  });

  const navigateAfterLogin = async () => {
    // If we have a redirect path from the middleware, use it
    if (redirectPath && redirectPath !== '/login') {
      router.push(redirectPath);
      return;
    }
    // Otherwise check onboarding, then go to dashboard
    try {
      const status = await onboardingApi.getStatus();
      if (status.needsOnboarding) {
        router.push('/onboarding');
      } else {
        router.push('/dashboard');
      }
    } catch {
      router.push('/dashboard');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setEmailNotVerified(false);

    try {
      const result = await login({
        email: formData.email,
        password: formData.password,
        rememberMe,
      });
      if (!result.requiresMfa) {
        await navigateAfterLogin();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Invalid credentials';
      // Check if the error is about email not being verified
      if (
        errorMessage.toLowerCase().includes('email not verified') ||
        errorMessage.toLowerCase().includes('verification')
      ) {
        setEmailNotVerified(true);
      }
      toast.error('Login failed', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!formData.email) {
      toast.error('Email required', 'Please enter your email address.');
      return;
    }

    setIsResendingVerification(true);
    try {
      await authApi.sendVerification(formData.email);
      toast.success('Email sent', 'If an account exists, a new verification link has been sent.');
      setEmailNotVerified(false);
    } catch (error) {
      toast.error('Failed to send', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (useRecoveryCode) {
        await submitMfaRecoveryCode(formData.recoveryCode);
      } else {
        await verifyMfaChallenge(formData.mfaCode);
      }
      await navigateAfterLogin();
    } catch (error) {
      toast.error('Verification failed', error instanceof Error ? error.message : 'Invalid code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = (provider: 'google' | 'microsoft') => {
    // Get the redirect path from search params or default to dashboard
    const redirectTo = redirectPath && redirectPath !== '/login' ? redirectPath : '/dashboard';
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const oauthUrl = `${apiUrl}/api/v1/auth/oauth/${provider}?redirect=${encodeURIComponent(redirectTo)}`;
    window.location.href = oauthUrl;
  };

  // Demo mode: show loading state while redirecting
  if (isDemoMode) {
    return (
      <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 text-center">
        <Spinner className="h-8 w-8 text-primary mx-auto mb-4" />
        <p className="text-sm text-gray-600">Entering demo mode...</p>
      </div>
    );
  }

  // MFA verification screen
  if (mfaPending) {
    return (
      <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Two-Factor Authentication</h2>
          <p className="mt-2 text-sm text-gray-500">
            {useRecoveryCode
              ? 'Enter one of your recovery codes'
              : 'Enter the 6-digit code from your authenticator app'}
          </p>
        </div>

        <form onSubmit={handleMfaVerify} className="space-y-6">
          {useRecoveryCode ? (
            <div>
              <label
                htmlFor="recoveryCode"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Recovery Code
              </label>
              <input
                id="recoveryCode"
                type="text"
                required
                value={formData.recoveryCode}
                onChange={(e) => setFormData({ ...formData, recoveryCode: e.target.value })}
                placeholder="XXXX-XXXX"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="mfaCode" className="block text-sm font-medium text-gray-700 mb-2">
                Verification Code
              </label>
              <input
                id="mfaCode"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={formData.mfaCode}
                onChange={(e) =>
                  setFormData({ ...formData, mfaCode: e.target.value.replace(/\D/g, '') })
                }
                placeholder="000000"
                className="w-full px-4 py-4 border border-gray-200 rounded-xl text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Spinner className="h-5 w-5" />
                Verifying...
              </>
            ) : (
              'Verify'
            )}
          </button>

          <button
            type="button"
            onClick={() => setUseRecoveryCode(!useRecoveryCode)}
            className="w-full text-sm text-gray-500 hover:text-primary transition-colors"
          >
            {useRecoveryCode ? 'Use authenticator code instead' : 'Use a recovery code instead'}
          </button>
        </form>
      </div>
    );
  }

  // Main login form
  return (
    <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Welcome back</h2>
        <p className="mt-2 text-sm text-gray-500">Sign in to your account to continue</p>
      </div>

      {/* Social login buttons */}
      <div className="space-y-3 mb-6">
        <SocialButton
          provider="google"
          onClick={() => handleSocialLogin('google')}
          disabled={isLoading}
        />
        <SocialButton
          provider="microsoft"
          onClick={() => handleSocialLogin('microsoft')}
          disabled={isLoading}
        />
      </div>

      {/* Divider */}
      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 bg-white text-gray-500">or continue with email</span>
        </div>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="you@example.com"
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-sm text-primary hover:text-primary/80 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Enter your password"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              {showPassword ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                  />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Remember me */}
        <div className="flex items-center gap-2">
          <input
            id="remember"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary/20"
          />
          <label htmlFor="remember" className="text-sm text-gray-600">
            Remember me for 30 days
          </label>
        </div>

        {/* Email verification warning */}
        {emailNotVerified && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm">
            <p className="text-yellow-800 font-medium mb-2">Email not verified</p>
            <p className="text-yellow-700 mb-3">
              Please check your email and click the verification link to activate your account.
            </p>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isResendingVerification}
              className="text-yellow-900 font-medium hover:text-yellow-700 underline disabled:opacity-50"
            >
              {isResendingVerification ? 'Sending...' : 'Resend verification email'}
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <Spinner className="h-5 w-5" />
              Signing in...
            </>
          ) : (
            'Sign in'
          )}
        </button>

        <p className="text-center text-sm text-gray-500">
          Don't have an account?{' '}
          <Link
            href="/register"
            className="text-primary font-semibold hover:text-primary/80 transition-colors"
          >
            Sign up for free
          </Link>
        </p>
      </form>
    </div>
  );
}
