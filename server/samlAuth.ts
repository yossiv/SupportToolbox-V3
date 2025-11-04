import passport from "passport";
import { Strategy as SamlStrategy } from "@node-saml/passport-saml";
import type { Profile, VerifiedCallback, VerifyWithoutRequest } from "@node-saml/passport-saml";
import { storage } from "./storage";

// SAML Configuration interface
interface SamlConfig {
  entryPoint: string;
  issuer: string;
  idpCert: string;
  callbackUrl: string;
  identifierFormat?: string;
  acceptedClockSkewMs?: number;
  attributeConsumingServiceIndex?: string;
  authnContext?: string[];
  forceAuthn?: boolean;
  skipRequestCompression?: boolean;
  protocol?: string;
}

// User profile interface
export interface SamlUser extends Record<string, unknown> {
  id: string;
  email: string;
  name: string;
  role: string;
  groups?: string[];
}

// Get SAML configuration from database with fallback to environment variables
async function getSamlConfig(): Promise<SamlConfig> {
  // Use REPLIT_DEV_DOMAIN for the actual external domain
  const host = process.env.REPLIT_DEV_DOMAIN || 
               process.env.REPLIT_DOMAINS?.split(',')[0] ||
               (process.env.REPL_SLUG ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` : 'localhost:5000');
  
  // Use https for external Replit domains, http for localhost
  const protocol = host.includes('localhost') ? 'http' : 'https';
  
  // SP Entity ID - this should match what was configured in Okta's "Audience URI (SP Entity ID)"
  const spEntityId = `${protocol}://${host}`;
  
  // Try to get configuration from database first
  let entryPoint = '';
  let certificate = '';
  
  try {
    const dbSettings = await storage.getSamlSettings();
    if (dbSettings && dbSettings.enabled) {
      entryPoint = dbSettings.ssoUrl;
      certificate = dbSettings.certificate;
      console.log('Using SAML configuration from database');
    }
  } catch (error) {
    console.warn('Failed to load SAML settings from database:', error);
  }
  
  // Fallback to environment variables if database config not available
  if (!entryPoint || !certificate) {
    entryPoint = process.env.OKTA_SAML_SSO_URL || '';
    certificate = process.env.OKTA_SAML_CERT || '';
    if (entryPoint && certificate) {
      console.log('Using SAML configuration from environment variables');
    }
  }
  
  return {
    entryPoint,
    issuer: spEntityId,
    idpCert: certificate,
    callbackUrl: `${protocol}://${host}/auth/saml/callback`,
    identifierFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    acceptedClockSkewMs: -1,
    attributeConsumingServiceIndex: "false",
    authnContext: ["http://schemas.microsoft.com/ws/2008/06/identity/authenticationmethod/password"],
    forceAuthn: false,
    skipRequestCompression: true,
  };
}

// Map SAML attributes to user role using dynamic role group mappings
async function mapUserRole(profile: Profile): Promise<string> {
  // Check for role attribute in SAML response
  const roleAttribute = (profile as any)['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || 
                       (profile as any)['Role'] || 
                       (profile as any)['role'] ||
                       (profile as any)['groups'];

  // Convert to array if single value
  const groups: string[] = Array.isArray(roleAttribute) ? roleAttribute : (roleAttribute ? [roleAttribute] : []);

  // Try to find a role mapping for any of the user's groups
  for (const group of groups) {
    const roleKey = await storage.getRoleByOktaGroup(group);
    if (roleKey) {
      return roleKey;
    }
  }

  // Default role if no mapping found
  return 'viewer';
}

// Configure SAML strategy
export async function configureSamlAuth(): Promise<void> {
  const samlConfig = await getSamlConfig();

  // Validate required configuration
  if (!samlConfig.entryPoint || !samlConfig.idpCert) {
    console.warn('SAML configuration incomplete. Configure via Admin > SAML Settings or set OKTA_SAML_SSO_URL and OKTA_SAML_CERT environment variables.');
    return;
  }

  console.log('Configuring SAML authentication:');
  console.log('  - Entry Point (Okta SSO URL):', samlConfig.entryPoint);
  console.log('  - Issuer (SP Entity ID):', samlConfig.issuer);
  console.log('  - Callback URL (ACS):', samlConfig.callbackUrl);
  console.log('  - Name ID Format:', samlConfig.identifierFormat);

  // Unregister existing SAML strategy if it exists (for reconfiguration)
  try {
    (passport as any).unuse('saml');
  } catch (e) {
    // Strategy doesn't exist yet, which is fine
  }

  const verifyCallback: VerifyWithoutRequest = async (profile: Profile | null, done: VerifiedCallback) => {
    try {
      if (!profile) {
        return done(new Error('No profile returned from SAML'));
      }

      // Extract user information from SAML profile
      const email = profile.nameID || 
                   (profile as any)['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
                   (profile as any)['email'] ||
                   (profile as any)['EmailAddress'];

      const name = (profile as any)['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] ||
                  (profile as any)['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/displayname'] ||
                  (profile as any)['DisplayName'] ||
                  (profile as any)['name'] ||
                  email;

      if (!email) {
        return done(new Error('No email found in SAML response'));
      }

      // Extract groups from SAML profile
      const groups = (profile as any)['groups'] || [];
      
      // Map user role based on Okta groups (now uses dynamic mappings)
      const role = await mapUserRole(profile);
      
      const user: SamlUser = {
        id: email,
        email: email,
        name: name || email,
        role: role,
        groups: Array.isArray(groups) ? groups : [groups].filter(Boolean)
      };

      console.log('SAML authentication successful:', { 
        email: user.email, 
        name: user.name, 
        role: user.role,
        groups: user.groups 
      });
      return done(null, user);
    } catch (error) {
      console.error('SAML profile processing error:', error);
      return done(error as Error);
    }
  };

  const samlStrategy = new SamlStrategy(samlConfig, verifyCallback, verifyCallback);

  passport.use('saml', samlStrategy);

  // Serialize user for session
  passport.serializeUser((user: any, done) => {
    done(null, user);
  });

  // Deserialize user from session
  passport.deserializeUser((user: any, done) => {
    done(null, user);
  });
}

// Get SAML metadata for Okta configuration
export async function getSamlMetadata(): Promise<string> {
  const samlConfig = await getSamlConfig();
  
  // Use REPLIT_DEV_DOMAIN for the actual external domain
  const host = process.env.REPLIT_DEV_DOMAIN || 
               process.env.REPLIT_DOMAINS?.split(',')[0] ||
               (process.env.REPL_SLUG ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` : 'localhost:5000');
  
  // Use https for external Replit domains, http for localhost
  const protocol = host.includes('localhost') ? 'http' : 'https';

  return `<?xml version="1.0"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata"
                     entityID="${samlConfig.issuer}">
  <md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true"
                      protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
                                 Location="${protocol}://${host}/auth/saml/callback"
                                 index="1" />
  </md:SPSSODescriptor>
</md:EntityDescriptor>`;
}