/* In-app confirm and message boxes (shown by components/DialogHost). */

export interface DialogRequest {
  message: string;
  /** Text of the red button. Missing = just a message with OK. */
  action?: string;
  resolve: (yes: boolean) => void;
}

type Listener = (request: DialogRequest) => void;
let listener: Listener | null = null;

export function onDialog(next: Listener) {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

const open = (message: string, action?: string) =>
  new Promise<boolean>((resolve) => {
    if (listener) listener({ message, action, resolve });
    else resolve(false);
  });

/** "Delete this?" → true when the red button is tapped. */
export const ask = (message: string, action = 'Delete') => open(message, action);

/** Ask first. If yes, delete, then do `done` (usually leaving the page). */
export async function askToDelete(message: string, remove: () => Promise<unknown>, done: () => void) {
  if (!(await ask(message))) return;
  await remove();
  done();
}

export const tell = (message: string) => open(message);
