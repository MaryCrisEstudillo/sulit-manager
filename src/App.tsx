import { useEffect } from 'react';
import DialogHost from './components/DialogHost';
import TabBar from './components/TabBar';
import { useNav, type Nav, type View } from './nav';
import CategoriesPage from './pages/CategoriesPage';
import CategoryPage from './pages/CategoryPage';
import DamageFormPage from './pages/DamageFormPage';
import ExpenseFormPage from './pages/ExpenseFormPage';
import ExpensesPage from './pages/ExpensesPage';
import HomePage from './pages/HomePage';
import IdeaFormPage from './pages/IdeaFormPage';
import IdeasPage from './pages/IdeasPage';
import MonthsPage from './pages/MonthsPage';
import ProductFormPage from './pages/ProductFormPage';
import ProductPage from './pages/ProductPage';
import ProductsPage from './pages/ProductsPage';
import SaleFormPage from './pages/SaleFormPage';
import SalesPage from './pages/SalesPage';

export default function App() {
  const [view, nav] = useNav();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const isTab = ['home', 'products', 'ideas', 'sales', 'categories'].includes(view.name);
  return (
    <>
      <div className={isTab ? 'app with-tabs' : 'app'}>{page(view, nav)}</div>
      {isTab && <TabBar view={view.name} nav={nav} />}
      <DialogHost />
    </>
  );
}

function page(view: View, nav: Nav) {
  switch (view.name) {
    case 'home':
      return <HomePage nav={nav} />;
    case 'products':
      return <ProductsPage nav={nav} />;
    case 'product':
      return <ProductPage key={view.id} id={view.id} nav={nav} />;
    case 'productForm':
      return (
        <ProductFormPage
          key={view.id ?? 'new'}
          id={view.id}
          categoryId={view.categoryId}
          ideaId={view.ideaId}
          nav={nav}
        />
      );
    case 'ideas':
      return <IdeasPage nav={nav} />;
    case 'ideaForm':
      return <IdeaFormPage key={view.id ?? 'new'} id={view.id} nav={nav} />;
    case 'sales':
      return <SalesPage month={view.month} nav={nav} />;
    case 'saleForm':
      return <SaleFormPage key={view.id ?? 'new'} id={view.id} productId={view.productId} nav={nav} />;
    case 'months':
      return <MonthsPage nav={nav} />;
    case 'expenses':
      return <ExpensesPage month={view.month} nav={nav} />;
    case 'expenseForm':
      return <ExpenseFormPage key={view.id ?? 'new'} id={view.id} nav={nav} />;
    case 'damageForm':
      return <DamageFormPage key={view.id ?? 'new'} id={view.id} productId={view.productId} nav={nav} />;
    case 'categories':
      return <CategoriesPage nav={nav} />;
    case 'category':
      return <CategoryPage key={view.id} id={view.id} nav={nav} />;
  }
}
