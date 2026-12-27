import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const aiDiscovery = pgSchema("ai_discovery");

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const roleEnum = aiDiscovery.enum("user_role", ["user", "contributor", "editor", "admin"]);
export const userStatusEnum = aiDiscovery.enum("user_status", ["active", "suspended"]);
export const pricingEnum = aiDiscovery.enum("pricing_model", ["free", "paid", "freemium"]);
export const toolStatusEnum = aiDiscovery.enum("tool_status", ["pending", "approved", "rejected"]);
export const reviewStatusEnum = aiDiscovery.enum("review_status", ["pending", "approved", "rejected"]);

export const users = aiDiscovery.table("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: roleEnum("role").notNull().default("user"),
  status: userStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = aiDiscovery.table(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256 of the cookie token
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = aiDiscovery.table(
  "password_reset_tokens",
  {
    id: text("id").primaryKey(), // sha256 of the reset token
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_tokens_user_idx").on(t.userId)],
);

export const files = aiDiscovery.table(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId)],
);

export const categories = aiDiscovery.table("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("sparkles"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tools = aiDiscovery.table(
  "tools",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    websiteUrl: text("website_url").notNull(),
    shortDescription: text("short_description").notNull(),
    description: text("description").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    pricing: pricingEnum("pricing").notNull(),
    logoFileId: uuid("logo_file_id").references(() => files.id, { onDelete: "set null" }),
    logoUrl: text("logo_url"),
    status: toolStatusEnum("status").notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    isFeatured: boolean("is_featured").notNull().default(false),
    submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
    views: integer("views").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tools_status_published_idx").on(t.status, t.publishedAt),
    index("tools_category_idx").on(t.categoryId),
    index("tools_submitter_idx").on(t.submittedBy),
    index("tools_logo_file_idx").on(t.logoFileId),
  ],
);

export const toolScreenshots = aiDiscovery.table(
  "tool_screenshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => tools.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    index("tool_screenshots_tool_idx").on(t.toolId),
    index("tool_screenshots_file_idx").on(t.fileId),
  ],
);

export const reviews = aiDiscovery.table(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => tools.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name"),
    rating: smallint("rating").notNull(),
    body: text("body").notNull().default(""),
    status: reviewStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("reviews_tool_user_uq").on(t.toolId, t.userId),
    index("reviews_tool_idx").on(t.toolId),
    index("reviews_user_idx").on(t.userId),
    index("reviews_status_idx").on(t.status),
    check("reviews_rating_range", sql`${t.rating} between 1 and 5`),
  ],
);

export const toolViewsDaily = aiDiscovery.table(
  "tool_views_daily",
  {
    toolId: uuid("tool_id")
      .notNull()
      .references(() => tools.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.toolId, t.day] })],
);

export const siteVisits = aiDiscovery.table(
  "site_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorHash: text("visitor_hash").notNull(),
    path: text("path").notNull(),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("site_visits_visited_at_idx").on(t.visitedAt),
    index("site_visits_visitor_hash_idx").on(t.visitorHash),
    index("site_visits_country_idx").on(t.country),
  ],
);

export const notifications = aiDiscovery.table("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  link: text("link"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscribers = aiDiscovery.table("subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const siteSettings = aiDiscovery.table("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
