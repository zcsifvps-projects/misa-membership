import { Toaster as Sonner } from 'sonner';
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';

type ToasterProps = React.ComponentProps<typeof Sonner>;

// The single Toaster for the whole app (mounted once in App.tsx). Cards stay neutral so the app's palette is
// untouched; only the small status icon carries colour. Per-call durations: confirmations 4s, errors 7s+.
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="bottom-right"
    closeButton
    visibleToasts={3}
    duration={4000}
    icons={{
      success: <CheckCircle2 className="h-4 w-4 text-green-600" />,
      error: <XCircle className="h-4 w-4 text-red-600" />,
      info: <Info className="h-4 w-4 text-blue-600" />,
      warning: <AlertTriangle className="h-4 w-4 text-amber-600" />,
      loading: <Loader2 className="h-4 w-4 animate-spin text-gray-500" />,
    }}
    toastOptions={{
      classNames: {
        toast: '!rounded-lg !border-gray-200 !shadow-lg',
        title: '!font-medium !text-gray-900',
        description: '!text-gray-600',
      },
    }}
    {...props}
  />
);

export { Toaster };
