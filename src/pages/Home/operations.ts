import { useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import homeService from '../../services/home';

export function useHome() {
  const { user, workMode } = useAuth();
  const { data, loading, error, reload } = useApi(
    () => homeService.myHome(),
    [],
  );
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }, []);
  return { data, loading, error, reload, greeting, user, workMode };
}
