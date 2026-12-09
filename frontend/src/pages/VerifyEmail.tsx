import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePageMeta } from '@/hooks/usePageMeta';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const VerifyEmail = () => {
  usePageMeta({ title: 'Confirm your email | MISA Zambia', path: '/verify-email', noindex: true });
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState<'working' | 'ok' | 'error'>('working');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) { setState('error'); setMessage('This link is incomplete. Open the link from the email again.'); return; }
    fetch(`${API_BASE}/auth/verify-email`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (res.ok) setState('ok');
        else { setState('error'); setMessage(body.error || 'This link could not be used.'); }
      })
      .catch(() => { setState('error'); setMessage('Could not reach the server. Please try again.'); });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="flex items-center justify-center gap-2">
            {state === 'working' && <><Loader2 className="h-5 w-5 animate-spin" />Confirming your email</>}
            {state === 'ok' && <><CheckCircle2 className="h-6 w-6 text-green-600" />Email confirmed</>}
            {state === 'error' && <><XCircle className="h-6 w-6 text-red-600" />Link not valid</>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === 'ok' && <p className="text-gray-700">Thank you. You can now sign in and submit your membership application.</p>}
          {state === 'error' && <p className="text-gray-700">{message}</p>}
          <Button asChild><Link to="/login">Go to sign in</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyEmail;
