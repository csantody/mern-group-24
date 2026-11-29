import { useState } from 'react';
import { router } from 'expo-router';
import { AuthScreen, AuthField, AuthLink } from '@/components/AuthScreen';
import { register, ApiError } from '@/api';

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailFailed, setEmailFailed] = useState(false); // account made, but the verification email didn't send

  const handleSubmit = async () => {
    if (!firstName.trim() || !lastName.trim() || !username.trim() || !email.trim() || !password) {
      setError('All fields are required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const message = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        login: username.trim(),
        email: email.trim(),
        password,
      });
      // New accounts must verify their email first, so go to Login with the server's message
      router.replace({ pathname: '/login', params: { notice: message } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the server.');
      // 503 = the account was created but the email didn't go out
      setEmailFailed(e instanceof ApiError && e.status === 503);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      heroTitle="Create an account"
      heroText="Sign up to start logging runs and tracking your car’s performance with Accelly."
      cardTitle="Sign up"
      cardText="Create your account details below."
      submitLabel="Create account"
      footerLink="Log in"
      onFooterLink={() => router.replace('/login')}
      error={error}
      loading={loading}
      showRemember={false}
      onSubmit={handleSubmit}
    >
      <AuthField label="First name" placeholder="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <AuthField label="Last name" placeholder="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
      <AuthField label="Username" placeholder="Choose a username" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username-new" />
      <AuthField label="Email" placeholder="Enter your email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <AuthField label="Create password" link="8+ characters" placeholder="••••••••" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password-new" />
      {emailFailed && (
        <AuthLink label="Resend verification email" onPress={() => router.push({ pathname: '/forgot-password', params: { mode: 'verify' } })} />
      )}
    </AuthScreen>
  );
}
