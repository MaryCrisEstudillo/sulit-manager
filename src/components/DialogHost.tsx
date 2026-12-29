import { useEffect, useRef, useState } from 'react';
import { onDialog, type DialogRequest } from '../lib/dialog';

export default function DialogHost() {
  const ref = useRef<HTMLDialogElement>(null);
  const [request, setRequest] = useState<DialogRequest | null>(null);

  useEffect(() => onDialog(setRequest), []);
  useEffect(() => {
    if (request && !ref.current?.open) ref.current?.showModal();
  }, [request]);

  if (!request) return null;
  const answer = (yes: boolean) => {
    request.resolve(yes);
    setRequest(null);
  };

  return (
    <dialog
      ref={ref}
      aria-label={request.message}
      onCancel={(e) => {
        e.preventDefault();
        answer(false);
      }}
    >
      <p>{request.message}</p>
      <div className={request.action ? 'two' : undefined}>
        <button type="button" className={request.action ? 'cancel' : 'primary block'} onClick={() => answer(false)}>
          {request.action ? 'Cancel' : 'OK'}
        </button>
        {request.action && (
          <button type="button" className="danger" onClick={() => answer(true)}>
            {request.action}
          </button>
        )}
      </div>
    </dialog>
  );
}
