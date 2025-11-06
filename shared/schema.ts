import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("viewer"), // viewer, contributor, admin, auditor
  organization: text("organization").notNull(),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const games = pgTable("games", {
  id: serial("id").primaryKey(),
  gameName: text("game_name").notNull(),
  gameCode: text("game_code").notNull().unique(),
  provider: text("provider").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  accountName: text("account_name").notNull(),
  accountAgent: text("account_agent"),
  accountAgentClient: text("account_agent_client"),
  currency: text("currency").notNull(),
  endpointId: integer("endpoint_id").references(() => endpoints.id),
  dataCenter: text("data_center"), // JPP2 or JPP3
  gameProviderID: text("game_provider_id"),
  accountType: text("account_type"),
  dc: text("dc"), // legacy field - keep for backward compatibility
  mgPlayerID: text("mg_player_id"),
  registeredCasinoID: text("registered_casino_id"),
  networkID: text("network_id"),
  baseUrl: text("base_url"),
  playerID: text("player_id"),
  agentID: text("agent_id"),
  clientID: text("client_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  userEmail: text("user_email").notNull(),
  actionType: text("action_type").notNull(), // CREATE, UPDATE, DELETE, LOGIN, LOGOUT
  entityType: text("entity_type").notNull(), // User, Game, Account
  entityId: integer("entity_id"),
  details: text("details").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const gameProviders = pgTable("game_providers", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const endpoints = pgTable("endpoints", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").references(() => gameProviders.id),
  dataCenter: text("data_center"), // JPP2 or JPP3
  description: text("description").notNull(),
});

export const currencies = pgTable("currencies", {
  id: serial("id").primaryKey(),
  isoCode: text("iso_code").notNull().unique(),
  name: text("name").notNull(),
});

export const contentTypes = pgTable("content_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
});

export const platforms = pgTable("platforms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const launchTypes = pgTable("launch_types", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const languages = pgTable("languages", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const samlSettings = pgTable("saml_settings", {
  id: serial("id").primaryKey(),
  metadataUrl: text("metadata_url"),
  ssoUrl: text("sso_url").notNull(),
  issuer: text("issuer").notNull(),
  certificate: text("certificate").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  autoProvision: boolean("auto_provision").notNull().default(true),
  lastTestedAt: timestamp("last_tested_at"),
  lastTestResult: text("last_test_result"), // JSON string with test results
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const notificationSettings = pgTable("notification_settings", {
  id: serial("id").primaryKey(),
  emailEnabled: boolean("email_enabled").notNull().default(false),
  emailRecipients: text("email_recipients").array().notNull().default([]),
  notifyOnUserCreation: boolean("notify_on_user_creation").notNull().default(false),
  notifyOnUserDeletion: boolean("notify_on_user_deletion").notNull().default(false),
  notifyOnRoleChange: boolean("notify_on_role_change").notNull().default(false),
  notifyOnSamlLogin: boolean("notify_on_saml_login").notNull().default(false),
  notifyOnFailedLogin: boolean("notify_on_failed_login").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const webhooks = pgTable("webhooks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  events: text("events").array().notNull().default([]),
  enabled: boolean("enabled").notNull().default(true),
  secret: text("secret"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  permissions: text("permissions").notNull(), // JSON string of permissions object
  isSystem: boolean("is_system").notNull().default(false), // System roles cannot be deleted
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const roleGroupMappings = pgTable("role_group_mappings", {
  id: serial("id").primaryKey(),
  roleKey: text("role_key").notNull(),
  oktaGroup: text("okta_group").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessionSettings = pgTable("session_settings", {
  id: serial("id").primaryKey(),
  sessionTimeout: integer("session_timeout").notNull().default(30), // Session timeout in minutes (5, 10, 15, 30, 60)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertGameSchema = createInsertSchema(games).omit({
  id: true,
  createdAt: true,
});

export const insertAccountSchema = createInsertSchema(accounts).omit({
  id: true,
  createdAt: true,
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  timestamp: true,
});

export const insertSamlSettingsSchema = createInsertSchema(samlSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateSamlSettingsSchema = insertSamlSettingsSchema.partial();

export const insertNotificationSettingsSchema = createInsertSchema(notificationSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateNotificationSettingsSchema = insertNotificationSettingsSchema.partial();

export const insertWebhookSchema = createInsertSchema(webhooks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateWebhookSchema = insertWebhookSchema.partial();

export const insertRoleSchema = createInsertSchema(roles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateRoleSchema = insertRoleSchema.partial();

export const insertRoleGroupMappingSchema = createInsertSchema(roleGroupMappings).omit({
  id: true,
  createdAt: true,
});

export const insertSessionSettingsSchema = createInsertSchema(sessionSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateSessionSettingsSchema = insertSessionSettingsSchema.partial();

// Validation schemas
export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = insertUserSchema.extend({
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Game = typeof games.$inferSelect;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type Account = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type GameProvider = typeof gameProviders.$inferSelect;
export type Endpoint = typeof endpoints.$inferSelect;
export type Currency = typeof currencies.$inferSelect;
export type ContentType = typeof contentTypes.$inferSelect;
export type Platform = typeof platforms.$inferSelect;
export type LaunchType = typeof launchTypes.$inferSelect;
export type Language = typeof languages.$inferSelect;
export type SamlSettings = typeof samlSettings.$inferSelect;
export type InsertSamlSettings = z.infer<typeof insertSamlSettingsSchema>;
export type UpdateSamlSettings = z.infer<typeof updateSamlSettingsSchema>;
export type NotificationSettings = typeof notificationSettings.$inferSelect;
export type InsertNotificationSettings = z.infer<typeof insertNotificationSettingsSchema>;
export type UpdateNotificationSettings = z.infer<typeof updateNotificationSettingsSchema>;
export type Webhook = typeof webhooks.$inferSelect;
export type InsertWebhook = z.infer<typeof insertWebhookSchema>;
export type UpdateWebhook = z.infer<typeof updateWebhookSchema>;
export type Role = typeof roles.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type UpdateRole = z.infer<typeof updateRoleSchema>;
export type RoleGroupMapping = typeof roleGroupMappings.$inferSelect;
export type InsertRoleGroupMapping = z.infer<typeof insertRoleGroupMappingSchema>;
export type SessionSettings = typeof sessionSettings.$inferSelect;
export type InsertSessionSettings = z.infer<typeof insertSessionSettingsSchema>;
export type UpdateSessionSettings = z.infer<typeof updateSessionSettingsSchema>;
