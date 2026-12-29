import type { ReactNode } from 'react';
import Header from './Header';

/** Shown in place of a page that has nothing to show, such as a deleted record. */
export default function Missing({
  title,
  text,
  onBack,
  children,
}: {
  title?: string;
  text: string;
  onBack: () => void;
  children?: ReactNode;
}) {
  return (
    <>
      <Header title={title} back="Back" onBack={onBack} />
      <p className="empty">{text}</p>
      {children}
    </>
  );
}
