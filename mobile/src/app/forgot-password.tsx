import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthScreen, AuthField } from '@/components/AuthScreen';
import { forgotPassword, resendVerification } from '@/api';

// Two uses, same layout as Login/Register:
//   /forgot-password              → email a password reset link
//   /forgot-password?mode=verify  → email a new verification link
// Both links open Jasmine's web pages, where the reset / verification finishes.
export default function ForgotPasswordScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const verify = mode === 'verify';

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) {
      setError('Enter your email.');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const message = verify ? await resendVerification(email.trim()) : await forgotPassword(email.trim());
      setNotice(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      heroTitle={verify ? 'Verify your email' : 'Reset your password'}
      heroText={
        verify
          ? 'We’ll send a new verification link to the email on your account.'
          : 'We’ll email you a link to choose a new password.'
      }
      cardTitle={verify ? 'Resend email' : 'Forgot password'}
      cardText="Enter the email on your account."
      submitLabel={verify ? 'Send verification email' : 'Send reset link'}
      footerLink="Back to sign in"
      onFooterLink={() => router.replace('/login')}
      error={error}
      notice={notice}
      loading={loading}
      showRemember={false}
      onSubmit={handleSubmit}
    >
      <AuthField label="Email" placeholder="Enter your email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
    </AuthScreen>
  );
}
