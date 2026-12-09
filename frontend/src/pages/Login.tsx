import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Lock, Mail, Eye, EyeOff } from 'lucide-react';
import { memberService } from '@/services/memberService';
import { usePageMeta } from '@/hooks/usePageMeta';

const Login = () => {
  usePageMeta({ title: 'Sign in | MISA Zambia Membership Platform', path: '/login', noindex: true });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [needOtp, setNeedOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      await login(email, password, needOtp ? otp.trim() : undefined);
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const code = (err as { code?: string })?.code;
      if (code === '2FA_REQUIRED') { setNeedOtp(true); setOtp(''); return; }
      if (code === '2FA_INVALID' || code === '2FA_LOCKED') { setNeedOtp(true); setOtp(''); setError(msg); return; }
      // Account-state messages ("set up by MISA, no password yet", "too many attempts") are shown
      // as sent by the server; anything else keeps the generic wording.
      if (/no password yet|too many/i.test(msg)) setError(msg);
      else setError('Invalid email or password. Please try again.');
    }
  };

  const handleForgot = async () => {
    setError('');
    if (!email) { setError('Please enter your email address.'); return; }
    setSendingReset(true);
    await memberService.forgotPassword(email);
    setSendingReset(false);
    setResetSent(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-4 text-center">
          <div className="mx-auto w-24 h-24 flex items-center justify-center mb-2">
            <img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">Welcome Back</CardTitle>
            <CardDescription className="text-gray-600 mt-2">
              Sign in to your membership account
            </CardDescription>
          </div>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-700">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-11"
                  required
                />
              </div>
            </div>
            {mode === 'login' && (
            <div className="space-y-2">
              <Label htmlFor="password" className="text-gray-700">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            )}
            {mode === 'login' && needOtp && (
            <div className="space-y-2">
              <Label htmlFor="otp" className="text-gray-700">Two-factor code</Label>
              <Input
                id="otp"
                inputMode="text"
                autoComplete="one-time-code"
                autoFocus
                placeholder="6-digit code or recovery code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="h-11"
                required
              />
              <p className="text-xs text-gray-500">Open your authenticator app and enter the current code for MISA Zambia.</p>
            </div>
            )}
            {mode === 'login' ? (
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => { setMode('forgot'); setError(''); setResetSent(false); }} className="text-blue-600 hover:text-blue-700 font-medium">
                Forgot password?
              </button>
              <Link to="/register" className="text-blue-600 hover:text-blue-700 font-medium">
                Need an account?
              </Link>
            </div>
            ) : (
            <div className="text-sm text-gray-600">
              {resetSent
                ? 'If an account exists for that email, a password reset link has been sent. Please check your inbox.'
                : 'Enter your email address and we\'ll send you a link to reset your password.'}
            </div>
            )}
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            {mode === 'login' ? (
            <Button 
              type="submit" 
              className="w-full h-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium shadow-lg"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </Button>
            ) : (
            <>
              {!resetSent && (
                <Button type="button" onClick={handleForgot} disabled={sendingReset} className="w-full h-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium shadow-lg">
                  {sendingReset ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending...</>) : 'Send reset link'}
                </Button>
              )}
              <button type="button" onClick={() => { setMode('login'); setError(''); setResetSent(false); }} className="text-sm text-blue-600 hover:text-blue-700 font-medium">
                Back to sign in
              </button>
            </>
            )}
            <div className="text-center text-sm text-gray-600">
              Don't have an account?{' '}
              <Link to="/register" className="text-blue-600 hover:text-blue-700 font-medium">
                Create membership
              </Link>
            </div>
            <div className="text-xs text-gray-500 text-center pt-2 border-t">
              {/* <p className="font-medium mb-1">Demo Accounts:</p> */}
              {/* <p>Admin: admin@example.com</p>
              <p>Member: member@example.com</p> */}
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default Login;
