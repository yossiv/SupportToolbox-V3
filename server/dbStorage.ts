import { eq, and } from "drizzle-orm";
import { db } from "./db";
import {
  users, games, accounts, auditLogs, gameProviders, endpoints,
  currencies, contentTypes, platforms, launchTypes, languages, samlSettings,
  roles, roleGroupMappings, notificationSettings, webhooks, sessionSettings,
  type User, type InsertUser, type Game, type InsertGame,
  type Account, type InsertAccount, type AuditLog, type InsertAuditLog,
  type GameProvider, type Endpoint, type Currency, type ContentType,
  type Platform, type LaunchType, type Language, type SamlSettings,
  type InsertSamlSettings, type UpdateSamlSettings, type Role, type InsertRole,
  type UpdateRole, type RoleGroupMapping, type InsertRoleGroupMapping,
  type NotificationSettings, type InsertNotificationSettings, type UpdateNotificationSettings,
  type Webhook, type InsertWebhook, type UpdateWebhook,
  type SessionSettings, type InsertSessionSettings, type UpdateSessionSettings
} from "@shared/schema";
import { IStorage } from "./storage";
import bcrypt from "bcrypt";

export class DatabaseStorage implements IStorage {
  async initialize(): Promise<void> {
    try {
      if (!db) {
        console.error("Database connection not available");
        return;
      }

      // Initialize system roles
      await this.initializeSystemRoles();
      
      // Check if admin user exists
      const existingAdmin = await this.getUserByEmail("admin@local");
      
      if (!existingAdmin) {
        // Create default admin user
        const hashedPassword = await bcrypt.hash("TLV@2025!", 10);
        await db.insert(users).values({
          name: "Admin User",
          email: "admin@local",
          password: hashedPassword,
          role: "super_admin",
          organization: "Local"
        });
        console.log("✅ Default admin user created (admin@local / TLV@2025!) with super_admin role");
      }
    } catch (error) {
      console.error("Failed to initialize database:", error);
    }
  }

