'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard, Package, ShoppingCart, UserCheck, FileText, Settings, LogOut,
  ChevronRight, FolderOpen, Wrench, PenSquare, BarChart3, Eye, ClipboardList,
  TrendingUp, Calculator, Layers, Megaphone, Menu, X, UserCog, Users, Inbox, History, Briefcase, CalendarClock, Banknote, SlidersHorizontal, Sparkles, Database, LifeBuoy, Server, Warehouse,
  Image as ImageIcon, Tag, Wallet, CalendarDays, ClipboardCheck, GitBranch,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { NotificationBell } from '@/components/admin/notification-bell';
import { AdminThemeProvider, AdminShell } from '@/components/admin/theme-provider';
import { ThemeToggle } from '@/components/admin/theme-toggle';
import { ToastProvider } from '@/components/admin/toast';
import { ROLE_PERMISSIONS } from '@/lib/roles';
import type { Role } from '@/lib/roles';

type Permission = keyof typeof ROLE_PERMISSIONS['admin'];
type PermissionsMap = typeof ROLE_PERMISSIONS['admin'];

interface NavItem { href: string; label: string; icon: any; exact?: boolean; badge?: number; permission?: Permission }
interface NavGroup { label: string; items: NavItem[]; permission?: Permission }

const navGroups: NavGroup[] = [
  { label: '', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true }] },
  { label: 'E-Commerce', items: [
    { href: '/admin/productos', label: 'Productos', icon: Package, permission: 'canManageProducts' },
    { href: '/admin/pedidos', label: 'Pedidos', icon: ShoppingCart, permission: 'canManageOrders' },
    { href: '/admin/descuentos', label: 'Promos', icon: Tag, permission: 'canManageProducts' },
    { href: '/admin/reportes/ecommerce', label: 'Reporte ventas', icon: TrendingUp, permission: 'canViewReports' },
  ]},
  { label: 'Servicios', items: [
    { href: '/admin/presupuestos', label: 'Presupuestos', icon: Calculator, permission: 'canManagePresupuestos' },
    { href: '/admin/presupuestos/solicitudes', label: 'Solicitudes web', icon: Inbox, permission: 'canManagePresupuestos' },
    { href: '/admin/agenda', label: 'Agenda de trabajo', icon: CalendarDays, permission: 'canManagePresupuestos' },
    { href: '/admin/informes-tecnicos', label: 'Informes técnicos', icon: ClipboardCheck, permission: 'canManagePresupuestos' },
    { href: '/admin/inventario', label: 'Lista de precios', icon: ClipboardList, permission: 'canManageInventory' },
    { href: '/admin/depositos', label: 'Depósitos e inventario', icon: Warehouse, permission: 'canManageInventory' },
    { href: '/admin/reportes/servicios', label: 'Reporte servicios', icon: BarChart3, permission: 'canViewReports' },
  ]},
  { label: 'Sitio Web', items: [
    { href: '/admin/contenido', label: 'Contenido', icon: PenSquare, permission: 'canManageContent' },
    { href: '/admin/servicios', label: 'Servicios', icon: Wrench, permission: 'canManageContent' },
    { href: '/admin/trabajos', label: 'Portfolio', icon: FolderOpen, permission: 'canManageContent' },
    { href: '/admin/carousel', label: 'Carrusel hero', icon: ImageIcon, permission: 'canManageContent' },
    { href: '/admin/clientes-logo', label: 'Logos clientes', icon: Layers, permission: 'canManageContent' },
    { href: '/admin/innovacion', label: 'Innovación', icon: TrendingUp, permission: 'canManageContent' },
    { href: '/admin/promos', label: 'Banners & Promos', icon: Megaphone, permission: 'canManageContent' },
    { href: '/admin/categorias', label: 'Categorías', icon: Tag, permission: 'canManageContent' },
  ]},
  { label: 'Clientes & CRM', items: [
    { href: '/admin/clientes', label: 'Clientes', icon: UserCheck, permission: 'canManageClients' },
    { href: '/admin/leads', label: 'Leads', icon: Inbox, permission: 'canManageLeads' },
    { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, permission: 'canViewAnalytics' },
  ]},
  { label: 'RRHH', items: [
    { href: '/admin/rrhh', label: 'Panel RRHH', icon: Briefcase, exact: true, permission: 'canManageRRHH' },
    { href: '/admin/funcionarios', label: 'Funcionarios', icon: Users, permission: 'canManageRRHH' },
    { href: '/admin/rrhh/vencimientos', label: 'Vencimientos', icon: CalendarClock, permission: 'canManageRRHH' },
    { href: '/admin/rrhh/planilla', label: 'Planilla de sueldos', icon: Banknote, permission: 'canManageRRHH' },
    { href: '/admin/rrhh/parametros', label: 'Parámetros RRHH', icon: SlidersHorizontal, permission: 'canManageRRHH' },
    { href: '/marcacion/reportes', label: 'Asistencia y marcación', icon: ClipboardCheck, permission: 'canViewReports' },
  ]},
  { label: 'TI', items: [
    { href: '/admin/ti', label: 'Panel TI', icon: Server, exact: true, permission: 'canManageConfig' },
    { href: '/admin/ti/tickets', label: 'Tickets', icon: LifeBuoy, permission: 'canUseTickets' },
    { href: '/admin/ti/base-de-datos', label: 'Base de datos', icon: Database, permission: 'canManageConfig' },
    { href: '/admin/ia', label: 'Uso de IA', icon: Sparkles, permission: 'canManageConfig' },
    { href: '/admin/config', label: 'Configuración', icon: Settings, permission: 'canManageConfig' },
  ] },
  { label: 'Sistema', items: [
    { href: '/admin/usuarios', label: 'Usuarios', icon: UserCog, permission: 'canManageUsers' },
    { href: '/admin/sistema/logs', label: 'Log de cambios', icon: History, permission: 'canManageUsers' },
    { href: '/admin/reportes', label: 'Reporte general', icon: FileText, exact: true, permission: 'canViewReports' },
    { href: '/admin/configuracion/flujo-aprobacion', label: 'Flujo de Aprobación', icon: GitBranch, permission: 'canManageConfig' },
  ]},
];

