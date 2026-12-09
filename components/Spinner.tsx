type Props = {
  label: string;
  onCancel?: () => void;
};

export default function Spinner({ label, onCancel }: Props) {
  return (
    <div role="status" className="animate-fade-up mt-4 flex items-center gap-3 rounded-xl border border-line-soft bg-paper/60 px-4 py-3">
      <svg className="h-5 w-5 shrink-0 animate-spin text-basil-ink" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
        <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">{label}</p>
        <p className="text-muted">This usually takes 10 to 30 seconds.</p>
      </div>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:border-ink/30"
        >
          Cancel
        </button>
      )}
    </div>
  );
}
