/** An inline error next to the action that failed. The message should say what happened and what to do. */
export default function ErrorNotice({ message, className = "mt-4" }: { message: string; className?: string }) {
  return (
    <p role="alert" className={`animate-expand ${className} rounded-xl border border-over/20 bg-over/5 px-4 py-3 text-sm text-over`}>
      {message}
    </p>
  );
}
