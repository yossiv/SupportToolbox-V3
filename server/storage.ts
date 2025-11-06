import {
  users, games, accounts, auditLogs, gameProviders, endpoints,
  currencies, contentTypes, platforms, launchTypes, languages, samlSettings,
  notificationSettings, webhooks, roles, roleGroupMappings, sessionSettings,
  type User, type InsertUser, type Game, type InsertGame,
  type Account, type InsertAccount, type AuditLog, type InsertAuditLog,
  type GameProvider, type Endpoint, type Currency, type ContentType,
  type Platform, type LaunchType, type Language, type SamlSettings,
  type InsertSamlSettings, type UpdateSamlSettings,
  type NotificationSettings, type InsertNotificationSettings, type UpdateNotificationSettings,
  type Webhook, type InsertWebhook, type UpdateWebhook,
  type Role, type InsertRole, type UpdateRole,
  type RoleGroupMapping, type InsertRoleGroupMapping,
  type SessionSettings, type InsertSessionSettings, type UpdateSessionSettings
} from "@shared/schema";
import bcrypt from "bcrypt";
import { DatabaseStorage } from "./dbStorage";

export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserRole(id: number, role: string): Promise<User | undefined>;
  updateUserPassword(id: number, password: string): Promise<User | undefined>;
  updateUserSuspended(id: number, suspended: boolean): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  getAllUsers(): Promise<User[]>;

  // Game operations
  getAllGames(): Promise<Game[]>;
  createGame(game: InsertGame): Promise<Game>;
  getGamesByProvider(provider: string): Promise<Game[]>;
  getGame(id: number): Promise<Game | undefined>;
  updateGame(id: number, data: Partial<Game>): Promise<Game | undefined>;
  deleteGame(id: number): Promise<boolean>;

  // Account operations
  getAllAccounts(): Promise<Account[]>;
  createAccount(account: InsertAccount): Promise<Account>;
  getAccountsByFilters(filters: {
    currency?: string;
    provider?: string;
    endpoint?: string;
    endpointId?: number;
    dataCenter?: string;
    dc?: string;
  }): Promise<Account[]>;
  getAccount(id: number): Promise<Account | undefined>;
  updateAccount(id: number, data: Partial<Account>): Promise<Account | undefined>;
  deleteAccount(id: number): Promise<boolean>;

  // Audit operations
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(filters?: {
    actionType?: string;
    entityType?: string;
    userEmail?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }>;

  // Reference data
  getGameProviders(): Promise<GameProvider[]>;
  getGameProvider(id: number): Promise<GameProvider | undefined>;
  createGameProvider(data: Omit<GameProvider, 'id'>): Promise<GameProvider>;
  updateGameProvider(id: number, data: Partial<GameProvider>): Promise<GameProvider | undefined>;
  deleteGameProvider(id: number): Promise<boolean>;
  
  getEndpoints(providerId?: number, dataCenter?: string): Promise<Endpoint[]>;
  getEndpoint(id: number): Promise<Endpoint | undefined>;
  createEndpoint(data: Omit<Endpoint, 'id'>): Promise<Endpoint>;
  updateEndpoint(id: number, data: Partial<Endpoint>): Promise<Endpoint | undefined>;
  deleteEndpoint(id: number): Promise<boolean>;
  
  getCurrencies(): Promise<Currency[]>;
  getCurrency(id: number): Promise<Currency | undefined>;
  createCurrency(data: Omit<Currency, 'id'>): Promise<Currency>;
  updateCurrency(id: number, data: Partial<Currency>): Promise<Currency | undefined>;
  deleteCurrency(id: number): Promise<boolean>;
  
  getContentTypes(): Promise<ContentType[]>;
  getContentType(id: number): Promise<ContentType | undefined>;
  createContentType(data: Omit<ContentType, 'id'>): Promise<ContentType>;
  updateContentType(id: number, data: Partial<ContentType>): Promise<ContentType | undefined>;
  deleteContentType(id: number): Promise<boolean>;
  
  getPlatforms(): Promise<Platform[]>;
  getPlatform(id: number): Promise<Platform | undefined>;
  createPlatform(data: Omit<Platform, 'id'>): Promise<Platform>;
  updatePlatform(id: number, data: Partial<Platform>): Promise<Platform | undefined>;
  deletePlatform(id: number): Promise<boolean>;
  
  getLaunchTypes(): Promise<LaunchType[]>;
  getLaunchType(id: number): Promise<LaunchType | undefined>;
  createLaunchType(data: Omit<LaunchType, 'id'>): Promise<LaunchType>;
  updateLaunchType(id: number, data: Partial<LaunchType>): Promise<LaunchType | undefined>;
  deleteLaunchType(id: number): Promise<boolean>;
  
  getLanguages(): Promise<Language[]>;
  getLanguage(id: number): Promise<Language | undefined>;
  createLanguage(data: Omit<Language, 'id'>): Promise<Language>;
  updateLanguage(id: number, data: Partial<Language>): Promise<Language | undefined>;
  deleteLanguage(id: number): Promise<boolean>;

  // SAML settings operations
  getSamlSettings(): Promise<SamlSettings | undefined>;
  createSamlSettings(data: InsertSamlSettings): Promise<SamlSettings>;
  updateSamlSettings(data: UpdateSamlSettings): Promise<SamlSettings | undefined>;
  updateSamlTestResult(result: { lastTestedAt: Date; lastTestResult: string }): Promise<void>;

  // Notification settings operations
  getNotificationSettings(): Promise<NotificationSettings | undefined>;
  createNotificationSettings(data: InsertNotificationSettings): Promise<NotificationSettings>;
  updateNotificationSettings(data: UpdateNotificationSettings): Promise<NotificationSettings | undefined>;

  // Webhook operations
  getAllWebhooks(): Promise<Webhook[]>;
  getWebhook(id: number): Promise<Webhook | undefined>;
  createWebhook(data: InsertWebhook): Promise<Webhook>;
  updateWebhook(id: number, data: UpdateWebhook): Promise<Webhook | undefined>;
  deleteWebhook(id: number): Promise<boolean>;

  // Role operations
  getAllRoles(): Promise<Role[]>;
  getRole(id: number): Promise<Role | undefined>;
  getRoleByKey(key: string): Promise<Role | undefined>;
  createRole(data: InsertRole): Promise<Role>;
  updateRole(id: number, data: UpdateRole): Promise<Role | undefined>;
  deleteRole(id: number): Promise<boolean>;

  // Role group mapping operations
  getAllRoleGroupMappings(): Promise<RoleGroupMapping[]>;
  getRoleGroupMappingsByRole(roleKey: string): Promise<RoleGroupMapping[]>;
  createRoleGroupMapping(data: InsertRoleGroupMapping): Promise<RoleGroupMapping>;
  deleteRoleGroupMapping(id: number): Promise<boolean>;
  getRoleByOktaGroup(oktaGroup: string): Promise<string | undefined>;

  // Session settings operations
  getSessionSettings(): Promise<SessionSettings | undefined>;
  createSessionSettings(data: InsertSessionSettings): Promise<SessionSettings>;
  updateSessionSettings(data: UpdateSessionSettings): Promise<SessionSettings | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private games: Map<number, Game>;
  private accounts: Map<number, Account>;
  private auditLogs: Map<number, AuditLog>;
  private gameProviders: Map<number, GameProvider>;
  private endpoints: Map<number, Endpoint>;
  private currencies: Map<number, Currency>;
  private contentTypes: Map<number, ContentType>;
  private platforms: Map<number, Platform>;
  private launchTypes: Map<number, LaunchType>;
  private languages: Map<number, Language>;
  private samlSettings: SamlSettings | undefined;
  private notificationSettingsData: NotificationSettings | undefined;
  private sessionSettingsData: SessionSettings | undefined;
  private webhooks: Map<number, Webhook>;
  private roles: Map<number, Role>;
  private roleGroupMappings: Map<number, RoleGroupMapping>;
  private currentId: number;

  constructor() {
    this.users = new Map();
    this.games = new Map();
    this.accounts = new Map();
    this.auditLogs = new Map();
    this.gameProviders = new Map();
    this.endpoints = new Map();
    this.currencies = new Map();
    this.contentTypes = new Map();
    this.platforms = new Map();
    this.launchTypes = new Map();
    this.languages = new Map();
    this.samlSettings = undefined;
    this.notificationSettingsData = undefined;
    this.webhooks = new Map();
    this.roles = new Map();
    this.roleGroupMappings = new Map();
    this.currentId = 1;
    this.initializeReferenceData();
    this.initializeSystemRoles();
    this.initializeAdminUser();
  }

  private initializeSystemRoles() {
    // Initialize system roles with permissions
    const systemRoles: Role[] = [
      {
        id: this.currentId++,
        key: "admin",
        name: "Admin",
        description: "Full system access with all permissions",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: true,
          manageUsers: true,
          viewAudit: true,
          manageSAML: true,
          manageRoles: true,
          manageWebhooks: true,
          manageNotifications: true,
        }),
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: this.currentId++,
        key: "contributor",
        name: "Contributor",
        description: "Can add and manage content",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: true,
          manageUsers: false,
          viewAudit: false,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false,
        }),
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: this.currentId++,
        key: "auditor",
        name: "Auditor",
        description: "Read-only access with audit log viewing",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: false,
          manageUsers: false,
          viewAudit: true,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false,
        }),
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: this.currentId++,
        key: "viewer",
        name: "Viewer",
        description: "Basic read-only access",
        permissions: JSON.stringify({
          viewGames: true,
          addContent: false,
          manageUsers: false,
          viewAudit: false,
          manageSAML: false,
          manageRoles: false,
          manageWebhooks: false,
          manageNotifications: false,
        }),
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    systemRoles.forEach(role => this.roles.set(role.id, role));

    // Initialize default Okta group mappings
    const defaultMappings: RoleGroupMapping[] = [
      { id: this.currentId++, roleKey: "admin", oktaGroup: "Support-Admin", createdAt: new Date() },
      { id: this.currentId++, roleKey: "admin", oktaGroup: "Admin", createdAt: new Date() },
      { id: this.currentId++, roleKey: "contributor", oktaGroup: "Support-Contributor", createdAt: new Date() },
      { id: this.currentId++, roleKey: "contributor", oktaGroup: "Contributor", createdAt: new Date() },
      { id: this.currentId++, roleKey: "auditor", oktaGroup: "Support-Auditor", createdAt: new Date() },
      { id: this.currentId++, roleKey: "auditor", oktaGroup: "Auditor", createdAt: new Date() },
    ];

    defaultMappings.forEach(mapping => this.roleGroupMappings.set(mapping.id, mapping));
  }

  private async initializeAdminUser() {
    // Create dedicated admin user as specified
    const hashedPassword1 = await bcrypt.hash("*NnqhaG2YRZXcDd5", 10);
    const adminUser1: User = {
      id: this.currentId++,
      name: "Rana Admin",
      email: "rana@spiralsolutions.com",
      password: hashedPassword1,
      role: "admin",
      organization: "Spiral",
      suspended: false,
      createdAt: new Date()
    };
    this.users.set(adminUser1.id, adminUser1);

    // Create local admin account
    const hashedPassword2 = await bcrypt.hash("TLV@2025!", 10);
    const adminUser2: User = {
      id: this.currentId++,
      name: "admin",
      email: "admin@local",
      password: hashedPassword2,
      role: "admin",
      organization: "Local",
      suspended: false,
      createdAt: new Date()
    };
    this.users.set(adminUser2.id, adminUser2);
  }

  private initializeReferenceData() {
    // Game Providers
    this.gameProviders.set(1, { id: 1, code: "All", name: "All Providers" });
    this.gameProviders.set(2, { id: 2, code: "SMG", name: "Smart Gaming" });
    this.gameProviders.set(3, { id: 3, code: "UPG", name: "Universal Play Gaming" });
    this.gameProviders.set(4, { id: 4, code: "EVP", name: "Evolution" });
    this.gameProviders.set(5, { id: 5, code: "PRA", name: "Pragmatic Play" });

    // Endpoints
    this.endpoints.set(1, { id: 1, providerId: 2, dataCenter: "JPP2", description: "SMG Production Endpoint" });
    this.endpoints.set(2, { id: 2, providerId: 2, dataCenter: "JPP3", description: "SMG Staging Endpoint" });
    this.endpoints.set(3, { id: 3, providerId: 3, dataCenter: "JPP2", description: "UPG Production Endpoint" });
    this.endpoints.set(4, { id: 4, providerId: 3, dataCenter: "JPP3", description: "UPG Staging Endpoint" });

    // Currencies
    this.currencies.set(1, { id: 1, isoCode: "USD", name: "US Dollar" });
    this.currencies.set(2, { id: 2, isoCode: "EUR", name: "Euro" });
    this.currencies.set(3, { id: 3, isoCode: "GBP", name: "British Pound" });
    this.currencies.set(4, { id: 4, isoCode: "AUD", name: "Australian Dollar" });
    this.currencies.set(5, { id: 5, isoCode: "BRL", name: "Brazilian Real" });

    // Content Types
    this.contentTypes.set(1, { id: 1, name: "Game" });
    this.contentTypes.set(2, { id: 2, name: "Lobby" });
    this.contentTypes.set(3, { id: 3, name: "Other" });

    // Platforms
    this.platforms.set(1, { id: 1, code: "WEB", name: "Web" });
    this.platforms.set(2, { id: 2, code: "MOBILE", name: "Mobile" });
    this.platforms.set(3, { id: 3, code: "DESKTOP", name: "Desktop" });

    // Launch Types
    this.launchTypes.set(1, { id: 1, code: "INSTANT", name: "Instant Play" });
    this.launchTypes.set(2, { id: 2, code: "DOWNLOAD", name: "Download" });

    // Languages
    this.languages.set(1, { id: 1, code: "EN", name: "English" });
    this.languages.set(2, { id: 2, code: "ES", name: "Spanish" });
    this.languages.set(3, { id: 3, code: "FR", name: "French" });

    // Sample Games
    this.games.set(1, { id: 1, gameName: "Sweet Bonanza", gameCode: "SB001", provider: "PRA", createdAt: new Date() });
    this.games.set(2, { id: 2, gameName: "Book of Dead", gameCode: "BOD001", provider: "PRA", createdAt: new Date() });
    this.games.set(3, { id: 3, gameName: "Lightning Roulette", gameCode: "LR001", provider: "EVP", createdAt: new Date() });

    // Sample Accounts
    this.accounts.set(1, {
      id: 1,
      accountName: "TestPlayer001",
      accountAgent: "TestAgent",
      accountAgentClient: "client_123",
      currency: "USD",
      endpointId: 1,
      dataCenter: "JPP2",
      gameProviderID: "PRA",
      accountType: "Real",
      dc: "TNG",
      mgPlayerID: "MG001",
      registeredCasinoID: "REG001",
      networkID: "NET001",
      baseUrl: "https://api.test.com",
      playerID: "PLAYER001",
      agentID: "AGENT001",
      createdAt: new Date()
    });
    
    // Add more sample accounts with different currencies
    this.accounts.set(2, {
      id: 2,
      accountName: "TestPlayer002",
      accountAgent: "TestAgent2",
      accountAgentClient: "client_456",
      currency: "EUR",
      endpointId: 2,
      dataCenter: "JPP3",
      gameProviderID: "SMG",
      accountType: "Real",
      dc: "JPP3",
      mgPlayerID: "MG002",
      registeredCasinoID: "REG002",
      networkID: "NET002",
      baseUrl: "https://api.test2.com",
      playerID: "PLAYER002",
      agentID: "AGENT002",
      createdAt: new Date()
    });

    // Add AUD currency accounts for testing
    this.accounts.set(3, {
      id: 3,
      accountName: "AUD_Player_001",
      accountAgent: "AUD_Agent",
      accountAgentClient: "aud_client",
      currency: "AUD",
      endpointId: 1,
      dataCenter: "JPP2",
      gameProviderID: "SMG",
      accountType: "Real",
      dc: "JPP2",
      mgPlayerID: "AUD001",
      registeredCasinoID: "AUD_REG001",
      networkID: "AUD_NET001",
      baseUrl: "https://api.aud.com",
      playerID: "AUD_PLAYER001",
      agentID: "AUD_AGENT001",
      createdAt: new Date()
    });

    this.accounts.set(4, {
      id: 4,
      accountName: "AUD_Player_002",
      accountAgent: "AUD_Agent2",
      accountAgentClient: "aud_client2",
      currency: "AUD",
      endpointId: 3,
      dataCenter: "JPP2",
      gameProviderID: "PRA",
      accountType: "Real",
      dc: "JPP2",
      mgPlayerID: "AUD002",
      registeredCasinoID: "AUD_REG002",
      networkID: "AUD_NET002",
      baseUrl: "https://api.aud2.com",
      playerID: "AUD_PLAYER002",
      agentID: "AUD_AGENT002",
      createdAt: new Date()
    });

    // Add BRL currency account for testing
    this.accounts.set(5, {
      id: 5,
      accountName: "BRL_Player_001",
      accountAgent: "BRL_Agent",
      accountAgentClient: "brl_client",
      currency: "BRL",
      endpointId: 2,
      dataCenter: "JPP3",
      gameProviderID: "SMG",
      accountType: "Real",
      dc: "JPP3",
      mgPlayerID: "BRL001",
      registeredCasinoID: "BRL_REG001",
      networkID: "BRL_NET001",
      baseUrl: "https://api.brl.com",
      playerID: "BRL_PLAYER001",
      agentID: "BRL_AGENT001",
      createdAt: new Date()
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentId++;
    const user: User = {
      ...insertUser,
      role: insertUser.role || "viewer",
      suspended: insertUser.suspended ?? false,
      id,
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }

  async updateUserRole(id: number, role: string): Promise<User | undefined> {
    const user = this.users.get(id);
    if (user) {
      const updatedUser = { ...user, role };
      this.users.set(id, updatedUser);
      return updatedUser;
    }
    return undefined;
  }

  async updateUserPassword(id: number, password: string): Promise<User | undefined> {
    const user = this.users.get(id);
    if (user) {
      const updatedUser = { ...user, password };
      this.users.set(id, updatedUser);
      return updatedUser;
    }
    return undefined;
  }

  async updateUserSuspended(id: number, suspended: boolean): Promise<User | undefined> {
    const user = this.users.get(id);
    if (user) {
      const updatedUser = { ...user, suspended };
      this.users.set(id, updatedUser);
      return updatedUser;
    }
    return undefined;
  }

  async deleteUser(id: number): Promise<boolean> {
    return this.users.delete(id);
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async getAllGames(): Promise<Game[]> {
    return Array.from(this.games.values());
  }

  async createGame(insertGame: InsertGame): Promise<Game> {
    const id = this.currentId++;
    const game: Game = { 
      ...insertGame, 
      id, 
      createdAt: new Date() 
    };
    this.games.set(id, game);
    return game;
  }

  async getGamesByProvider(provider: string): Promise<Game[]> {
    return Array.from(this.games.values()).filter(game => 
      provider === "All" || game.provider === provider
    );
  }

  async getAllAccounts(): Promise<Account[]> {
    return Array.from(this.accounts.values());
  }

  async createAccount(insertAccount: InsertAccount): Promise<Account> {
    const id = this.currentId++;
    const account: Account = { 
      ...insertAccount,
      accountAgent: insertAccount.accountAgent || null,
      accountAgentClient: insertAccount.accountAgentClient || null,
      gameProviderID: insertAccount.gameProviderID || null,
      accountType: insertAccount.accountType || null,
      dc: insertAccount.dc || null,
      mgPlayerID: insertAccount.mgPlayerID || null,
      registeredCasinoID: insertAccount.registeredCasinoID || null,
      networkID: insertAccount.networkID || null,
      baseUrl: insertAccount.baseUrl || null,
      playerID: insertAccount.playerID || null,
      agentID: insertAccount.agentID || null,
      id, 
      createdAt: new Date() 
    };
    this.accounts.set(id, account);
    return account;
  }

  async getAccountsByFilters(filters: {
    currency?: string;
    provider?: string;
    endpoint?: string;
    endpointId?: number;
    dataCenter?: string;
    dc?: string;
  }): Promise<Account[]> {
    return Array.from(this.accounts.values()).filter(account => {
      // Filter by currency: match the currency field value from the accounts table
      if (filters.currency && account.currency !== filters.currency) return false;
      if (filters.endpointId && account.endpointId !== filters.endpointId) return false;
      if (filters.dataCenter && account.dataCenter !== filters.dataCenter) return false;
      if (filters.dc && account.dc !== filters.dc) return false;
      return true;
    });
  }

  async createAuditLog(insertLog: InsertAuditLog): Promise<AuditLog> {
    const id = this.currentId++;
    const log: AuditLog = { 
      ...insertLog,
      userId: insertLog.userId || null,
      entityId: insertLog.entityId || null,
      id, 
      timestamp: new Date() 
    };
    this.auditLogs.set(id, log);
    return log;
  }

  async getAuditLogs(filters?: {
    actionType?: string;
    entityType?: string;
    userEmail?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    let logs = Array.from(this.auditLogs.values());
    
    if (filters) {
      if (filters.actionType) {
        logs = logs.filter(log => log.actionType === filters.actionType);
      }
      if (filters.entityType) {
        logs = logs.filter(log => log.entityType === filters.entityType);
      }
      if (filters.userEmail) {
        logs = logs.filter(log => log.userEmail.includes(filters.userEmail!));
      }
    }

    logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    const total = logs.length;
    const limit = filters?.limit || 10;
    const offset = filters?.offset || 0;
    
    logs = logs.slice(offset, offset + limit);

    return { logs, total };
  }

  async getGameProviders(): Promise<GameProvider[]> {
    return Array.from(this.gameProviders.values());
  }

  async getEndpoints(providerId?: number, dataCenter?: string): Promise<Endpoint[]> {
    let endpoints = Array.from(this.endpoints.values());
    
    if (providerId) {
      endpoints = endpoints.filter(e => e.providerId === providerId);
    }
    
    if (dataCenter) {
      endpoints = endpoints.filter(e => e.dataCenter === dataCenter);
    }
    
    return endpoints;
  }

  async getCurrencies(): Promise<Currency[]> {
    return Array.from(this.currencies.values());
  }

  async getContentTypes(): Promise<ContentType[]> {
    return Array.from(this.contentTypes.values());
  }

  async getPlatforms(): Promise<Platform[]> {
    return Array.from(this.platforms.values());
  }

  async getLaunchTypes(): Promise<LaunchType[]> {
    return Array.from(this.launchTypes.values());
  }

  async getLanguages(): Promise<Language[]> {
    return Array.from(this.languages.values());
  }

  async getGameProvider(id: number): Promise<GameProvider | undefined> {
    return this.gameProviders.get(id);
  }

  async createGameProvider(data: Omit<GameProvider, 'id'>): Promise<GameProvider> {
    const id = this.currentId++;
    const provider: GameProvider = { ...data, id };
    this.gameProviders.set(id, provider);
    return provider;
  }

  async updateGameProvider(id: number, data: Partial<GameProvider>): Promise<GameProvider | undefined> {
    const provider = this.gameProviders.get(id);
    if (!provider) return undefined;
    const updated = { ...provider, ...data };
    this.gameProviders.set(id, updated);
    return updated;
  }

  async deleteGameProvider(id: number): Promise<boolean> {
    return this.gameProviders.delete(id);
  }

  async getEndpoint(id: number): Promise<Endpoint | undefined> {
    return this.endpoints.get(id);
  }

  async createEndpoint(data: Omit<Endpoint, 'id'>): Promise<Endpoint> {
    const id = this.currentId++;
    const endpoint: Endpoint = { ...data, id };
    this.endpoints.set(id, endpoint);
    return endpoint;
  }

  async updateEndpoint(id: number, data: Partial<Endpoint>): Promise<Endpoint | undefined> {
    const endpoint = this.endpoints.get(id);
    if (!endpoint) return undefined;
    const updated = { ...endpoint, ...data };
    this.endpoints.set(id, updated);
    return updated;
  }

  async deleteEndpoint(id: number): Promise<boolean> {
    return this.endpoints.delete(id);
  }

  async getCurrency(id: number): Promise<Currency | undefined> {
    return this.currencies.get(id);
  }

  async createCurrency(data: Omit<Currency, 'id'>): Promise<Currency> {
    const id = this.currentId++;
    const currency: Currency = { ...data, id };
    this.currencies.set(id, currency);
    return currency;
  }

  async updateCurrency(id: number, data: Partial<Currency>): Promise<Currency | undefined> {
    const currency = this.currencies.get(id);
    if (!currency) return undefined;
    const updated = { ...currency, ...data };
    this.currencies.set(id, updated);
    return updated;
  }

  async deleteCurrency(id: number): Promise<boolean> {
    return this.currencies.delete(id);
  }

  async getContentType(id: number): Promise<ContentType | undefined> {
    return this.contentTypes.get(id);
  }

  async createContentType(data: Omit<ContentType, 'id'>): Promise<ContentType> {
    const id = this.currentId++;
    const contentType: ContentType = { ...data, id };
    this.contentTypes.set(id, contentType);
    return contentType;
  }

  async updateContentType(id: number, data: Partial<ContentType>): Promise<ContentType | undefined> {
    const contentType = this.contentTypes.get(id);
    if (!contentType) return undefined;
    const updated = { ...contentType, ...data };
    this.contentTypes.set(id, updated);
    return updated;
  }

  async deleteContentType(id: number): Promise<boolean> {
    return this.contentTypes.delete(id);
  }

  async getPlatform(id: number): Promise<Platform | undefined> {
    return this.platforms.get(id);
  }

  async createPlatform(data: Omit<Platform, 'id'>): Promise<Platform> {
    const id = this.currentId++;
    const platform: Platform = { ...data, id };
    this.platforms.set(id, platform);
    return platform;
  }

  async updatePlatform(id: number, data: Partial<Platform>): Promise<Platform | undefined> {
    const platform = this.platforms.get(id);
    if (!platform) return undefined;
    const updated = { ...platform, ...data };
    this.platforms.set(id, updated);
    return updated;
  }

  async deletePlatform(id: number): Promise<boolean> {
    return this.platforms.delete(id);
  }

  async getLaunchType(id: number): Promise<LaunchType | undefined> {
    return this.launchTypes.get(id);
  }

  async createLaunchType(data: Omit<LaunchType, 'id'>): Promise<LaunchType> {
    const id = this.currentId++;
    const launchType: LaunchType = { ...data, id };
    this.launchTypes.set(id, launchType);
    return launchType;
  }

  async updateLaunchType(id: number, data: Partial<LaunchType>): Promise<LaunchType | undefined> {
    const launchType = this.launchTypes.get(id);
    if (!launchType) return undefined;
    const updated = { ...launchType, ...data };
    this.launchTypes.set(id, updated);
    return updated;
  }

  async deleteLaunchType(id: number): Promise<boolean> {
    return this.launchTypes.delete(id);
  }

  async getLanguage(id: number): Promise<Language | undefined> {
    return this.languages.get(id);
  }

  async createLanguage(data: Omit<Language, 'id'>): Promise<Language> {
    const id = this.currentId++;
    const language: Language = { ...data, id };
    this.languages.set(id, language);
    return language;
  }

  async updateLanguage(id: number, data: Partial<Language>): Promise<Language | undefined> {
    const language = this.languages.get(id);
    if (!language) return undefined;
    const updated = { ...language, ...data };
    this.languages.set(id, updated);
    return updated;
  }

  async deleteLanguage(id: number): Promise<boolean> {
    return this.languages.delete(id);
  }

  async getGame(id: number): Promise<Game | undefined> {
    return this.games.get(id);
  }

  async updateGame(id: number, data: Partial<Game>): Promise<Game | undefined> {
    const game = this.games.get(id);
    if (!game) return undefined;
    const updated = { ...game, ...data };
    this.games.set(id, updated);
    return updated;
  }

  async deleteGame(id: number): Promise<boolean> {
    return this.games.delete(id);
  }

  async getAccount(id: number): Promise<Account | undefined> {
    return this.accounts.get(id);
  }

  async updateAccount(id: number, data: Partial<Account>): Promise<Account | undefined> {
    const account = this.accounts.get(id);
    if (!account) return undefined;
    const updated = { ...account, ...data };
    this.accounts.set(id, updated);
    return updated;
  }

  async deleteAccount(id: number): Promise<boolean> {
    return this.accounts.delete(id);
  }

  async getSamlSettings(): Promise<SamlSettings | undefined> {
    return this.samlSettings;
  }

  async createSamlSettings(data: InsertSamlSettings): Promise<SamlSettings> {
    const settings: SamlSettings = {
      id: 1,
      metadataUrl: data.metadataUrl || null,
      ssoUrl: data.ssoUrl,
      issuer: data.issuer,
      certificate: data.certificate,
      enabled: data.enabled ?? true,
      autoProvision: data.autoProvision ?? true,
      lastTestedAt: null,
      lastTestResult: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.samlSettings = settings;
    return settings;
  }

  async updateSamlSettings(data: UpdateSamlSettings): Promise<SamlSettings | undefined> {
    if (!this.samlSettings) return undefined;
    this.samlSettings = {
      ...this.samlSettings,
      ...data,
      updatedAt: new Date()
    };
    return this.samlSettings;
  }

  async updateSamlTestResult(result: { lastTestedAt: Date; lastTestResult: string }): Promise<void> {
    if (this.samlSettings) {
      this.samlSettings = {
        ...this.samlSettings,
        ...result,
        updatedAt: new Date()
      };
    }
  }

  // Notification settings operations
  async getNotificationSettings(): Promise<NotificationSettings | undefined> {
    return this.notificationSettingsData;
  }

  async createNotificationSettings(data: InsertNotificationSettings): Promise<NotificationSettings> {
    const settings: NotificationSettings = {
      id: 1,
      emailEnabled: data.emailEnabled ?? false,
      emailRecipients: data.emailRecipients ?? [],
      notifyOnUserCreation: data.notifyOnUserCreation ?? false,
      notifyOnUserDeletion: data.notifyOnUserDeletion ?? false,
      notifyOnRoleChange: data.notifyOnRoleChange ?? false,
      notifyOnSamlLogin: data.notifyOnSamlLogin ?? false,
      notifyOnFailedLogin: data.notifyOnFailedLogin ?? false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.notificationSettingsData = settings;
    return settings;
  }

  async updateNotificationSettings(data: UpdateNotificationSettings): Promise<NotificationSettings | undefined> {
    if (!this.notificationSettingsData) {
      // Create default settings if they don't exist
      return this.createNotificationSettings(data as InsertNotificationSettings);
    }
    this.notificationSettingsData = {
      ...this.notificationSettingsData,
      ...data,
      updatedAt: new Date()
    };
    return this.notificationSettingsData;
  }

  // Webhook operations
  async getAllWebhooks(): Promise<Webhook[]> {
    return Array.from(this.webhooks.values());
  }

  async getWebhook(id: number): Promise<Webhook | undefined> {
    return this.webhooks.get(id);
  }

  async createWebhook(data: InsertWebhook): Promise<Webhook> {
    const id = this.currentId++;
    // Exclude timestamp fields from incoming data
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const webhook: Webhook = {
      id,
      name: cleanData.name,
      url: cleanData.url,
      events: cleanData.events ?? [],
      enabled: cleanData.enabled ?? true,
      secret: cleanData.secret || null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.webhooks.set(id, webhook);
    return webhook;
  }

  async updateWebhook(id: number, data: UpdateWebhook): Promise<Webhook | undefined> {
    const existing = this.webhooks.get(id);
    if (!existing) return undefined;

    // Exclude timestamp fields from incoming data
    const { createdAt, updatedAt, ...cleanData } = data as any;
    const updated: Webhook = {
      ...existing,
      ...cleanData,
      id,
      updatedAt: new Date()
    };
    this.webhooks.set(id, updated);
    return updated;
  }

  async deleteWebhook(id: number): Promise<boolean> {
    return this.webhooks.delete(id);
  }

  // Role operations
  async getAllRoles(): Promise<Role[]> {
    return Array.from(this.roles.values());
  }

  async getRole(id: number): Promise<Role | undefined> {
    return this.roles.get(id);
  }

  async getRoleByKey(key: string): Promise<Role | undefined> {
    return Array.from(this.roles.values()).find(role => role.key === key);
  }

  async createRole(data: InsertRole): Promise<Role> {
    const id = this.currentId++;
    const role: Role = {
      id,
      key: data.key,
      name: data.name,
      description: data.description,
      permissions: data.permissions,
      isSystem: data.isSystem ?? false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.roles.set(id, role);
    return role;
  }

  async updateRole(id: number, data: UpdateRole): Promise<Role | undefined> {
    const existing = this.roles.get(id);
    if (!existing) return undefined;
    
    const updated: Role = {
      ...existing,
      ...data,
      id,
      updatedAt: new Date()
    };
    this.roles.set(id, updated);
    return updated;
  }

  async deleteRole(id: number): Promise<boolean> {
    const role = this.roles.get(id);
    if (!role || role.isSystem) return false; // Cannot delete system roles
    return this.roles.delete(id);
  }

  // Role group mapping operations
  async getAllRoleGroupMappings(): Promise<RoleGroupMapping[]> {
    return Array.from(this.roleGroupMappings.values());
  }

  async getRoleGroupMappingsByRole(roleKey: string): Promise<RoleGroupMapping[]> {
    return Array.from(this.roleGroupMappings.values()).filter(
      mapping => mapping.roleKey === roleKey
    );
  }

  async createRoleGroupMapping(data: InsertRoleGroupMapping): Promise<RoleGroupMapping> {
    const id = this.currentId++;
    const mapping: RoleGroupMapping = {
      id,
      roleKey: data.roleKey,
      oktaGroup: data.oktaGroup,
      createdAt: new Date()
    };
    this.roleGroupMappings.set(id, mapping);
    return mapping;
  }

  async deleteRoleGroupMapping(id: number): Promise<boolean> {
    return this.roleGroupMappings.delete(id);
  }

  async getRoleByOktaGroup(oktaGroup: string): Promise<string | undefined> {
    const mapping = Array.from(this.roleGroupMappings.values()).find(
      m => m.oktaGroup === oktaGroup
    );
    return mapping?.roleKey;
  }

  // Session settings operations
  async getSessionSettings(): Promise<SessionSettings | undefined> {
    return this.sessionSettingsData;
  }

  async createSessionSettings(data: InsertSessionSettings): Promise<SessionSettings> {
    const settings: SessionSettings = {
      id: 1,
      sessionTimeout: data.sessionTimeout ?? 30,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.sessionSettingsData = settings;
    return settings;
  }

  async updateSessionSettings(data: UpdateSessionSettings): Promise<SessionSettings | undefined> {
    if (!this.sessionSettingsData) {
      // Create default settings if they don't exist
      return this.createSessionSettings(data as InsertSessionSettings);
    }
    this.sessionSettingsData = {
      ...this.sessionSettingsData,
      ...data,
      updatedAt: new Date()
    };
    return this.sessionSettingsData;
  }
}

// Use database storage if available, otherwise fall back to memory storage
// Note: DATABASE_URL is injected by Replit's PostgreSQL integration
import { db } from "./db";
export const storage = db ? new DatabaseStorage() : new MemStorage();
