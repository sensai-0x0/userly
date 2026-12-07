import { useEffect, useId, useRef } from 'react';

export function LoadingModal({ label }: { label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} className="loading-modal" aria-labelledby={heading}>
      <span className="loading-ring" aria-hidden="true" />
      <h2 id={heading} role="status">{label}</h2>
    </dialog>
  );
}
