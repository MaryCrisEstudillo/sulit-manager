import { useState } from 'react';

/** Name box and button, for adding and renaming a category. Shows why a name can't be used. */
export default function CategoryNameForm({
  label,
  button,
  placeholder,
  initial = '',
  autoFocus,
  onSave,
}: {
  label: string;
  button: string;
  placeholder?: string;
  initial?: string;
  autoFocus?: boolean;
  onSave: (name: string) => Promise<unknown>;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await onSave(name);
      setName(initial);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <form className="add-row" onSubmit={onSubmit}>
        <input
          aria-label={label}
          placeholder={placeholder}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          autoFocus={autoFocus}
        />
        <button type="submit" className="primary">
          {button}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </>
  );
}