function filterNavForPermissions(perms: PermissionsMap | null): NavGroup[] {
  if (!perms) return [navGroups[0]]; // loading — show only Dashboard
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!item.permission) return true;
        return !!perms[item.permission];
      }),
    }))
    .filter((group) => group.items.length > 0);
}

function getPageLabel(pathname: string): string {
  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.exact ? pathname === item.href : pathname.startsWith(item.href)) {
        return item.label;
      }
    }
  }
  return '';
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const [pendingReceipts, setPendingReceipts] = useState(0);
  const [adminName, setAdminName] = useState('Administrador');
  const [userPerms, setUserPerms] = useState<PermissionsMap | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try { return JSON.parse(localStorage.getItem('fs-nav-collapsed') ?? '{}'); } catch { return {}; }
  });
  const toggleGroup = (label: string) => {
    setCollapsed((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      try { localStorage.setItem('fs-nav-collapsed', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  // Find the single best-matching href across all nav items (longest prefix wins)
  const bestMatch = navGroups
    .flatMap((g) => g.items)
    .filter((item) =>
      item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(item.href + '/')
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return href === bestMatch;
  };
  const pageLabel = getPageLabel(pathname);

  useEffect(() => {
    fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((d) => {
      if (d?.name || d?.username) setAdminName(d.name ?? d.username);
      if (d?.permissions) setUserPerms(d.permissions);
    }).catch(() => {});
  }, []);

  // Move focus into sidebar when it opens, return to trigger when it closes
  useEffect(() => {
    if (sidebarOpen) {
      const first = sidebarRef.current?.querySelector<HTMLElement>('a, button');
      first?.focus();
    } else {
      openBtnRef.current?.focus();
    }
  }, [sidebarOpen]);


  // Count orders with receipt_submitted for badge on Pedidos
  useEffect(() => {
    fetch('/api/pedidos?status=pending')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (!d?.orders) return;
        const count = d.orders.filter((o: any) => o.paymentStatus === 'receipt_submitted').length;
        setPendingReceipts(count);
      })
      .catch(() => {});
  }, [pathname]);

  if (pathname === '/admin/login') return <>{children}</>;

  const filteredNavGroups = filterNavForPermissions(userPerms);

  // Inject badge into Pedidos nav item
  const navGroupsWithBadges = filteredNavGroups.map((g) => ({
    ...g,
    items: g.items.map((item) =>
      item.href === '/admin/pedidos' ? { ...item, badge: pendingReceipts } : item
    ),
  }));

  const SidebarContent = () => (
    <>
      <div className="flex h-[60px] items-center justify-between border-b border-steel-900/40 pl-4 pr-12 lg:px-4">
        <Image src="/logo.png" alt="Full Service & Clean" width={130} height={44} className="object-contain" />
        <span className="badge-blue hidden text-[0.6rem] font-bold tracking-widest lg:inline-flex">ADMIN</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Navegación principal">
        {navGroupsWithBadges.map((group, gi) => {
          const isCollapsed = group.label ? !!collapsed[group.label] : false;
          // If a child is active, keep group open regardless
          const hasActive = group.items.some((item) => isActive(item.href, item.exact));
          const open = !isCollapsed || hasActive;
          return (
          <div key={gi} className={gi > 0 ? 'mt-2 border-t border-steel-900/30 pt-2' : ''}>
            {group.label && (
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                className="mb-1 flex w-full items-center justify-between rounded px-3 pt-1 pb-0.5 font-body text-[0.6rem] font-bold uppercase tracking-[0.12em] text-steel-600 transition-colors hover:text-steel-400"
              >
                {group.label}
                <ChevronRight className={cn('h-3 w-3 shrink-0 transition-transform duration-200', open ? 'rotate-90' : '')} />
              </button>
            )}
            {open && (
              <div className="space-y-px">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        'group flex items-center gap-2.5 rounded-lg px-3 py-2 font-body text-[0.8rem] transition-all duration-150',
                        active
                          ? 'bg-blue-muted/70 text-blue-bright font-semibold shadow-[inset_0_0_0_1px_rgba(45,143,204,.18)]'
                          : 'text-steel-400 hover:bg-steel-900/60 hover:text-arctic'
                      )}
                    >
                      <Icon className={cn('h-[15px] w-[15px] shrink-0 transition-colors', active ? 'text-blue-bright' : 'text-steel-500 group-hover:text-arctic')} />
                      <span className="flex-1 leading-none">{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E65C4F] px-1 text-[0.6rem] font-bold text-white">
                          {item.badge > 9 ? '9+' : item.badge}
                        </span>
                      ) : active ? (
                        <ChevronRight className="ml-auto h-3 w-3 opacity-60" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )})}
      </nav>
      <div className="border-t border-steel-900/40 p-2.5">
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-steel-900/40 px-3 py-2.5">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-muted text-blue-bright">
            <UserCog className="h-3.5 w-3.5" />
          </div>
          <p className="font-body text-caption font-medium text-arctic">{adminName}</p>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 font-body text-[0.72rem] text-steel-500 transition-colors hover:bg-steel-900 hover:text-arctic"
          >
            <Eye className="h-3.5 w-3.5" />Ver sitio
          </Link>
          <button
            type="button"
            onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/admin/login'; }}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 font-body text-[0.72rem] text-steel-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />Salir
          </button>
        </div>
      </div>
    </>
  );



  return (
    <AdminThemeProvider>
    <AdminShell>
    <ToastProvider>
    <div className="flex min-h-screen bg-carbon">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-carbon/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside id="admin-sidebar" ref={sidebarRef} aria-label="Navegación admin" className={cn(
        'fixed left-0 top-0 z-50 flex h-full w-[220px] flex-col print:hidden border-r border-steel-900/40 bg-carbon-light transition-transform duration-200',
        'lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}>
        <button
          onClick={() => setSidebarOpen(false)}
          aria-label="Cerrar menú"
          className="absolute right-2 top-2.5 rounded-md p-1.5 text-steel-500 hover:bg-steel-900 hover:text-arctic lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
        <SidebarContent />
      </aside>
      <main className="min-h-screen min-w-0 flex-1 lg:ml-[220px] print:ml-0">
        <div className="sticky top-0 z-40 flex h-[52px] print:hidden items-center gap-3 border-b border-steel-900/40 bg-carbon-light/95 px-4 backdrop-blur-sm">
          <button
            ref={openBtnRef}
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            className="rounded-md p-2 text-steel-400 hover:bg-steel-900 hover:text-arctic lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          {pageLabel && (
            <span className="hidden font-body text-body-sm font-medium text-steel-400 lg:block">
              {pageLabel}
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
          </div>
        </div>
        {children}
        {userPerms?.canUseTickets && !pathname.startsWith('/admin/ti/tickets') && (
          <Link
            href={`/admin/ti/tickets/nuevo?desde=${encodeURIComponent(pathname)}`}
            className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-steel-800 px-4 py-2 font-body text-caption text-steel-100 shadow-lg ring-1 ring-steel-600 transition-colors hover:bg-steel-700 hover:text-arctic print:hidden"
          >
            <LifeBuoy className="h-4 w-4" />¿Algo no funciona?
          </Link>
        )}
      </main>
    </div>
    </ToastProvider>
    </AdminShell>
    </AdminThemeProvider>
  );
}
