import type { ReactNode } from 'react';

/** One tappable row in a <ul className="list">: name and details on the left, amounts (or ›) on the right. */
export default function ListItem({
  name,
  children,
  side = (
    <span className="chevron" aria-hidden="true">
      ›
    </span>
  ),
  onClick,
}: {
  name: ReactNode;
  children?: ReactNode;
  side?: ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" onClick={onClick}>
        <span className="main">
          <span className="name">{name}</span>
          {children}
        </span>
        {side}
      </button>
    </li>
  );
}
