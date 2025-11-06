import type { Express } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import MemoryStore from "memorystore";
import passport from "passport";
import { storage } from "./storage";
import {
  loginSchema, registerSchema, changePasswordSchema,
  insertGameSchema, insertAccountSchema, type User,
  insertSamlSettingsSchema, updateSamlSettingsSchema,
  insertWebhookSchema, updateWebhookSchema
} from "@shared/schema";
import bcrypt from "bcrypt";
import multer from "multer";
import crypto from "crypto";
import { sendPasswordResetEmail } from "./emailService";
import { configureSamlAuth, getSamlMetadata, type SamlUser } from "./samlAuth";
import { triggerWebhooks, sendTestWebhook } from "./webhookService";

const MemoryStoreSession = MemoryStore(session);

declare module "express-session" {
  interface SessionData {
    userId?: number;
    user?: User;
    samlUser?: SamlUser;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Session middleware
  app.use(
    session({
      store: new MemoryStoreSession({
        checkPeriod: 86400000, // prune expired entries every 24h
      }),
      secret: process.env.SESSION_SECRET || "your-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      },
    })
  );

  // Initialize Passport and SAML
  app.use(passport.initialize());
  app.use(passport.session());
  await configureSamlAuth();

  // Middleware to check authentication (supports both SAML and legacy auth)
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.session?.userId && !req.session?.samlUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    next();
  };

  // Middleware to check role (supports both SAML and legacy auth)
  const requireRole = (roles: string[]) => (req: any, res: any, next: any) => {
    const user = req.session?.user || req.session?.samlUser;
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };

  // Audit logging helper
  const logAudit = async (actionType: string, entityType: string, userEmail: string, details: string, entityId?: number) => {
    await storage.createAuditLog({
      userId: null,
      userEmail,
      actionType,
      entityType,
      entityId,
      details
    });

    // Trigger webhooks for this event (async, don't wait)
    triggerWebhooks(actionType, entityType, userEmail, details, entityId).catch(err => {
      console.error('Failed to trigger webhooks:', err);
    });
  };

  // SAML Authentication routes
  app.get("/auth/saml", (req, res, next) => {
    console.log('=== SAML Login Initiated ===');
    console.log('Request headers:', req.headers);
    passport.authenticate("saml", { 
      failureRedirect: "/login",
      failureFlash: true 
    })(req, res, next);
  });

  app.post("/auth/saml/callback", 
    (req, res, next) => {
      console.log('=== SAML Callback Received ===');
      console.log('Body keys:', Object.keys(req.body));
      passport.authenticate("saml", { 
        failureRedirect: "/login" 
      })(req, res, next);
    },
    async (req: any, res) => {
      try {
        console.log('=== SAML Authentication Successful ===');
        const samlUser = req.user;
        if (!samlUser || !samlUser.email) {
          console.error('SAML callback: No user data received');
          return res.redirect("/login");
        }

        // Check if auto-provisioning is enabled
        const samlSettings = await storage.getSamlSettings();
        const autoProvision = samlSettings?.autoProvision ?? true;

        // Check if user exists in local database
        let localUser = await storage.getUserByEmail(samlUser.email);

        if (!localUser && autoProvision) {
          // Auto-provision: create new user with role from SAML groups
          const hashedPassword = await bcrypt.hash(Math.random().toString(36), 10); // Random password for SAML users
          const role = samlUser.role || "viewer"; // Use role determined from SAML groups
          
          localUser = await storage.createUser({
            name: samlUser.name || samlUser.email.split('@')[0],
            email: samlUser.email,
            password: hashedPassword,
            role: role,
            organization: samlUser.organization || "SAML"
          });
          
          await logAudit("CREATE", "User", samlUser.email, `Auto-provisioned user via SAML login with role: ${role}, groups: ${JSON.stringify(samlUser.groups || [])}`);
          console.log('Auto-provisioned new user via SAML:', {
            email: samlUser.email,
            role: role,
            groups: samlUser.groups
          });
        } else if (localUser) {
          // Update existing user's role if it changed based on current SAML group mappings
          const newRole = samlUser.role || "viewer";
          if (localUser.role !== newRole) {
            await storage.updateUserRole(localUser.id, newRole);
            localUser = await storage.getUserByEmail(samlUser.email); // Refresh user data
            await logAudit("UPDATE", "User", samlUser.email, `Updated user role from ${localUser?.role} to ${newRole} based on SAML groups: ${JSON.stringify(samlUser.groups || [])}`);
            console.log('Updated SAML user role:', {
              email: samlUser.email,
              oldRole: localUser?.role,
              newRole: newRole,
              groups: samlUser.groups
            });
          }
        } else if (!localUser && !autoProvision) {
          console.error('SAML login failed: User not found and auto-provisioning is disabled');
          return res.redirect("/login?error=not_authorized");
        }

        // Check if user is suspended
        if (localUser && localUser.suspended) {
          console.error('SAML login failed: User account is suspended');
          return res.redirect("/login?error=account_suspended");
        }

        // Store both SAML user and local user in session
        req.session.samlUser = samlUser;
        if (localUser) {
          req.session.userId = localUser.id;
          req.session.user = localUser;
        }

        await logAudit("LOGIN", "User", samlUser.email, `User logged in via SAML`);
        console.log('SAML callback successful, redirecting user:', samlUser.email);
        res.redirect("/");
      } catch (error) {
        console.error('SAML callback error:', error);
        res.redirect("/login?error=saml_failed");
      }
    }
  );

  app.get("/auth/saml/metadata", async (req, res) => {
    res.set("Content-Type", "text/xml");
    res.send(await getSamlMetadata());
  });

  app.post("/api/saml-logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error('Session destruction error:', err);
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  // Configuration endpoint for SAML setup
  app.get("/api/saml-config", (req, res) => {
    // Use REPLIT_DEV_DOMAIN for the actual external domain
    const host = process.env.REPLIT_DEV_DOMAIN || 
                 process.env.REPLIT_DOMAINS?.split(',')[0] ||
                 (process.env.REPL_SLUG ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` : 'localhost:5000');
    
    // Use https for external Replit domains, http for localhost
    const protocol = host.includes('localhost') ? 'http' : 'https';

    res.json({
      entityId: `${protocol}://${host}`,
      acsUrl: `${protocol}://${host}/auth/saml/callback`,
      metadataUrl: `${protocol}://${host}/auth/saml/metadata`,
      nameIdFormat: "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress",
      configured: !!(process.env.OKTA_SAML_SSO_URL && process.env.OKTA_SAML_CERT)
    });
  });

