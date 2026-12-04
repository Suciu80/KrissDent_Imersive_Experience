export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  VENUE_ADMIN: "VENUE_ADMIN",
  STAFF: "STAFF",
} as const;

export type RoleKey = (typeof ROLES)[keyof typeof ROLES];
export type VenueRoleKey = typeof ROLES.VENUE_ADMIN | typeof ROLES.STAFF;

export const ROLE_SCOPE = {
  SUPER_ADMIN: "PLATFORM",
  VENUE_ADMIN: "VENUE",
  STAFF: "VENUE",
} as const;

export const PERMISSIONS = {
  VENUES_MANAGE: "platform.venues.manage",
  AUDIT_READ: "platform.audit.read",
  GRANT_SUPER_ADMIN: "platform.roles.grant_super_admin",
  REVOKE_SUPER_ADMIN: "platform.roles.revoke_super_admin",
  PRODUCTS_MANAGE: "venue.products.manage",
  PRICES_MANAGE: "venue.prices.manage",
  PROMOTIONS_MANAGE: "venue.promotions.manage",
  EVENTS_MANAGE: "venue.events.manage",
  CONTENT_MANAGE: "venue.content.manage",
  MEDIA_MANAGE: "venue.media.manage",
  TRANSLATIONS_MANAGE: "venue.translations.manage",
  ADMINISTRATORS_INVITE: "venue.administrators.invite",
  ADMINISTRATORS_REVOKE: "venue.administrators.revoke",
  TABLES_MANAGE: "venue.tables.manage",
  LUCKY_WHEEL_MANAGE: "venue.lucky_wheel.manage",
  STAFF_MANAGE: "venue.staff.manage",
  STAFF_INVITE: "venue.staff.invite",
  STAFF_ACCESS: "staff.access",
  TABLES_READ: "staff.tables.read",
  WAITER_CALLS_READ: "staff.waiter_calls.read",
  WAITER_CALLS_ACKNOWLEDGE: "staff.waiter_calls.acknowledge",
  NOTIFICATIONS_MANAGE: "staff.notifications.manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const VENUE_CONTENT: readonly Permission[] = [
  PERMISSIONS.PRODUCTS_MANAGE,
  PERMISSIONS.PRICES_MANAGE,
  PERMISSIONS.PROMOTIONS_MANAGE,
  PERMISSIONS.EVENTS_MANAGE,
  PERMISSIONS.CONTENT_MANAGE,
  PERMISSIONS.MEDIA_MANAGE,
  PERMISSIONS.TRANSLATIONS_MANAGE,
  PERMISSIONS.TABLES_MANAGE,
  PERMISSIONS.LUCKY_WHEEL_MANAGE,
];

const STAFF_INTERFACE: readonly Permission[] = [
  PERMISSIONS.STAFF_ACCESS,
  PERMISSIONS.TABLES_READ,
  PERMISSIONS.WAITER_CALLS_READ,
  PERMISSIONS.WAITER_CALLS_ACKNOWLEDGE,
  PERMISSIONS.NOTIFICATIONS_MANAGE,
];

/** Granted to a venue administrator only when that membership has canManageStaff. */
export const VENUE_ADMIN_STAFF_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.STAFF_MANAGE,
  PERMISSIONS.STAFF_INVITE,
];

const PLATFORM: readonly Permission[] = [
  PERMISSIONS.VENUES_MANAGE,
  PERMISSIONS.AUDIT_READ,
  PERMISSIONS.GRANT_SUPER_ADMIN,
  PERMISSIONS.REVOKE_SUPER_ADMIN,
];

const ADMINISTRATOR_CONTROL: readonly Permission[] = [
  PERMISSIONS.ADMINISTRATORS_INVITE,
  PERMISSIONS.ADMINISTRATORS_REVOKE,
];

export const BASELINE_ROLE_PERMISSIONS: Record<RoleKey, readonly Permission[]> = {
  SUPER_ADMIN: [
    ...PLATFORM,
    ...VENUE_CONTENT,
    ...ADMINISTRATOR_CONTROL,
    ...VENUE_ADMIN_STAFF_PERMISSIONS,
    ...STAFF_INTERFACE,
  ],
  VENUE_ADMIN: [...VENUE_CONTENT],
  STAFF: [...STAFF_INTERFACE],
};

export const PLATFORM_PERMISSIONS: ReadonlySet<Permission> = new Set(PLATFORM);

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  [PERMISSIONS.VENUES_MANAGE]: "Create and update venues for this deployment",
  [PERMISSIONS.AUDIT_READ]: "Read the administrative audit log",
  [PERMISSIONS.GRANT_SUPER_ADMIN]: "Grant the super administrator role",
  [PERMISSIONS.REVOKE_SUPER_ADMIN]: "Revoke the super administrator role",
  [PERMISSIONS.PRODUCTS_MANAGE]: "Manage products for one venue",
  [PERMISSIONS.PRICES_MANAGE]: "Manage prices for one venue",
  [PERMISSIONS.PROMOTIONS_MANAGE]: "Manage promotions for one venue",
  [PERMISSIONS.EVENTS_MANAGE]: "Manage events for one venue",
  [PERMISSIONS.CONTENT_MANAGE]: "Manage venue content",
  [PERMISSIONS.MEDIA_MANAGE]: "Manage venue media",
  [PERMISSIONS.TRANSLATIONS_MANAGE]: "Manage stored translations for one venue",
  [PERMISSIONS.TABLES_MANAGE]: "Create and update dining tables for one venue",
  [PERMISSIONS.LUCKY_WHEEL_MANAGE]: "Manage lucky wheel prizes for one venue",
  [PERMISSIONS.ADMINISTRATORS_INVITE]: "Invite or grant a venue administrator",
  [PERMISSIONS.ADMINISTRATORS_REVOKE]: "Revoke a venue administrator",
  [PERMISSIONS.STAFF_MANAGE]: "Manage staff accounts and table assignments",
  [PERMISSIONS.STAFF_INVITE]: "Invite a staff account",
  [PERMISSIONS.STAFF_ACCESS]: "Open the staff interface",
  [PERMISSIONS.TABLES_READ]: "Read tables assigned to the signed-in staff member",
  [PERMISSIONS.WAITER_CALLS_READ]: "Read waiter-call requests for assigned tables",
  [PERMISSIONS.WAITER_CALLS_ACKNOWLEDGE]: "Acknowledge a waiter-call request",
  [PERMISSIONS.NOTIFICATIONS_MANAGE]: "Update the signed-in staff member's notification preferences",
};

const PERMISSION_SET: ReadonlySet<string> = new Set(Object.values(PERMISSIONS));

export function isPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}

export function isRoleKey(value: string): value is RoleKey {
  return value === ROLES.SUPER_ADMIN || value === ROLES.VENUE_ADMIN || value === ROLES.STAFF;
}
