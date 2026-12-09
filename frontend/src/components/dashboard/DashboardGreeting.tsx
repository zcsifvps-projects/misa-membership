import { useEffect, useState } from 'react';

const greetingFor = (date: Date) => {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

interface DashboardGreetingProps {
  /** First name from the authenticated profile. When missing, only the greeting is shown. */
  firstName?: string | null;
}

/** Compact greeting shown above both overviews, based on the viewer's local time. */
export const DashboardGreeting = ({ firstName }: DashboardGreetingProps) => {
  const [now, setNow] = useState(() => new Date());
  // Keep the greeting right if the dashboard stays open across noon or evening.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const name = (firstName || '').trim();
  return (
    <header className="min-w-0">
      <h1 className="break-words text-2xl font-semibold leading-tight tracking-[-0.02em] text-misa-ink">
        {greetingFor(now)}{name ? `, ${name}` : ''}
      </h1>
      <p className="mt-1 text-sm tracking-[0.005em] text-misa-muted">{"Here's what's happening with your workspace today."}</p>
    </header>
  );
};