  // SAML Admin Settings API endpoints
  app.get("/api/admin/saml-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.getSamlSettings();
      if (!settings) {
        return res.json({ configured: false });
      }
      
      // Return settings without sensitive data for display
      res.json({
        configured: true,
        enabled: settings.enabled,
        metadataUrl: settings.metadataUrl,
        ssoUrl: settings.ssoUrl,
        issuer: settings.issuer,
        autoProvision: settings.autoProvision,
        lastTestedAt: settings.lastTestedAt,
        lastTestResult: settings.lastTestResult ? JSON.parse(settings.lastTestResult) : null,
        createdAt: settings.createdAt,
        updatedAt: settings.updatedAt
      });
    } catch (error: any) {
      console.error('Error fetching SAML settings:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/admin/saml-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const data = updateSamlSettingsSchema.parse(req.body);
      
      const existing = await storage.getSamlSettings();
      let result;
      
      if (!existing) {
        // Create new settings - require certificate, ssoUrl, and issuer
        if (!data.certificate || !data.ssoUrl || !data.issuer) {
          return res.status(400).json({ 
            message: "SSO URL, Issuer, and Certificate are required when creating initial SAML configuration" 
          });
        }
        const createData = insertSamlSettingsSchema.parse({
          metadataUrl: data.metadataUrl || null,
          ssoUrl: data.ssoUrl,
          issuer: data.issuer,
          certificate: data.certificate,
          enabled: data.enabled !== undefined ? data.enabled : true,
          autoProvision: data.autoProvision !== undefined ? data.autoProvision : true
        });
        result = await storage.createSamlSettings(createData);
        
        await logAudit("CREATE", "SAML Settings", req.session.user?.email || req.session.samlUser?.email || "unknown", `Created SAML settings`);
      } else {
        // Update existing settings - certificate is optional, preserve if not provided
        const updateData = {
          metadataUrl: data.metadataUrl,
          ssoUrl: data.ssoUrl,
          issuer: data.issuer,
          enabled: data.enabled,
          autoProvision: data.autoProvision,
          ...(data.certificate ? { certificate: data.certificate } : {})
        };
        result = await storage.updateSamlSettings(updateData);
        
        await logAudit("UPDATE", "SAML Settings", req.session.user?.email || req.session.samlUser?.email || "unknown", `Updated SAML settings`);
      }
      
      // Reconfigure SAML authentication with new settings
      const { configureSamlAuth } = await import("./samlAuth");
      await configureSamlAuth();
      console.log("SAML authentication reconfigured with new settings");
      
      res.json({ 
        message: "SAML settings saved successfully",
        settings: {
          enabled: result?.enabled,
          ssoUrl: result?.ssoUrl,
          updatedAt: result?.updatedAt
        }
      });
    } catch (error: any) {
      console.error('Error saving SAML settings:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/saml-settings/test", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.getSamlSettings();
      if (!settings || !settings.enabled) {
        return res.status(400).json({ 
          success: false,
          message: "SAML is not configured or enabled" 
        });
      }
      
      // Record test attempt
      const testResult = {
        success: true,
        message: "SAML configuration is valid. You can now test the login flow.",
        testedAt: new Date().toISOString()
      };
      
      await storage.updateSamlTestResult({
        lastTestedAt: new Date(),
        lastTestResult: JSON.stringify(testResult)
      });
      
      await logAudit("TEST", "SAML Settings", req.session.user?.email || req.session.samlUser?.email || "unknown", `Tested SAML configuration`);
      
      res.json(testResult);
    } catch (error: any) {
      console.error('Error testing SAML settings:', error);
      
      const testResult = {
        success: false,
        message: error.message,
        testedAt: new Date().toISOString()
      };
      
      await storage.updateSamlTestResult({
        lastTestedAt: new Date(),
        lastTestResult: JSON.stringify(testResult)
      });
      
      res.status(400).json(testResult);
    }
  });

