import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/users', label: 'Users', icon: 'pi pi-users' },
  { to: '/hotels', label: 'Hotels', icon: 'pi pi-building' },
  { to: '/bookings', label: 'Bookings', icon: 'pi pi-calendar' },
];

const Layout = () => {
  return (
    <div className="flex" style={{ minHeight: '100vh' }}>
      <aside
        className="flex flex-column surface-800"
        style={{ width: '220px', minHeight: '100vh', flexShrink: 0 }}
      >
        <div
          className="flex align-items-center gap-2 px-4 py-4 surface-700"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}
        >
          <i className="pi pi-hotel text-primary text-xl" />
          <span className="text-Black font-bold text-lg">HotelBook</span>
        </div>

        <nav className="flex flex-column gap-1 p-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex align-items-center gap-3 px-3 py-3 border-round no-underline text-sm font-medium transition-colors transition-duration-150 ${
                  isActive
                    ? 'surface-600 text-[#C7513A]'
                    : 'text-300 hover:surface-600 hover:text-[#C7513A]'
                }`
              }
            >
              <i className={`${item.icon} text-base`} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="flex-1 surface-ground overflow-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
