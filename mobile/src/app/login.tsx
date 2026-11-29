import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthScreen, AuthField, AuthLink } from '@/components/AuthScreen';
import { login, saveUser, ApiError } from '@/api';

export default function LoginScreen() {
  // Register sends people here with a "check your email" message
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const [needsVerification, setNeedsVerification] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (remember: boolean) => {
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setError('');
    setNeedsVerification(false);
    setLoading(true);
    try {
      const user = await login(username.trim(), password);
      await saveUser(user, remember);
      router.replace('/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the server.');
      // 403 = account exists but the email hasn't been verified yet
      if (e instanceof ApiError && e.status === 403) setNeedsVerification(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      heroTitle="Welcome back"
      heroText="Log in to view your garage and pick up where your last run left off."
      cardTitle="Sign in"
      cardText="Enter your details below."
      submitLabel="Sign in"
      footerLink="Sign up"
      onFooterLink={() => router.replace('/register')}
      error={error}
      notice={error ? undefined : notice}
      loading={loading}
      onSubmit={handleSubmit}
    >
      <AuthField label="Username" placeholder="Enter your username" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username" />
      <AuthField
        label="Password"
        link="Forgot password?"
        onLinkPress={() => router.push('/forgot-password')}
        placeholder="••••••••"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
      />
      {needsVerification && (
        <AuthLink label="Resend verification email" onPress={() => router.push({ pathname: '/forgot-password', params: { mode: 'verify' } })} />
      )}
    </AuthScreen>
  );
}
