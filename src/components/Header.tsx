import type { ReactNode } from 'react';

/** Sub-page header: ‹ Back · Title · action */
export default function Header({
  title,
  back,
  onBack,
  children,
}: {
  title?: string;
  back: string;
  onBack: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="bar sub">
      <button type="button" className="link" onClick={onBack}>
        ‹ {back}
      </button>
      {title && <h1>{title}</h1>}
      {title && (children ?? <span />)}
    </header>
  );
}
