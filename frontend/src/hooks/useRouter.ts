import { useCallback, useEffect, useState } from 'react';

function getCurrentFullLocation(): string {
  return `${window.location.pathname || '/'}${window.location.search || ''}`;
}

export function useRouter() {
  const [location, setLocation] = useState<string>(getCurrentFullLocation);

  useEffect(() => {
    const handlePopState = () => {
      setLocation(getCurrentFullLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === getCurrentFullLocation()) {
      return;
    }
    window.history.pushState({}, '', to);
    setLocation(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const [pathname, searchPart] = location.split('?');
  return {
    pathname: pathname || '/',
    search: searchPart ? `?${searchPart}` : '',
    navigate,
  };
}
