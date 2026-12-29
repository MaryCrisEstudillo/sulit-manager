import type { Nav, View } from '../nav';

const TABS = [
  { name: 'home', label: 'Home', icon: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z' },
  { name: 'products', label: 'Products', icon: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8' },
  { name: 'sales', label: 'Sales', icon: 'M4 20h16M7 16v-5M12 16V6M17 16v-8' },
  { name: 'categories', label: 'Categories', icon: 'M4 5v6l9 9 7-7-9-9H5a1 1 0 0 0-1 1zM8.5 8.5h.01' },
] as const;

export default function TabBar({ view, nav }: { view: View['name']; nav: Nav }) {
  const active = view === 'ideas' ? 'products' : view;
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.name}
          type="button"
          aria-current={active === t.name ? 'page' : undefined}
          onClick={() => view !== t.name && nav.go({ name: t.name })}
        >
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
            <path d={t.icon} />
          </svg>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
