import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="aurora grid min-h-[70vh] place-items-center">
      <div className="relative z-10 flex flex-col items-center text-center">
        <span className="grid size-16 place-items-center rounded-2xl border border-line bg-surface-2 text-brand-400">
          <Compass size={26} />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-ink">
          Page not found
        </h1>
        <p className="mt-2 max-w-sm text-sm text-muted">
          That route does not exist in LifeOS. Everything lives behind the sidebar.
        </p>
        <Link to="/" className="mt-6">
          <Button>Back to dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
