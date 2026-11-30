import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { loadUser, loadUnits, User } from '@/api';

// App entry: go to Home if a user was remembered, otherwise Login
export default function Index() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    // load the saved units first so every screen starts in the right units
    loadUnits().then(() => loadUser().then(setUser));
  }, []);

  if (user === undefined) return null; // still checking storage
  return <Redirect href={user ? '/home' : '/login'} />;
}
