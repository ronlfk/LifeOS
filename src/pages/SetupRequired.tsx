import { Copy, ExternalLink, Flame } from 'lucide-react';
import { missingFirebaseKeys } from '@/lib/firebase';
import { Button, Card } from '@/components/ui';
import { useToast } from '@/context/ToastContext';

const ENV_TEMPLATE = `VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_OWNER_EMAIL=`;

const STEPS = [
  {
    title: 'Create a Firebase project',
    body: 'Open the Firebase console and create a project (or pick an existing one).',
  },
  {
    title: 'Register a Web app',
    body: 'Project settings - Your apps - Web. Firebase then shows a config object with the six values below.',
  },
  {
    title: 'Enable sign-in',
    body: 'Authentication - Sign-in method: enable Email/Password. Add your dev host (localhost) to the authorised domains.',
  },
  {
    title: 'Create Cloud Firestore',
    body: 'Build - Firestore Database - Create database. Then deploy the rules from firestore.rules in this project.',
  },
  {
    title: 'Fill in .env.local',
    body: 'Copy .env.example to .env.local in the project root, paste your values, set VITE_OWNER_EMAIL to the address this dashboard signs in as, and restart the dev server.',
  },
];

export default function SetupRequired() {
  const toast = useToast();

  return (
    <div className="aurora min-h-screen bg-bg px-4 py-12">
      <div className="relative z-10 mx-auto max-w-3xl">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] text-white shadow-xl">
            <Flame size={20} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Connect LifeOS to Firebase
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              The app is fully built - it just needs your own Firebase project to store data in.
            </p>
          </div>
        </div>

        <Card className="mb-5">
          <ol className="flex flex-col gap-5">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-xs font-bold text-brand-300">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{step.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer noopener">
              <Button icon={<ExternalLink size={16} />}>Open Firebase console</Button>
            </a>
            <Button
              variant="secondary"
              icon={<Copy size={16} />}
              onClick={() => {
                void navigator.clipboard
                  .writeText(ENV_TEMPLATE)
                  .then(() => toast.success('Copied', 'Paste it into .env.local'))
                  .catch(() => toast.error('Could not copy', 'Copy the block manually.'));
              }}
            >
              Copy .env template
            </Button>
          </div>
        </Card>

        <Card>
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">
            Environment variables
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface-2 p-4 text-[12.5px] leading-relaxed text-ink">
            {ENV_TEMPLATE}
          </pre>
          {missingFirebaseKeys.length > 0 ? (
            <p className="mt-3 text-xs text-muted">
              Currently missing:{' '}
              <span className="font-semibold text-amber-ok">{missingFirebaseKeys.join(', ')}</span>
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