  private async initializeSystemRoles(): Promise<void> {
    if (!db) return;

    const systemRoles = [
      {
        key: "super_admin",
        name: "Super Admin",
        description: "Full access to all features and settings",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: true,
          manageUsers: true,
          viewAudit: true,
          manageSAML: true,
          manageRoles: true,
          manageWebhooks: true,
          manageNotifications: true
        }),
        isSystem: true
      },
      {
        key: "admin",
        name: "Admin",
        description: "Administrative access to most features",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: true,
          manageUsers: true,
          viewAudit: true,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false
        }),
        isSystem: true
      },
      {
        key: "contributor",
        name: "Contributor",
        description: "Can manage games and accounts",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: true,
          manageUsers: false,
          viewAudit: false,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false
        }),
        isSystem: true
      },
      {
        key: "viewer",
        name: "Viewer",
        description: "Read-only access to games and accounts",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: false,
          manageUsers: false,
          viewAudit: false,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false
        }),
        isSystem: true
      },
      {
        key: "auditor",
        name: "Auditor",
        description: "Can view all data and audit logs",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: false,
          manageUsers: false,
          viewAudit: true,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false
        }),
        isSystem: true
      }
    ];

    for (const role of systemRoles) {
      const existingRole = await db.select().from(roles).where(eq(roles.key, role.key));
      if (existingRole.length === 0) {
        await db.insert(roles).values(role);
        console.log(`✅ Created system role: ${role.name}`);
      }
    }
  }

  // User operations
  async getUser(id: number): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    const result = await db.insert(users).values({
      ...user,
      password: hashedPassword,
      role: user.role || "viewer"
    }).returning();
    return result[0];
  }

  async updateUserRole(id: number, role: string): Promise<User | undefined> {
    const result = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
    return result[0];
  }

  async updateUserPassword(id: number, password: string): Promise<User | undefined> {
    const result = await db.update(users).set({ password }).where(eq(users.id, id)).returning();
    return result[0];
  }

  async updateUserSuspended(id: number, suspended: boolean): Promise<User | undefined> {
    const result = await db.update(users).set({ suspended }).where(eq(users.id, id)).returning();
    return result[0];
  }

  async deleteUser(id: number): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount > 0;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  // Game operations
  async getAllGames(): Promise<Game[]> {
    return await db.select().from(games);
  }

  async createGame(game: InsertGame): Promise<Game> {
    const result = await db.insert(games).values(game).returning();
    return result[0];
  }

  async getGamesByProvider(provider: string): Promise<Game[]> {
    return await db.select().from(games).where(eq(games.provider, provider));
  }

  async getGame(id: number): Promise<Game | undefined> {
    const result = await db.select().from(games).where(eq(games.id, id));
    return result[0];
  }

  async updateGame(id: number, data: Partial<Game>): Promise<Game | undefined> {
    const result = await db.update(games).set(data).where(eq(games.id, id)).returning();
    return result[0];
  }

  async deleteGame(id: number): Promise<boolean> {
    const result = await db.delete(games).where(eq(games.id, id));
    return result.rowCount > 0;
  }

  // Account operations
  async getAllAccounts(): Promise<Account[]> {
    return await db.select().from(accounts);
  }

  async createAccount(account: InsertAccount): Promise<Account> {
    const result = await db.insert(accounts).values(account).returning();
    return result[0];
  }

  async getAccountsByFilters(filters: {
    currency?: string;
    provider?: string;
    endpoint?: string;
    endpointId?: number;
    dataCenter?: string;
    dc?: string;
  }): Promise<Account[]> {
    let query = db.select().from(accounts);
    
    const conditions = [];
    if (filters.currency) {
      conditions.push(eq(accounts.currency, filters.currency));
    }
    if (filters.endpointId) {
      conditions.push(eq(accounts.endpointId, filters.endpointId));
    }
    if (filters.dataCenter) {
      conditions.push(eq(accounts.dataCenter, filters.dataCenter));
    }
    // Keep legacy dc field for backward compatibility
    if (filters.dc) {
      conditions.push(eq(accounts.dc, filters.dc));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    return await query;
  }

  async getAccount(id: number): Promise<Account | undefined> {
    const result = await db.select().from(accounts).where(eq(accounts.id, id));
    return result[0];
  }

  async updateAccount(id: number, data: Partial<Account>): Promise<Account | undefined> {
    const result = await db.update(accounts).set(data).where(eq(accounts.id, id)).returning();
    return result[0];
  }

  async deleteAccount(id: number): Promise<boolean> {
    const result = await db.delete(accounts).where(eq(accounts.id, id));
    return result.rowCount > 0;
  }

  // Audit operations
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const result = await db.insert(auditLogs).values(log).returning();
    return result[0];
  }

  async getAuditLogs(filters?: {
    actionType?: string;
    entityType?: string;
    userEmail?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const logs = await db.select().from(auditLogs);
    return { logs, total: logs.length };
  }

  // Reference data operations
  async getGameProviders(): Promise<GameProvider[]> {
    return await db.select().from(gameProviders);
  }

  async getGameProvider(id: number): Promise<GameProvider | undefined> {
    const result = await db.select().from(gameProviders).where(eq(gameProviders.id, id));
    return result[0];
  }

  async createGameProvider(data: Omit<GameProvider, 'id'>): Promise<GameProvider> {
    const result = await db.insert(gameProviders).values(data).returning();
    return result[0];
  }

  async updateGameProvider(id: number, data: Partial<GameProvider>): Promise<GameProvider | undefined> {
    const result = await db.update(gameProviders).set(data).where(eq(gameProviders.id, id)).returning();
    return result[0];
  }

  async deleteGameProvider(id: number): Promise<boolean> {
    const result = await db.delete(gameProviders).where(eq(gameProviders.id, id));
    return result.rowCount > 0;
  }

  async getEndpoints(providerId?: number, dataCenter?: string): Promise<Endpoint[]> {
    console.log('DatabaseStorage getEndpoints called with:', { providerId, dataCenter });
    
    let query = db.select().from(endpoints);
    
    const conditions = [];
    if (providerId) {
      conditions.push(eq(endpoints.providerId, providerId));
      console.log('Added providerId condition:', providerId);
    }
    if (dataCenter) {
      conditions.push(eq(endpoints.dataCenter, dataCenter));
      console.log('Added dataCenter condition:', dataCenter);
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
      console.log('Applied conditions count:', conditions.length);
    } else {
      console.log('No conditions applied - returning all endpoints');
    }
    
    const result = await query;
    console.log('Query returned', result.length, 'endpoints');
    console.log('Sample results:', result.slice(0, 3).map(e => ({ id: e.id, dataCenter: e.dataCenter, description: e.description })));
    
    return result;
  }

  async getEndpoint(id: number): Promise<Endpoint | undefined> {
    const result = await db.select().from(endpoints).where(eq(endpoints.id, id));
    return result[0];
  }

  async createEndpoint(data: Omit<Endpoint, 'id'>): Promise<Endpoint> {
    const result = await db.insert(endpoints).values(data).returning();
    return result[0];
  }

  async updateEndpoint(id: number, data: Partial<Endpoint>): Promise<Endpoint | undefined> {
    const result = await db.update(endpoints).set(data).where(eq(endpoints.id, id)).returning();
    return result[0];
  }

  async deleteEndpoint(id: number): Promise<boolean> {
    const result = await db.delete(endpoints).where(eq(endpoints.id, id));
    return result.rowCount > 0;
  }

  async getCurrencies(): Promise<Currency[]> {
    return await db.select().from(currencies);
  }

  async getCurrency(id: number): Promise<Currency | undefined> {
    const result = await db.select().from(currencies).where(eq(currencies.id, id));
    return result[0];
  }

  async createCurrency(data: Omit<Currency, 'id'>): Promise<Currency> {
    const result = await db.insert(currencies).values(data).returning();
    return result[0];
  }

  async updateCurrency(id: number, data: Partial<Currency>): Promise<Currency | undefined> {
    const result = await db.update(currencies).set(data).where(eq(currencies.id, id)).returning();
    return result[0];
  }

  async deleteCurrency(id: number): Promise<boolean> {
    const result = await db.delete(currencies).where(eq(currencies.id, id));
    return result.rowCount > 0;
  }

  async getContentTypes(): Promise<ContentType[]> {
    return await db.select().from(contentTypes);
  }

  async getContentType(id: number): Promise<ContentType | undefined> {
    const result = await db.select().from(contentTypes).where(eq(contentTypes.id, id));
    return result[0];
  }

  async createContentType(data: Omit<ContentType, 'id'>): Promise<ContentType> {
    const result = await db.insert(contentTypes).values(data).returning();
    return result[0];
  }

  async updateContentType(id: number, data: Partial<ContentType>): Promise<ContentType | undefined> {
    const result = await db.update(contentTypes).set(data).where(eq(contentTypes.id, id)).returning();
    return result[0];
  }

  async deleteContentType(id: number): Promise<boolean> {
    const result = await db.delete(contentTypes).where(eq(contentTypes.id, id));
    return result.rowCount > 0;
  }

  async getPlatforms(): Promise<Platform[]> {
    return await db.select().from(platforms);
  }

  async getPlatform(id: number): Promise<Platform | undefined> {
    const result = await db.select().from(platforms).where(eq(platforms.id, id));
    return result[0];
  }

  async createPlatform(data: Omit<Platform, 'id'>): Promise<Platform> {
    const result = await db.insert(platforms).values(data).returning();
    return result[0];
  }

  async updatePlatform(id: number, data: Partial<Platform>): Promise<Platform | undefined> {
    const result = await db.update(platforms).set(data).where(eq(platforms.id, id)).returning();
    return result[0];
  }

  async deletePlatform(id: number): Promise<boolean> {
    const result = await db.delete(platforms).where(eq(platforms.id, id));
    return result.rowCount > 0;
  }

  async getLaunchTypes(): Promise<LaunchType[]> {
    return await db.select().from(launchTypes);
  }

  async getLaunchType(id: number): Promise<LaunchType | undefined> {
    const result = await db.select().from(launchTypes).where(eq(launchTypes.id, id));
    return result[0];
  }

  async createLaunchType(data: Omit<LaunchType, 'id'>): Promise<LaunchType> {
    const result = await db.insert(launchTypes).values(data).returning();
    return result[0];
  }

  async updateLaunchType(id: number, data: Partial<LaunchType>): Promise<LaunchType | undefined> {
    const result = await db.update(launchTypes).set(data).where(eq(launchTypes.id, id)).returning();
    return result[0];
  }

  async deleteLaunchType(id: number): Promise<boolean> {
    const result = await db.delete(launchTypes).where(eq(launchTypes.id, id));
    return result.rowCount > 0;
  }

  async getLanguages(): Promise<Language[]> {
    return await db.select().from(languages);
  }

  async getLanguage(id: number): Promise<Language | undefined> {
    const result = await db.select().from(languages).where(eq(languages.id, id));
    return result[0];
  }

  async createLanguage(data: Omit<Language, 'id'>): Promise<Language> {
    const result = await db.insert(languages).values(data).returning();
    return result[0];
  }

  async updateLanguage(id: number, data: Partial<Language>): Promise<Language | undefined> {
    const result = await db.update(languages).set(data).where(eq(languages.id, id)).returning();
    return result[0];
  }

  async deleteLanguage(id: number): Promise<boolean> {
    const result = await db.delete(languages).where(eq(languages.id, id));
    return result.rowCount > 0;
  }

  // SAML settings operations
  async getSamlSettings(): Promise<SamlSettings | undefined> {
    const result = await db.select().from(samlSettings).limit(1);
    return result[0];
  }

  async createSamlSettings(data: InsertSamlSettings): Promise<SamlSettings> {
    const result = await db.insert(samlSettings).values(data).returning();
    return result[0];
  }

  async updateSamlSettings(data: UpdateSamlSettings): Promise<SamlSettings | undefined> {
    const existing = await this.getSamlSettings();
    if (!existing) {
      return undefined;
    }
    // Exclude timestamp fields from update data to avoid type issues
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.update(samlSettings)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(samlSettings.id, existing.id))
      .returning();
    return result[0];
  }

  async updateSamlTestResult(result: { lastTestedAt: Date; lastTestResult: string }): Promise<void> {
    const existing = await this.getSamlSettings();
    if (existing) {
      await db.update(samlSettings)
        .set({ ...result, updatedAt: new Date() })
        .where(eq(samlSettings.id, existing.id));
    }
  }

  // Notification settings operations
  async getNotificationSettings(): Promise<NotificationSettings | undefined> {
    const result = await db.select().from(notificationSettings).limit(1);
    return result[0];
  }

  async createNotificationSettings(data: InsertNotificationSettings): Promise<NotificationSettings> {
    const result = await db.insert(notificationSettings).values(data).returning();
    return result[0];
  }

  async updateNotificationSettings(data: UpdateNotificationSettings): Promise<NotificationSettings | undefined> {
    const existing = await this.getNotificationSettings();
    if (!existing) {
      return undefined;
    }
    // Exclude timestamp fields from update data to avoid type issues
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.update(notificationSettings)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(notificationSettings.id, existing.id))
      .returning();
    return result[0];
  }

  // Webhook operations
  async getAllWebhooks(): Promise<Webhook[]> {
    return await db.select().from(webhooks);
  }

  async getWebhook(id: number): Promise<Webhook | undefined> {
    const result = await db.select().from(webhooks).where(eq(webhooks.id, id));
    return result[0];
  }

  async createWebhook(data: InsertWebhook): Promise<Webhook> {
    // Exclude timestamp fields - let database handle them with defaults
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.insert(webhooks).values(cleanData).returning();
    return result[0];
  }

  async updateWebhook(id: number, data: UpdateWebhook): Promise<Webhook | undefined> {
    // Exclude timestamp fields from update data to avoid type issues
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.update(webhooks)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(webhooks.id, id))
      .returning();
    return result[0];
  }

  async deleteWebhook(id: number): Promise<boolean> {
    const result = await db.delete(webhooks).where(eq(webhooks.id, id));
    return result.rowCount > 0;
  }

  // Role operations
  async getAllRoles(): Promise<Role[]> {
    return await db.select().from(roles);
  }

  async getRole(id: number): Promise<Role | undefined> {
    const result = await db.select().from(roles).where(eq(roles.id, id));
    return result[0];
  }

  async getRoleByKey(key: string): Promise<Role | undefined> {
    const result = await db.select().from(roles).where(eq(roles.key, key));
    return result[0];
  }

  async createRole(data: InsertRole): Promise<Role> {
    const result = await db.insert(roles).values(data).returning();
    return result[0];
  }

  async updateRole(id: number, data: UpdateRole): Promise<Role | undefined> {
    // Exclude timestamp fields from update data to avoid type issues
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.update(roles)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(roles.id, id))
      .returning();
    return result[0];
  }

  async deleteRole(id: number): Promise<boolean> {
    // Don't allow deleting system roles
    const role = await this.getRole(id);
    if (role?.isSystem) {
      throw new Error("Cannot delete system roles");
    }
    const result = await db.delete(roles).where(eq(roles.id, id));
    return result.rowCount > 0;
  }

  // Role group mapping operations
  async getAllRoleGroupMappings(): Promise<RoleGroupMapping[]> {
    return await db.select().from(roleGroupMappings);
  }

  async getRoleGroupMappingsByRole(roleKey: string): Promise<RoleGroupMapping[]> {
    return await db.select().from(roleGroupMappings).where(eq(roleGroupMappings.roleKey, roleKey));
  }

  async createRoleGroupMapping(data: InsertRoleGroupMapping): Promise<RoleGroupMapping> {
    const result = await db.insert(roleGroupMappings).values(data).returning();
    return result[0];
  }

  async deleteRoleGroupMapping(id: number): Promise<boolean> {
    const result = await db.delete(roleGroupMappings).where(eq(roleGroupMappings.id, id));
    return result.rowCount > 0;
  }

  async getRoleByOktaGroup(oktaGroup: string): Promise<string | undefined> {
    const mapping = await db.select().from(roleGroupMappings).where(eq(roleGroupMappings.oktaGroup, oktaGroup)).limit(1);
    return mapping[0]?.roleKey;
  }

  // Session settings operations
  async getSessionSettings(): Promise<SessionSettings | undefined> {
    const result = await db.select().from(sessionSettings).limit(1);
    return result[0];
  }

  async createSessionSettings(data: InsertSessionSettings): Promise<SessionSettings> {
    const result = await db.insert(sessionSettings).values(data).returning();
    return result[0];
  }

  async updateSessionSettings(data: UpdateSessionSettings): Promise<SessionSettings | undefined> {
    // Get the existing settings first
    const existing = await this.getSessionSettings();
    if (!existing) {
      // If no settings exist, create them
      return this.createSessionSettings(data as InsertSessionSettings);
    }

    // Exclude timestamp fields from update data
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const result = await db.update(sessionSettings)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(sessionSettings.id, existing.id))
      .returning();
    return result[0];
  }
}