import { Outlet } from 'react-router-dom';
import AdminHeader from '../components/layout/AdminHeader';
import AdminSidebar from '../components/layout/AdminSidebar';
import '../components/layout/AdminLayout.css';

/**
 * SuperAdminLayout – UI shell for super-admin pages.
 * Reuses the AdminHeader/AdminSidebar structure with a distinct className
 * so it can be styled independently via CSS.
 */
export default function SuperAdminLayout() {
  return (
    <div className="admin-shell superadmin-shell">
      <AdminHeader />
      <div className="admin-body">
        <AdminSidebar />
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
