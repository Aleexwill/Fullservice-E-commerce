export type Role = 'admin' | 'gerencia' | 'administracion' | 'comercial' | 'planner' | 'vendedor' | 'tecnico';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  gerencia: 'Gerencia',
  administracion: 'Administración',
  comercial: 'Comercial',
  planner: 'Planner',
  vendedor: 'Vendedor',
  tecnico: 'Técnico',
};

// Qué puede ver/usar cada rol en el admin
export const ROLE_PERMISSIONS: Record<Role, {
  canManageUsers: boolean;
  canManageConfig: boolean;
  canManageContent: boolean;   // cms, carousel, promos, portfolio, servicios
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManagePresupuestos: boolean;
  canAprobarPresupuestos: boolean;
  canManageLeads: boolean;
  canManageClients: boolean;
  canManageInventory: boolean;
  canViewReports: boolean;
  canViewAnalytics: boolean;
  canManageRRHH: boolean;      // legajos, sueldos y planilla (datos sensibles)
  canUseTickets: boolean;      // crear tickets de incidencias y mejoras y ver los propios (TI los gestiona con canManageConfig)
}> = {
  admin: {
    canManageUsers: true, canManageConfig: true, canManageContent: true,
    canManageProducts: true, canManageOrders: true, canManagePresupuestos: true,
    canAprobarPresupuestos: true,
    canManageLeads: true, canManageClients: true, canManageInventory: true,
    canViewReports: true, canViewAnalytics: true,
    canManageRRHH: true,
    canUseTickets: true,
  },
  gerencia: {
    canManageUsers: false, canManageConfig: false, canManageContent: false,
    canManageProducts: false, canManageOrders: false, canManagePresupuestos: true,
    canAprobarPresupuestos: true,
    canManageLeads: true, canManageClients: true, canManageInventory: false,
    canViewReports: true, canViewAnalytics: true,
    canManageRRHH: false,
    canUseTickets: true,
  },
  administracion: {
    canManageUsers: true, canManageConfig: true, canManageContent: false,
    canManageProducts: false, canManageOrders: true, canManagePresupuestos: true,
    canAprobarPresupuestos: true,
    canManageLeads: false, canManageClients: true, canManageInventory: false,
    canViewReports: true, canViewAnalytics: false,
    canManageRRHH: true,
    canUseTickets: true,
  },
  planner: {
    canManageUsers: false, canManageConfig: false, canManageContent: false,
    canManageProducts: false, canManageOrders: false, canManagePresupuestos: true,
    canAprobarPresupuestos: true,
    canManageLeads: false, canManageClients: false, canManageInventory: true,
    canViewReports: true, canViewAnalytics: false,
    canManageRRHH: false,
    canUseTickets: true,
  },
  vendedor: {
    canManageUsers: false, canManageConfig: false, canManageContent: false,
    canManageProducts: false, canManageOrders: true, canManagePresupuestos: true,
    canAprobarPresupuestos: false,
    canManageLeads: true, canManageClients: true, canManageInventory: false,
    canViewReports: true, canViewAnalytics: false,
    canManageRRHH: false,
    canUseTickets: false,
  },
  tecnico: {
    canManageUsers: false, canManageConfig: false, canManageContent: false,
    canManageProducts: false, canManageOrders: false, canManagePresupuestos: true,
    canAprobarPresupuestos: false,
    canManageLeads: false, canManageClients: false, canManageInventory: true,
    canViewReports: false, canViewAnalytics: false,
    canManageRRHH: false,
    canUseTickets: false,
  },
  comercial: {
    canManageUsers: false, canManageConfig: false, canManageContent: false,
    canManageProducts: false, canManageOrders: false, canManagePresupuestos: true,
    canAprobarPresupuestos: false,
    canManageLeads: true, canManageClients: true, canManageInventory: false,
    canViewReports: true, canViewAnalytics: false,
    canManageRRHH: false,
    canUseTickets: false,
  },
};

export function can(role: Role, permission: keyof typeof ROLE_PERMISSIONS['admin']): boolean {
  return ROLE_PERMISSIONS[role]?.[permission] ?? false;
}

type RouteRestriction = { path: string; requiredPermission: keyof typeof ROLE_PERMISSIONS['admin'] };