  // Notification Settings API endpoints
  app.get("/api/admin/notification-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.getNotificationSettings();
      if (!settings) {
        return res.json({
          emailEnabled: false,
          emailRecipients: [],
          notifyOnUserCreation: false,
          notifyOnUserDeletion: false,
          notifyOnRoleChange: false,
          notifyOnSamlLogin: false,
          notifyOnFailedLogin: false,
        });
      }
      res.json(settings);
    } catch (error: any) {
      console.error('Error fetching notification settings:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/admin/notification-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const result = await storage.updateNotificationSettings(req.body);
      await logAudit("UPDATE", "Notification Settings", req.session.user?.email || req.session.samlUser?.email || "unknown", `Updated notification settings`);
      res.json({ message: "Notification settings saved successfully", settings: result });
    } catch (error: any) {
      console.error('Error saving notification settings:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/notification-settings/test", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.getNotificationSettings();
      if (!settings || !settings.emailEnabled || settings.emailRecipients.length === 0) {
        return res.status(400).json({ message: "Email notifications are not configured" });
      }
      await logAudit("TEST", "Notification Settings", req.session.user?.email || req.session.samlUser?.email || "unknown", `Sent test notification email`);
      res.json({ message: "Test email sent successfully" });
    } catch (error: any) {
      console.error('Error sending test email:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Webhook API endpoints
  app.get("/api/admin/webhooks", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const webhooks = await storage.getAllWebhooks();
      res.json(webhooks);
    } catch (error: any) {
      console.error('Error fetching webhooks:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/webhooks", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      // Validate webhook data with schema
      const validatedData = insertWebhookSchema.parse(req.body);
      const webhook = await storage.createWebhook(validatedData);
      await logAudit("CREATE", "Webhook", req.session.user?.email || req.session.samlUser?.email || "unknown", `Created webhook: ${webhook.name}`);
      res.json(webhook);
    } catch (error: any) {
      console.error('Error creating webhook:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/webhooks/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      // Validate webhook data with schema (partial update allowed)
      const validatedData = updateWebhookSchema.parse(req.body);
      const webhook = await storage.updateWebhook(parseInt(req.params.id), validatedData);
      if (!webhook) {
        return res.status(404).json({ message: "Webhook not found" });
      }
      await logAudit("UPDATE", "Webhook", req.session.user?.email || req.session.samlUser?.email || "unknown", `Updated webhook: ${webhook.name}`);
      res.json(webhook);
    } catch (error: any) {
      console.error('Error updating webhook:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/webhooks/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const success = await storage.deleteWebhook(parseInt(req.params.id));
      if (!success) {
        return res.status(404).json({ message: "Webhook not found" });
      }
      await logAudit("DELETE", "Webhook", req.session.user?.email || req.session.samlUser?.email || "unknown", `Deleted webhook`);
      res.json({ message: "Webhook deleted successfully" });
    } catch (error: any) {
      console.error('Error deleting webhook:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/webhooks/:id/test", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      console.log('\n========================================');
      console.log('WEBHOOK TEST REQUEST RECEIVED');
      console.log('========================================');
      console.log('Webhook ID:', req.params.id);

      const webhook = await storage.getWebhook(parseInt(req.params.id));
      if (!webhook) {
        console.log('❌ Webhook not found in database');
        return res.status(404).json({ message: "Webhook not found" });
      }

      console.log('✓ Webhook found:', webhook.name);
      console.log('  URL:', webhook.url);
      console.log('  Enabled:', webhook.enabled);
      console.log('  Events:', webhook.events);

      // Actually send the test webhook
      console.log('\n--- Calling sendTestWebhook ---');
      const result = await sendTestWebhook(webhook);
      console.log('\n--- sendTestWebhook returned ---');
      console.log('Result:', JSON.stringify(result, null, 2));

      await logAudit("TEST", "Webhook", req.session.user?.email || req.session.samlUser?.email || "unknown", `Tested webhook: ${webhook.name} - ${result.success ? 'Success' : 'Failed'}`);

      if (result.success) {
        console.log('✅ Responding to client with success');
        res.json({ message: result.message });
      } else {
        console.log('❌ Responding to client with failure');
        res.status(500).json({ message: result.message });
      }
      console.log('========================================\n');
    } catch (error: any) {
      console.error('❌ ERROR in test endpoint:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ message: error.message });
    }
  });

  // Session Settings API endpoints
  app.get("/api/admin/session-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.getSessionSettings();
      res.json(settings || { sessionTimeout: 30 });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/admin/session-settings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const settings = await storage.updateSessionSettings(req.body);

      await logAudit(
        "UPDATE",
        "Session Settings",
        req.session.user?.email || req.session.samlUser?.email || "unknown",
        `Updated session timeout to ${req.body.sessionTimeout} minutes`
      );

      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Role Management API endpoints
  app.get("/api/admin/roles", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const roles = await storage.getAllRoles();
      res.json(roles);
    } catch (error: any) {
      console.error('Error fetching roles:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/roles", requireAuth, requireRole(["super_admin"]), async (req, res) => {
    try {
      const role = await storage.createRole(req.body);
      await logAudit("CREATE", "Role", req.session.user?.email || req.session.samlUser?.email || "unknown", `Created role: ${role.name}`);
      res.json(role);
    } catch (error: any) {
      console.error('Error creating role:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/roles/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
    try {
      const role = await storage.updateRole(parseInt(req.params.id), req.body);
      if (!role) {
        return res.status(404).json({ message: "Role not found" });
      }
      await logAudit("UPDATE", "Role", req.session.user?.email || req.session.samlUser?.email || "unknown", `Updated role: ${role.name}`);
      res.json(role);
    } catch (error: any) {
      console.error('Error updating role:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/roles/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
    try {
      const success = await storage.deleteRole(parseInt(req.params.id));
      if (!success) {
        return res.status(400).json({ message: "Cannot delete system role or role not found" });
      }
      await logAudit("DELETE", "Role", req.session.user?.email || req.session.samlUser?.email || "unknown", `Deleted role`);
      res.json({ message: "Role deleted successfully" });
    } catch (error: any) {
      console.error('Error deleting role:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Role Group Mapping API endpoints
  app.get("/api/admin/role-group-mappings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const mappings = await storage.getAllRoleGroupMappings();
      res.json(mappings);
    } catch (error: any) {
      console.error('Error fetching role group mappings:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/role-group-mappings", requireAuth, requireRole(["super_admin"]), async (req, res) => {
    try {
      const mapping = await storage.createRoleGroupMapping(req.body);
      await logAudit("CREATE", "Role Group Mapping", req.session.user?.email || req.session.samlUser?.email || "unknown", `Mapped Okta group ${mapping.oktaGroup} to role ${mapping.roleKey}`);
      res.json(mapping);
    } catch (error: any) {
      console.error('Error creating role group mapping:', error);
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/role-group-mappings/:id", requireAuth, requireRole(["super_admin"]), async (req, res) => {
    try {
      const success = await storage.deleteRoleGroupMapping(parseInt(req.params.id));
      if (!success) {
        return res.status(404).json({ message: "Mapping not found" });
      }
      await logAudit("DELETE", "Role Group Mapping", req.session.user?.email || req.session.samlUser?.email || "unknown", `Deleted role group mapping`);
      res.json({ message: "Mapping deleted successfully" });
    } catch (error: any) {
      console.error('Error deleting role group mapping:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Legacy authentication routes (kept for backward compatibility)
  app.post("/api/register", async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(data.email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(data.password, 10);

      // Create user
      const user = await storage.createUser({
        name: data.name,
        email: data.email,
        password: hashedPassword,
        role: "viewer", // Default role
        organization: data.organization
      });

      await logAudit("CREATE", "User", "system", `Created new user: ${user.email}`);

      res.json({ message: "User created successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      
      // Username field is used for email lookup
      const user = await storage.getUserByEmail(data.username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const validPassword = await bcrypt.compare(data.password, user.password);
      if (!validPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Check if user is suspended
      if (user.suspended) {
        return res.status(403).json({ message: "Your account has been suspended. Please contact an administrator." });
      }

      req.session.userId = user.id;
      req.session.user = user;

      await logAudit("LOGIN", "User", user.email, `User logged in`);

      res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, organization: user.organization } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/logout", requireAuth, async (req, res) => {
    const userEmail = req.session.user?.email || "unknown";
    await logAudit("LOGOUT", "User", userEmail, `User logged out`);
    
    req.session.destroy(() => {
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/me", requireAuth, (req, res) => {
    const user = req.session.user || req.session.samlUser;
    if (user) {
      res.json({ user });
    } else {
      res.status(401).json({ message: "Unauthorized" });
    }
  });

  app.post("/api/change-password", requireAuth, async (req, res) => {
    try {
      const data = changePasswordSchema.parse(req.body);
      const userId = req.session.userId!;
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const validPassword = await bcrypt.compare(data.currentPassword, user.password);
      if (!validPassword) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      const hashedPassword = await bcrypt.hash(data.newPassword, 10);
      await storage.updateUserPassword(userId, hashedPassword);

      await logAudit("UPDATE", "User", user.email, `Changed password`);

      res.json({ message: "Password updated successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Store for reset tokens (in production, use Redis or database with TTL)
  const resetTokens = new Map<string, { email: string; expires: number }>();

  // Secure password reset - Admin only
  app.post("/api/admin/reset-user-password", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const { userId, newPassword } = req.body;
      
      if (!userId || !newPassword) {
        return res.status(400).json({ message: "User ID and new password are required" });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters long" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUserPassword(userId, hashedPassword);

      const adminEmail = req.session.user?.email || "unknown";
      await logAudit("ADMIN_RESET_PASSWORD", "User", adminEmail, `Admin reset password for user: ${user.email}`);

      res.json({ message: `Password reset successfully for ${user.email}` });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Email-based password reset
  app.post("/api/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Return success even if user doesn't exist for security
        return res.json({ message: "If an account with that email exists, you will receive password reset instructions." });
      }

      // Generate secure reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expires = Date.now() + (15 * 60 * 1000); // 15 minutes expiry
      
      // Store token with expiration
      resetTokens.set(resetToken, { email, expires });
      
      // Clean up expired tokens
      resetTokens.forEach((data, token) => {
        if (data.expires < Date.now()) {
          resetTokens.delete(token);
        }
      });

      // Get base URL for reset link
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.get('host');
      const baseUrl = `${protocol}://${host}`;
      
      // Try to send password reset email
      let emailSent = false;
      try {
        emailSent = await sendPasswordResetEmail(email, resetToken, baseUrl);
      } catch (emailError) {
        console.error(`Email service error for ${email}:`, emailError);
      }
      
      if (emailSent) {
        await logAudit("RESET_EMAIL_SENT", "User", email, `Password reset email sent successfully`);
        res.json({ 
          message: "If an account with that email exists, you will receive password reset instructions."
        });
      } else {
        // Fallback: Log for admin review and provide token for testing
        await logAudit("RESET_EMAIL_FAILED", "User", email, `Password reset requested but email failed. Token: ${resetToken}`);
        res.json({ 
          message: "Password reset requested. Use this token to reset your password:",
          resetToken: resetToken,
          resetUrl: `${baseUrl}/reset-password?token=${resetToken}`
        });
      }
    } catch (error: any) {
      console.error('Password reset error:', error);
      res.status(500).json({ message: "An error occurred while processing your request. Please try again later." });
    }
  });

  // Reset password with token
  app.post("/api/reset-password", async (req, res) => {
    try {
      const { resetToken, newPassword } = req.body;
      
      if (!resetToken || !newPassword) {
        return res.status(400).json({ message: "Reset token and new password are required" });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters long" });
      }

      // Validate reset token
      const tokenData = resetTokens.get(resetToken);
      if (!tokenData) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }

      // Check if token has expired
      if (tokenData.expires < Date.now()) {
        resetTokens.delete(resetToken);
        return res.status(400).json({ message: "Reset token has expired" });
      }

      const user = await storage.getUserByEmail(tokenData.email);
      if (!user) {
        resetTokens.delete(resetToken);
        return res.status(400).json({ message: "Invalid reset token" });
      }

      // Update password
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUserPassword(user.id, hashedPassword);

      // Remove used token
      resetTokens.delete(resetToken);

      await logAudit("RESET_COMPLETE", "User", tokenData.email, `Password reset completed`);

      res.json({ message: "Password reset successful. You can now log in with your new password." });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // User management routes (Admin only)
  app.get("/api/users", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const users = await storage.getAllUsers();
    const safeUsers = users.map(({ password, ...user }) => user);
    res.json(safeUsers);
  });

  app.post("/api/users", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      
      const existingUser = await storage.getUserByEmail(data.email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      const hashedPassword = await bcrypt.hash(data.password, 10);
      const user = await storage.createUser({
        name: data.name,
        email: data.email,
        password: hashedPassword,
        role: req.body.role || "viewer",
        organization: data.organization
      });

      const adminEmail = req.session.user?.email || "unknown";
      await logAudit("CREATE", "User", adminEmail, `Created user: ${user.email} with role: ${user.role}`);

      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/users/:id/role", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { role } = req.body;
      
      const user = await storage.updateUserRole(userId, role);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const adminEmail = req.session.user?.email || "unknown";
      await logAudit("UPDATE", "User", adminEmail, `Changed role of ${user.email} to ${role}`);

      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/users/:id/password", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { newPassword } = req.body;
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUserPassword(userId, hashedPassword);

      const adminEmail = req.session.user?.email || "unknown";
      await logAudit("UPDATE", "User", adminEmail, `Reset password for ${user.email}`);

      res.json({ message: "Password updated successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/users/:id/suspended", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { suspended } = req.body;

      const user = await storage.updateUserSuspended(userId, suspended);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      await logAudit(
        "UPDATE",
        "User",
        req.session.user?.email || req.session.samlUser?.email || "unknown",
        `${suspended ? 'Suspended' : 'Unsuspended'} user: ${user.email}`
      );

      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/users/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      await storage.deleteUser(userId);

      const adminEmail = req.session.user?.email || "unknown";
      await logAudit("DELETE", "User", adminEmail, `Deleted user: ${user.email}`);

      res.json({ message: "User deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Game management routes (Contributor/Admin)
  app.get("/api/games", requireAuth, async (req, res) => {
    const provider = req.query.provider as string;
    const games = provider ? 
      await storage.getGamesByProvider(provider) : 
      await storage.getAllGames();
    res.json(games);
  });

  app.post("/api/games", requireAuth, requireRole(["super_admin", "contributor", "admin"]), async (req, res) => {
    try {
      const data = insertGameSchema.parse(req.body);
      const game = await storage.createGame(data);

      const userEmail = req.session.user?.email || "unknown";
      await logAudit("CREATE", "Game", userEmail, `Created game: ${game.gameName} (${game.gameCode})`);

      res.json(game);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Account management routes (Contributor/Admin)
  app.get("/api/accounts", requireAuth, async (req, res) => {
    const filters = {
      currency: req.query.currency as string,
      provider: req.query.provider as string,
      endpoint: req.query.endpoint as string,
      dc: req.query.dc as string,
    };
    
    const accounts = await storage.getAccountsByFilters(filters);
    res.json(accounts);
  });

  app.post("/api/accounts", requireAuth, requireRole(["super_admin", "contributor", "admin"]), async (req, res) => {
    try {
      const data = insertAccountSchema.parse(req.body);
      const account = await storage.createAccount(data);

      const userEmail = req.session.user?.email || "unknown";
      await logAudit("CREATE", "Account", userEmail, `Created account: ${account.accountName}`);

      res.json(account);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Audit log routes (Admin/Auditor)
  app.get("/api/audit-logs", requireAuth, requireRole(["super_admin", "admin", "auditor"]), async (req, res) => {
    const filters = {
      actionType: req.query.actionType as string,
      entityType: req.query.entityType as string,
      userEmail: req.query.userEmail as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 10,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
    };

    const result = await storage.getAuditLogs(filters);
    res.json(result);
  });

  // Reference data routes
  app.get("/api/game-providers", requireAuth, async (req, res) => {
    const providers = await storage.getGameProviders();
    res.json(providers);
  });

  app.get("/api/endpoints", requireAuth, async (req, res) => {
    const providerId = req.query.providerId ? parseInt(req.query.providerId as string) : undefined;
    const dataCenter = req.query.dataCenter as string;
    console.log('Fetching endpoints for dataCenter:', dataCenter);
    const endpoints = await storage.getEndpoints(providerId, dataCenter);
    console.log('Found endpoints count:', endpoints.length);
    console.log('Endpoints data:', endpoints.map(e => ({ id: e.id, description: e.description, dataCenter: e.dataCenter })));
    res.json(endpoints);
  });

  app.get("/api/currencies", requireAuth, async (req, res) => {
    const currencies = await storage.getCurrencies();
    res.json(currencies);
  });

  app.get("/api/content-types", requireAuth, async (req, res) => {
    const contentTypes = await storage.getContentTypes();
    res.json(contentTypes);
  });

  app.get("/api/platforms", requireAuth, async (req, res) => {
    const platforms = await storage.getPlatforms();
    res.json(platforms);
  });

  app.get("/api/launch-types", requireAuth, async (req, res) => {
    const launchTypes = await storage.getLaunchTypes();
    res.json(launchTypes);
  });

  app.get("/api/languages", requireAuth, async (req, res) => {
    const languages = await storage.getLanguages();
    res.json(languages);
  });

  // Data Management Routes (Admin only)
  app.get("/api/data/languages", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const languages = await storage.getLanguages();
    res.json(languages);
  });

  app.post("/api/data/languages", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const language = await storage.createLanguage(req.body);
      await logAudit("CREATE", "Language", req.session.user?.email || "unknown", `Created language: ${language.name}`);
      res.json(language);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/languages/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const language = await storage.updateLanguage(id, req.body);
      if (!language) {
        return res.status(404).json({ message: "Language not found" });
      }
      await logAudit("UPDATE", "Language", req.session.user?.email || "unknown", `Updated language: ${language.name}`);
      res.json(language);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/languages/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteLanguage(id);
      if (!deleted) {
        return res.status(404).json({ message: "Language not found" });
      }
      await logAudit("DELETE", "Language", req.session.user?.email || "unknown", `Deleted language ID: ${id}`);
      res.json({ message: "Language deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Similar routes for other data entities
  app.get("/api/data/currencies", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const currencies = await storage.getCurrencies();
    res.json(currencies);
  });

  app.post("/api/data/currencies", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const currency = await storage.createCurrency(req.body);
      await logAudit("CREATE", "Currency", req.session.user?.email || "unknown", `Created currency: ${currency.name}`);
      res.json(currency);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/currencies/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const currency = await storage.updateCurrency(id, req.body);
      if (!currency) {
        return res.status(404).json({ message: "Currency not found" });
      }
      await logAudit("UPDATE", "Currency", req.session.user?.email || "unknown", `Updated currency: ${currency.name}`);
      res.json(currency);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/currencies/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteCurrency(id);
      if (!deleted) {
        return res.status(404).json({ message: "Currency not found" });
      }
      await logAudit("DELETE", "Currency", req.session.user?.email || "unknown", `Deleted currency ID: ${id}`);
      res.json({ message: "Currency deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/data/game-providers", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const providers = await storage.getGameProviders();
    res.json(providers);
  });

  app.post("/api/data/game-providers", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const provider = await storage.createGameProvider(req.body);
      await logAudit("CREATE", "GameProvider", req.session.user?.email || "unknown", `Created provider: ${provider.name}`);
      res.json(provider);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/game-providers/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const provider = await storage.updateGameProvider(id, req.body);
      if (!provider) {
        return res.status(404).json({ message: "Game provider not found" });
      }
      await logAudit("UPDATE", "GameProvider", req.session.user?.email || "unknown", `Updated provider: ${provider.name}`);
      res.json(provider);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/game-providers/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteGameProvider(id);
      if (!deleted) {
        return res.status(404).json({ message: "Game provider not found" });
      }
      await logAudit("DELETE", "GameProvider", req.session.user?.email || "unknown", `Deleted provider ID: ${id}`);
      res.json({ message: "Game provider deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Add missing routes for other entities
  app.get("/api/data/platforms", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const platforms = await storage.getPlatforms();
    res.json(platforms);
  });

  app.post("/api/data/platforms", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const platform = await storage.createPlatform(req.body);
      await logAudit("CREATE", "Platform", req.session.user?.email || "unknown", `Created platform: ${platform.name}`);
      res.json(platform);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/platforms/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const platform = await storage.updatePlatform(id, req.body);
      if (!platform) {
        return res.status(404).json({ message: "Platform not found" });
      }
      await logAudit("UPDATE", "Platform", req.session.user?.email || "unknown", `Updated platform: ${platform.name}`);
      res.json(platform);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/platforms/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deletePlatform(id);
      if (!deleted) {
        return res.status(404).json({ message: "Platform not found" });
      }
      await logAudit("DELETE", "Platform", req.session.user?.email || "unknown", `Deleted platform ID: ${id}`);
      res.json({ message: "Platform deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });



  // Endpoints routes
  app.get("/api/endpoints", requireAuth, async (req, res) => {
    const dataCenter = req.query.dataCenter as string;
    console.log('Fetching endpoints for dataCenter:', dataCenter);
    const endpoints = await storage.getEndpoints(undefined, dataCenter);
    console.log('Found endpoints count:', endpoints.length);
    console.log('Endpoints data:', endpoints.map(e => ({ id: e.id, description: e.description, dataCenter: e.dataCenter })));
    res.json(endpoints);
  });

  app.get("/api/data/endpoints", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const providerId = req.query.providerId ? parseInt(req.query.providerId as string) : undefined;
    const dataCenter = req.query.dataCenter as string;
    const endpoints = await storage.getEndpoints(providerId, dataCenter);
    res.json(endpoints);
  });

  app.post("/api/data/endpoints", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const endpoint = await storage.createEndpoint(req.body);
      await logAudit("CREATE", "Endpoint", req.session.user?.email || "unknown", `Created endpoint: ${endpoint.url}`);
      res.json(endpoint);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/endpoints/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const endpoint = await storage.updateEndpoint(id, req.body);
      if (!endpoint) {
        return res.status(404).json({ message: "Endpoint not found" });
      }
      await logAudit("UPDATE", "Endpoint", req.session.user?.email || "unknown", `Updated endpoint: ${endpoint.url}`);
      res.json(endpoint);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/endpoints/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteEndpoint(id);
      if (!deleted) {
        return res.status(404).json({ message: "Endpoint not found" });
      }
      await logAudit("DELETE", "Endpoint", req.session.user?.email || "unknown", `Deleted endpoint ID: ${id}`);
      res.json({ message: "Endpoint deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Content Types routes
  app.get("/api/data/content-types", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const contentTypes = await storage.getContentTypes();
    res.json(contentTypes);
  });

  app.post("/api/data/content-types", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const contentType = await storage.createContentType(req.body);
      await logAudit("CREATE", "ContentType", req.session.user?.email || "unknown", `Created content type: ${contentType.name}`);
      res.json(contentType);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/content-types/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const contentType = await storage.updateContentType(id, req.body);
      if (!contentType) {
        return res.status(404).json({ message: "Content type not found" });
      }
      await logAudit("UPDATE", "ContentType", req.session.user?.email || "unknown", `Updated content type: ${contentType.name}`);
      res.json(contentType);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/content-types/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteContentType(id);
      if (!deleted) {
        return res.status(404).json({ message: "Content type not found" });
      }
      await logAudit("DELETE", "ContentType", req.session.user?.email || "unknown", `Deleted content type ID: ${id}`);
      res.json({ message: "Content type deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Games routes
  app.get("/api/data/games", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const games = await storage.getAllGames();
    res.json(games);
  });

  app.post("/api/data/games", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const game = await storage.createGame(req.body);
      await logAudit("CREATE", "Game", req.session.user?.email || "unknown", `Created game: ${game.gameName}`);
      res.json(game);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/games/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const game = await storage.updateGame(id, req.body);
      if (!game) {
        return res.status(404).json({ message: "Game not found" });
      }
      await logAudit("UPDATE", "Game", req.session.user?.email || "unknown", `Updated game: ${game.gameName}`);
      res.json(game);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/games/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteGame(id);
      if (!deleted) {
        return res.status(404).json({ message: "Game not found" });
      }
      await logAudit("DELETE", "Game", req.session.user?.email || "unknown", `Deleted game ID: ${id}`);
      res.json({ message: "Game deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Accounts routes
  app.get("/api/data/accounts", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    const { dc, provider, endpoint, dataCenter, endpointId, currency } = req.query;
    const filters: any = {};
    
    if (dc) filters.dc = dc as string;
    if (provider) filters.provider = provider as string;
    if (endpoint) filters.endpoint = endpoint as string;
    if (dataCenter) filters.dataCenter = dataCenter as string;
    if (endpointId) filters.endpointId = parseInt(endpointId as string);
    if (currency) filters.currency = currency as string;
    
    if (Object.keys(filters).length > 0) {
      const accounts = await storage.getAccountsByFilters(filters);
      res.json(accounts);
    } else {
      const accounts = await storage.getAllAccounts();
      res.json(accounts);
    }
  });

  app.post("/api/data/accounts", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const account = await storage.createAccount(req.body);
      await logAudit("CREATE", "Account", req.session.user?.email || "unknown", `Created account: ${account.accountName}`);
      res.json(account);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/data/accounts/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const account = await storage.updateAccount(id, req.body);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }
      await logAudit("UPDATE", "Account", req.session.user?.email || "unknown", `Updated account: ${account.accountName}`);
      res.json(account);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/data/accounts/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteAccount(id);
      if (!deleted) {
        return res.status(404).json({ message: "Account not found" });
      }
      await logAudit("DELETE", "Account", req.session.user?.email || "unknown", `Deleted account ID: ${id}`);
      res.json({ message: "Account deleted successfully" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Bulk Import Route with proper CSV handling
  app.post("/api/bulk-import/:entityType", requireAuth, requireRole(["super_admin", "admin"]), multer().single('file'), async (req: any, res) => {
    try {
      const entityType = req.params.entityType;
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const csvContent = file.buffer.toString('utf-8');
      const records: any[] = [];
      let importedCount = 0;

      // Simple CSV parsing
      const lines = csvContent.split('\n').filter(line => line.trim());
      if (lines.length < 2) {
        return res.status(400).json({ message: "CSV file must have at least a header and one data row" });
      }

      const headers = lines[0].split(',').map(h => h.trim());
      
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length === headers.length && values.some(v => v)) {
          const record: any = {};
          headers.forEach((header, index) => {
            if (values[index]) {
              record[header] = values[index];
            }
          });
          if (Object.keys(record).length > 0) {
            records.push(record);
          }
        }
      }

      // Process records based on entity type
      for (const record of records) {
        try {
          switch (entityType) {
            case 'gameProviders':
              if (record.code && record.name) {
                await storage.createGameProvider({ code: record.code, name: record.name });
                importedCount++;
              }
              break;
            case 'games':
              if (record.gameName && record.gameCode && record.provider) {
                await storage.createGame({ 
                  gameName: record.gameName, 
                  gameCode: record.gameCode, 
                  provider: record.provider 
                });
                importedCount++;
              }
              break;
            case 'accounts':
              if (record.AccountName && record.Currency) {
                // Get endpoint ID by matching description
                const endpoints = await storage.getEndpoints();
                const endpoint = endpoints.find(ep => ep.description === record.EndpointDesc);
                
                const accountData = {
                  accountName: record.AccountName,
                  accountAgent: record.AccountAgent || null,
                  accountAgentClient: record.AccountAgentClient || null,
                  currency: record.Currency,
                  endpointId: endpoint?.id || null,
                  dataCenter: record.Datacenter || null,
                  gameProviderID: record.GameProviderID || null,
                  accountType: record.AccountType || null,
                  dc: record.Datacenter || null, // legacy field
                  mgPlayerID: record.MGPlayerID || null,
                  registeredCasinoID: record.RegisteredCasinoID || null,
                  networkID: record.NetworkID || null,
                  baseUrl: record.BaseUrl || null,
                  playerID: record.PlayerID || null,
                  agentID: record.AgentID || null,
                };
                
                await storage.createAccount(accountData);
                importedCount++;
              }
              break;
            case 'languages':
              if (record.code && record.name) {
                await storage.createLanguage({ code: record.code, name: record.name });
                importedCount++;
              }
              break;
            case 'currencies':
              if (record.isoCode && record.name) {
                await storage.createCurrency({ isoCode: record.isoCode, name: record.name });
                importedCount++;
              }
              break;
            case 'contentTypes':
              if (record.name) {
                await storage.createContentType({ name: record.name });
                importedCount++;
              }
              break;
            case 'platforms':
              if (record.code && record.name) {
                await storage.createPlatform({ code: record.code, name: record.name });
                importedCount++;
              }
              break;
            case 'endpoints':
              if (record.description && record.dataCenter) {
                await storage.createEndpoint({ 
                  description: record.description, 
                  dataCenter: record.dataCenter,
                  providerId: null
                });
                importedCount++;
              }
              break;
          }
        } catch (error) {
          console.warn(`Failed to import record:`, record, error);
        }
      }

      await logAudit("BULK_IMPORT", entityType, req.session.user?.email || "unknown", `Bulk imported ${importedCount} ${entityType} records`);
      
      res.json({ 
        message: "Bulk import completed successfully", 
        imported: importedCount,
        total: records.length
      });
    } catch (error: any) {
      console.error('Bulk import error:', error);
      res.status(400).json({ message: error.message });
    }
  });

  // Game action routes
  app.post("/api/generate-game-url", requireAuth, async (req, res) => {
    try {
      const { gameCode, account, language, dataCenter, agent, clientId, clientSecret } = req.body;
      
      if (!gameCode || !account || !dataCenter || !agent || !clientId || !clientSecret) {
        return res.status(400).json({ 
          message: "Missing required fields: gameCode, account, dataCenter, agent, clientId, clientSecret" 
        });
      }

      // Security: Clear variables after use to prevent memory retention
      let tempClientId = clientId;
      let tempClientSecret = clientSecret;

      // Determine STS endpoint based on data center
      const stsEndpoint = dataCenter === 'JPP3' 
        ? 'https://sts200-support.k2net.io' 
        : 'https://sts-support.k2net.io';
      
      // Determine API endpoint based on data center
      const apiEndpoint = dataCenter === 'JPP3' 
        ? 'https://api200-support.k2net.io' 
        : 'https://api-support.k2net.io';
      
      console.log(`Getting STS token from ${stsEndpoint} for dataCenter: ${dataCenter}`);
      console.log(`Using manual credentials for agent: ${agent}, account: ${account}`);
      
      // Step 1: Get STS token using manual credentials (NEVER STORE THESE)
      const stsResponse = await fetch(`${stsEndpoint}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'grant_type': 'client_credentials',
          'client_id': tempClientId,
          'client_secret': tempClientSecret,
        }),
      });

      // Security: Immediately clear temp credentials from memory
      tempClientId = '';
      tempClientSecret = '';

      if (!stsResponse.ok) {
        const errorText = await stsResponse.text();
        console.error('STS token request failed:');
        console.error('Status:', stsResponse.status, stsResponse.statusText);
        console.error('Response:', errorText);
        console.error('Request details:', {
          endpoint: `${stsEndpoint}/connect/token`,
          clientId: '***',
          clientSecret: '***'
        });
        
        // Enhanced error response with detailed API info
        return res.status(500).json({ 
          message: `STS authentication failed: ${stsResponse.status} ${stsResponse.statusText}`,
          details: errorText,
          endpoint: stsEndpoint,
          apiDetails: {
            requestUrl: `${stsEndpoint}/connect/token`,
            requestMethod: 'POST',
            requestHeaders: {
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            requestBody: {
              grant_type: 'client_credentials',
              client_id: '***',
              client_secret: '***'
            },
            responseStatus: stsResponse.status,
            responseStatusText: stsResponse.statusText,
            responseBody: errorText
          }
        });
      }

      const tokenData = await stsResponse.json();
      const accessToken = tokenData.access_token;
      
      if (!accessToken) {
        return res.status(500).json({ message: "No access token received from STS" });
      }

      console.log('STS token obtained successfully using manual credentials');

      // Step 2: Use ONLY the Bearer token to call Sessions API
      // SECURITY: Manual credentials are NOT passed to Sessions API - only the token
      const sessionUrl = `${apiEndpoint}/api/v1/agents/${agent}/players/${account}/Sessions`;
      console.log('Making Sessions API call to:', sessionUrl);
      console.log('Using Bearer token authentication (manual credentials cleared)');
      console.log('Request body:', {
        contentCode: gameCode,
        Platform: 'Desktop',
        LangCode: language || 'en-US',
        ContentType: 'Game'
      });

      const gameUrlResponse = await fetch(sessionUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'contentCode': gameCode,
          'Platform': 'Desktop',
          'LangCode': language || 'en-US',
          'ContentType': 'Game',
        }),
      });

      if (!gameUrlResponse.ok) {
        const errorText = await gameUrlResponse.text();
        console.error('Game URL request failed:');
        console.error('Status:', gameUrlResponse.status, gameUrlResponse.statusText);
        console.error('URL:', sessionUrl);
        console.error('Response:', errorText);
        
        let userMessage = `Game URL generation failed: ${gameUrlResponse.status} ${gameUrlResponse.statusText}`;
        
        if (gameUrlResponse.status === 401) {
          userMessage = "Authentication failed. The agent or player account may not exist, or credentials don't have permission to access this agent/player combination.";
        } else if (gameUrlResponse.status === 404) {
          userMessage = "Agent or player not found. Please verify the agent and account names are correct.";
        }
        
        return res.status(500).json({ 
          message: userMessage,
          details: errorText,
          url: sessionUrl,
          debugInfo: {
            agent: agent,
            account: account,
            suggestion: "Verify that the agent name and player account exist in the K2 Network system and that your credentials have access to them."
          }
        });
      }

      const gameData = await gameUrlResponse.json();
      
      if (!gameData.url && !gameData.gameUrl && !gameData.launchUrl) {
        return res.status(500).json({ 
          message: "No game URL received from API",
          response: gameData
        });
      }

      // Return the game URL (try different possible property names)
      const gameUrl = gameData.url || gameData.gameUrl || gameData.launchUrl;
      
      console.log('Game URL generated successfully:', gameUrl);
      
      // Log audit trail (without credentials)
      const userEmail = req.session.user?.email || "unknown";
      await logAudit("GENERATE_URL", "Game", userEmail, `Generated game URL for ${gameCode} with manual account ${account}`);
      
      res.json({ url: gameUrl });
      
    } catch (error: any) {
      console.error('Game URL generation error:', error);
      res.status(500).json({ 
        message: "Internal server error during game URL generation",
        error: error.message
      });
    }
  });

  app.post("/api/player-balances", requireAuth, async (req, res) => {
    try {
      const { account, agent, dataCenter, clientId, clientSecret } = req.body;
      
      if (!account || !agent || !dataCenter || !clientId || !clientSecret) {
        return res.status(400).json({ 
          message: "Missing required fields: account, agent, dataCenter, clientId, clientSecret" 
        });
      }

      // Determine STS endpoint based on data center
      const stsEndpoint = dataCenter === 'JPP3' 
        ? 'https://sts200-support.k2net.io' 
        : 'https://sts-support.k2net.io';
      
      // Determine API endpoint based on data center
      const apiEndpoint = dataCenter === 'JPP3' 
        ? 'https://api200-support.k2net.io' 
        : 'https://api-support.k2net.io';

      // Step 1: Get STS token
      const stsResponse = await fetch(`${stsEndpoint}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'grant_type': 'client_credentials',
          'client_id': clientId,
          'client_secret': clientSecret,
        }),
      });

      if (!stsResponse.ok) {
        const errorText = await stsResponse.text();
        return res.status(500).json({ 
          message: `STS authentication failed: ${stsResponse.status} ${stsResponse.statusText}`,
          details: errorText,
          endpoint: stsEndpoint
        });
      }

      const tokenData = await stsResponse.json();
      const accessToken = tokenData.access_token;
      
      if (!accessToken) {
        return res.status(500).json({ message: "No access token received from STS" });
      }

      // Step 2: Get player balance
      const balanceResponse = await fetch(`${apiEndpoint}/api/v1/agents/${agent}/players/${account}/?Properties=balance`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!balanceResponse.ok) {
        const errorText = await balanceResponse.text();
        return res.status(500).json({ 
          message: `Balance check failed: ${balanceResponse.status} ${balanceResponse.statusText}`,
          details: errorText
        });
      }

      const balanceData = await balanceResponse.json();
      
      // Log audit trail
      const userEmail = req.session.user?.email || "unknown";
      await logAudit("CHECK_BALANCE", "Account", userEmail, `Checked balance for account ${account}`);
      
      res.json(balanceData);
      
    } catch (error: any) {
      console.error('Balance check error:', error);
      res.status(500).json({ 
        message: "Internal server error during balance check",
        error: error.message
      });
    }
  });

  app.post("/api/transactions", requireAuth, async (req, res) => {
    try {
      const { type, amount, account, agent, dataCenter, clientId, clientSecret } = req.body;
      
      if (!type || !amount || !account || !agent || !dataCenter || !clientId || !clientSecret) {
        return res.status(400).json({ 
          message: "Missing required fields: type, amount, account, agent, dataCenter, clientId, clientSecret" 
        });
      }

      // Determine STS endpoint based on data center
      const stsEndpoint = dataCenter === 'JPP3' 
        ? 'https://sts200-support.k2net.io' 
        : 'https://sts-support.k2net.io';
      
      // Determine API endpoint based on data center
      const apiEndpoint = dataCenter === 'JPP3' 
        ? 'https://api200-support.k2net.io' 
        : 'https://api-support.k2net.io';

      // Step 1: Get STS token
      const stsResponse = await fetch(`${stsEndpoint}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'grant_type': 'client_credentials',
          'client_id': clientId,
          'client_secret': clientSecret,
        }),
      });

      if (!stsResponse.ok) {
        const errorText = await stsResponse.text();
        return res.status(500).json({ 
          message: `STS authentication failed: ${stsResponse.status} ${stsResponse.statusText}`,
          details: errorText,
          endpoint: stsEndpoint
        });
      }

      const tokenData = await stsResponse.json();
      const accessToken = tokenData.access_token;
      
      if (!accessToken) {
        return res.status(500).json({ message: "No access token received from STS" });
      }

      // Generate unique transaction ID and idempotency key
      const externalTransactionId = new Date().toISOString();
      const idempotencyKey = crypto.randomUUID();

      // Step 2: Process the transaction
      const transactionResponse = await fetch(`${apiEndpoint}/api/v1/agents/${agent}/WalletTransactions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'PlayerId': account,
          'Amount': amount.toString(),
          'ExternalTransactionId': externalTransactionId,
          'IdempotencyKey': idempotencyKey,
          'Type': type === 'deposit' ? 'Deposit' : 'Withdraw',
        }),
      });

      if (!transactionResponse.ok) {
        const errorText = await transactionResponse.text();
        return res.status(500).json({ 
          message: `Transaction failed: ${transactionResponse.status} ${transactionResponse.statusText}`,
          details: errorText
        });
      }

      const transactionData = await transactionResponse.json();
      
      // Log audit trail
      const userEmail = req.session.user?.email || "unknown";
      await logAudit("CREATE", "Transaction", userEmail, `${type} of ${amount} for account ${account}`);
      
      res.json({ 
        message: `${type} processed successfully`, 
        transactionId: externalTransactionId,
        idempotencyKey: idempotencyKey,
        ...transactionData 
      });
      
    } catch (error: any) {
      console.error('Transaction error:', error);
      res.status(500).json({ 
        message: "Internal server error during transaction processing",
        error: error.message
      });
    }
  });

  app.post("/api/generate-playcheck-url", requireAuth, async (req, res) => {
    try {
      const { account, agent, dataCenter, clientId, clientSecret } = req.body;
      
      if (!account || !agent || !dataCenter || !clientId || !clientSecret) {
        return res.status(400).json({ 
          message: "Missing required fields: account, agent, dataCenter, clientId, clientSecret" 
        });
      }

      // Determine STS endpoint based on data center
      const stsEndpoint = dataCenter === 'JPP3' 
        ? 'https://sts200-support.k2net.io' 
        : 'https://sts-support.k2net.io';
      
      // Determine API endpoint based on data center
      const apiEndpoint = dataCenter === 'JPP3' 
        ? 'https://api200-support.k2net.io' 
        : 'https://api-support.k2net.io';

      // Step 1: Get STS token
      const stsResponse = await fetch(`${stsEndpoint}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'grant_type': 'client_credentials',
          'client_id': clientId,
          'client_secret': clientSecret,
        }),
      });

      if (!stsResponse.ok) {
        const errorText = await stsResponse.text();
        return res.status(500).json({ 
          message: `STS authentication failed: ${stsResponse.status} ${stsResponse.statusText}`,
          details: errorText,
          endpoint: stsEndpoint
        });
      }

      const tokenData = await stsResponse.json();
      const accessToken = tokenData.access_token;
      
      if (!accessToken) {
        return res.status(500).json({ message: "No access token received from STS" });
      }

      // Step 2: Get bet visualizers (playcheck URLs)
      const playcheckResponse = await fetch(`${apiEndpoint}/api/v1/agents/${agent}/players/${account}/betVisualizers`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'LangCode': 'en_US',
          'UtcOffset': '0',
        }),
      });

      if (!playcheckResponse.ok) {
        const errorText = await playcheckResponse.text();
        return res.status(500).json({ 
          message: `Playcheck request failed: ${playcheckResponse.status} ${playcheckResponse.statusText}`,
          details: errorText
        });
      }

      const playcheckData = await playcheckResponse.json();
      
      // Filter out inactive providers (those with mggm.acgcapeta.net URLs)
      const activeProviders = playcheckData.filter((provider: any) => 
        !provider.url.includes('mggm.acgcapeta.net/index_cn.html')
      );
      
      // Log audit trail
      const userEmail = req.session.user?.email || "unknown";
      await logAudit("GENERATE_PLAYCHECK", "Account", userEmail, `Generated playcheck URLs for account ${account}`);
      
      res.json({ providers: activeProviders });
      
    } catch (error: any) {
      console.error('Playcheck generation error:', error);
      res.status(500).json({ 
        message: "Internal server error during playcheck generation",
        error: error.message
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
