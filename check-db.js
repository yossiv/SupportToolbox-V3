import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

async function checkDatabase() {
  try {
    console.log('Checking database...\n');

    // Check users
    const users = await sql`SELECT id, name, email, role, organization, suspended FROM users`;
    console.log('=== USERS TABLE ===');
    console.log(`Found ${users.length} users:`);
    users.forEach(u => console.log(`  - ${u.email} (${u.role}) ${u.suspended ? '[SUSPENDED]' : ''}`));
    console.log('');

    // Check SAML settings
    const samlSettings = await sql`SELECT id, enabled, sso_url, metadata_url FROM saml_settings`;
    console.log('=== SAML SETTINGS ===');
    console.log(`Found ${samlSettings.length} SAML configurations:`);
    samlSettings.forEach(s => console.log(`  - ID: ${s.id}, Enabled: ${s.enabled}, SSO URL: ${s.sso_url ? 'configured' : 'not set'}`));
    console.log('');

    // Check session settings
    const sessionSettings = await sql`SELECT id, timeout_minutes, enabled FROM session_settings`;
    console.log('=== SESSION SETTINGS ===');
    console.log(`Found ${sessionSettings.length} session configurations`);

  } catch (error) {
    console.error('Error checking database:', error.message);
  }
}

checkDatabase();
