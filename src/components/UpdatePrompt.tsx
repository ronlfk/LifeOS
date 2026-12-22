import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, WifiOff, X } from 'lucide-react';
import { Button } from '@/components/ui';

/**
 * Tells the user when a newer build is waiting, and when the app first
 * becomes usable offline. The update is applied only on their click, so a
 * reload never interrupts a form they are in the middle of filling.
 */
export function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!offlineReady && !needRefresh) return null;

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  return (
    <div
      role="status"
      className="glass animate-pop fixed bottom-5 start-5 z-[110] flex w-[min(23rem,calc(100vw-2.5rem))] items-start gap-3 rounded-2xl p-4 shadow-2xl"
      style={{ borderColor: needRefresh ? '#7641e855' : '#10b98155' }}
    >
      <span
        className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl"
        style={
          needRefresh
            ? { background: '#7641e822', color: '#a78bfa' }
            : { background: '#10b98122', color: '#10b981' }
        }
      >
        {needRefresh ? <Download size={18} /> : <WifiOff size={18} />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          {needRefresh ? 'גרסה חדשה זמינה' : 'האפליקציה מוכנה לעבודה לא מקוונת'}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          {needRefresh
            ? 'רענן כדי לקבל את העדכון האחרון.'
            : 'אפשר לפתוח אותה גם בלי חיבור לאינטרנט.'}
        </p>

        {needRefresh ? (
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => void updateServiceWorker(true)}>
              רענן עכשיו
            </Button>
            <Button size="sm" variant="ghost" onClick={close}>
              אחר כך
            </Button>
          </div>
        ) : null}
      </div>

      <button
        onClick={close}
        aria-label="סגירת ההודעה"
        className="rounded-lg p-1 text-faint transition hover:bg-surface-hover hover:text-ink"
      >
        <X size={14} />
      </button>
    </div>
  );
}
