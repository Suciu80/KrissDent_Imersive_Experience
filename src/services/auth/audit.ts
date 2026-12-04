const SECRET_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "tokenhash",
  "authorization",
  "authsecret",
  "cookie",
  "apikey",
  "api_key",
  "private_key",
  "client_email",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "resetlink",
  "reset_link",
  "publictoken",
  "public_token",
  "qrtoken",
  "qr_token",
]);

export const AUDIT_ACTIONS = {
  INVITATION_CREATED: "invitation.created",
  ROLE_GRANTED: "role.granted",
  ROLE_REVOKED: "role.revoked",
  SESSION_CREATED: "session.created",
  SESSION_ENDED: "session.ended",
  PASSWORD_CHANGED: "password.changed",
  PRODUCT_UPDATED: "product.updated",
  PRODUCT_CREATED: "product.created",
  PRODUCT_ARCHIVED: "product.archived",
  PRODUCT_AVAILABILITY: "product.availability.updated",
  PRICE_UPDATED: "price.updated",
  TRANSLATION_USAGE: "translation.characters.used",
  EVENT_CREATED: "event.created",
  EVENT_UPDATED: "event.updated",
  EVENT_PUBLISHED: "event.published",
  EVENT_UNPUBLISHED: "event.unpublished",
  EVENT_CANCELLED: "event.cancelled",
  EVENT_DELETED: "event.deleted",
  GALLERY_CREATED: "gallery.photo.created",
  GALLERY_UPDATED: "gallery.photo.updated",
  GALLERY_PUBLISHED: "gallery.photo.published",
  GALLERY_HIDDEN: "gallery.photo.hidden",
  GALLERY_DELETED: "gallery.photo.deleted",
  GALLERY_COVER: "gallery.photo.cover",
  BREWERY_STORY_CREATED: "brewery_story.photo.created",
  BREWERY_STORY_UPDATED: "brewery_story.photo.updated",
  BREWERY_STORY_PUBLISHED: "brewery_story.photo.published",
  BREWERY_STORY_HIDDEN: "brewery_story.photo.hidden",
  BREWERY_STORY_DELETED: "brewery_story.photo.deleted",
  BREWERY_STORY_COVER: "brewery_story.photo.cover",
  VENUE_CONTACT_UPDATED: "venue.contact.updated",
  MENU_CATEGORY_UPDATED: "menu.category.updated",
  MENU_CATEGORY_DELETED: "menu.category.deleted",
  VIDEO_CREATED: "video.created",
  VIDEO_UPDATED: "video.updated",
  VIDEO_PUBLISHED: "video.published",
  VIDEO_HIDDEN: "video.hidden",
  VIDEO_DELETED: "video.deleted",
  STAFF_CREATED: "staff.created",
  STAFF_UPDATED: "staff.updated",
  STAFF_ACTIVATED: "staff.activated",
  STAFF_DEACTIVATED: "staff.deactivated",
  STAFF_REVOKED: "staff.revoked",
  WAITER_CALL_ACKNOWLEDGED: "waiter_call.acknowledged",
  TABLE_CREATED: "table.created",
  TABLE_RENAMED: "table.renamed",
  TABLE_ACTIVATED: "table.activated",
  TABLE_DEACTIVATED: "table.deactivated",
  TABLE_DELETED: "table.deleted",
  WHEEL_PRIZE_CREATED: "wheel_prize.created",
  WHEEL_PRIZE_UPDATED: "wheel_prize.updated",
  WHEEL_PRIZE_ACTIVATED: "wheel_prize.activated",
  WHEEL_PRIZE_DEACTIVATED: "wheel_prize.deactivated",
  WHEEL_PRIZE_REPLACED: "wheel_prize.replaced",
  WHEEL_PRIZE_ARCHIVED: "wheel_prize.archived",
  WHEEL_PRIZE_IMAGE_SET: "wheel_prize.image_set",
  WHEEL_PRIZE_IMAGE_REMOVED: "wheel_prize.image_removed",
  PRESENTATION_CREATED: "presentation.created",
  TOOTH_WIN_CHANCE_UPDATED: "tooth.win_chance.updated",
  TOOTH_PRIZE_CLAIMED: "tooth.prize.claimed",
} as const;

export type AuditValue = string | number | boolean | null;

export type AuditEntry = {
  actorId: string;
  venueId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, AuditValue>;
};

export function sanitizeAuditMetadata(metadata: Record<string, unknown>): Record<string, AuditValue> {
  const safe: Record<string, AuditValue> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (SECRET_KEYS.has(key.toLowerCase())) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) {
      safe[key] = value;
    }
  }
  return safe;
}

export function buildAuditEntry(input: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  venueId?: string | null;
  metadata?: Record<string, unknown>;
}): AuditEntry {
  return {
    actorId: input.actorId,
    venueId: input.venueId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    metadata: sanitizeAuditMetadata(input.metadata ?? {}),
  };
}