// Rutas admin restringidas por rol (prefijo)
export const RESTRICTED_ROUTES: RouteRestriction[] = [
  { path: '/admin/usuarios', requiredPermission: 'canManageUsers' },
  { path: '/admin/funcionarios', requiredPermission: 'canManageRRHH' },
  { path: '/admin/rrhh', requiredPermission: 'canManageRRHH' },
  { path: '/admin/ia', requiredPermission: 'canManageConfig' },
  { path: '/admin/ti/tickets', requiredPermission: 'canUseTickets' },
  { path: '/admin/ti', requiredPermission: 'canManageConfig' },
  { path: '/admin/config', requiredPermission: 'canManageConfig' },
  { path: '/admin/configuracion', requiredPermission: 'canManageConfig' },
  { path: '/admin/contenido', requiredPermission: 'canManageContent' },
  { path: '/admin/carousel', requiredPermission: 'canManageContent' },
  { path: '/admin/promos', requiredPermission: 'canManageContent' },
  { path: '/admin/trabajos', requiredPermission: 'canManageContent' },
  { path: '/admin/servicios', requiredPermission: 'canManageContent' },
  { path: '/admin/productos', requiredPermission: 'canManageProducts' },
  { path: '/admin/reportes', requiredPermission: 'canViewReports' },
  { path: '/admin/analytics', requiredPermission: 'canViewAnalytics' },
  { path: '/admin/inventario', requiredPermission: 'canManageInventory' },
  { path: '/admin/depositos', requiredPermission: 'canManageInventory' },
  { path: '/admin/leads', requiredPermission: 'canManageLeads' },
  { path: '/admin/clientes', requiredPermission: 'canManageClients' },
];

// Rutas de API restringidas por rol (prefijo o ruta exacta)
// Se aplica solo a métodos que modifican datos (no GET públicos ya filtrados en isPublicApi)
export const RESTRICTED_API_ROUTES: RouteRestriction[] = [
  { path: '/api/usuarios', requiredPermission: 'canManageUsers' },
  { path: '/api/funcionarios', requiredPermission: 'canManageRRHH' },
  { path: '/api/rrhh', requiredPermission: 'canManageRRHH' },
  { path: '/api/ia', requiredPermission: 'canManageConfig' },
  { path: '/api/ti/tickets', requiredPermission: 'canUseTickets' },
  { path: '/api/ti', requiredPermission: 'canManageConfig' },
  { path: '/api/roles', requiredPermission: 'canManageUsers' },
  { path: '/api/config', requiredPermission: 'canManageConfig' },
  { path: '/api/approval-flows', requiredPermission: 'canManageConfig' },
  { path: '/api/contenido', requiredPermission: 'canManageContent' },
  { path: '/api/carousel-slides', requiredPermission: 'canManageContent' },
  { path: '/api/promo-banners', requiredPermission: 'canManageContent' },
  { path: '/api/trabajos', requiredPermission: 'canManageContent' },
  { path: '/api/servicios-cms', requiredPermission: 'canManageContent' },
  { path: '/api/portfolio', requiredPermission: 'canManageContent' },
  { path: '/api/clientes-logo', requiredPermission: 'canManageContent' },
  { path: '/api/productos', requiredPermission: 'canManageProducts' },
  { path: '/api/materiales', requiredPermission: 'canManageInventory' },
  { path: '/api/depositos', requiredPermission: 'canManageInventory' },
  { path: '/api/tercerizados', requiredPermission: 'canManageUsers' },
  { path: '/api/leads', requiredPermission: 'canManageLeads' },
  { path: '/api/clientes', requiredPermission: 'canManageClients' },
  { path: '/api/pedidos', requiredPermission: 'canManageOrders' },
  { path: '/api/presupuestos', requiredPermission: 'canManagePresupuestos' },
  { path: '/api/seguimiento', requiredPermission: 'canManagePresupuestos' },
  { path: '/api/informes-tecnicos', requiredPermission: 'canManagePresupuestos' },
  { path: '/api/admin', requiredPermission: 'canManageConfig' },
  { path: '/api/upload', requiredPermission: 'canManageContent' },
  { path: '/api/ai', requiredPermission: 'canManagePresupuestos' },
];
