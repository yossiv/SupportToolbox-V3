import fs from 'fs';
import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/games_db';

async function bulkImportAccounts() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    // Clear existing accounts
    await client.query('DELETE FROM accounts');
    console.log('Cleared existing accounts');

    // Get endpoints mapping
    const endpointsResult = await client.query('SELECT id, description FROM endpoints');
    const endpointMap = new Map();
    endpointsResult.rows.forEach(ep => {
      endpointMap.set(ep.description, ep.id);
    });

    // Read and parse CSV
    const csvContent = fs.readFileSync('attached_assets/accounts_1749497385649.csv', 'utf-8');
    const lines = csvContent.split('\n').filter(line => line.trim());
    
    function parseCSVLine(line) {
      const result = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    }

    const headers = parseCSVLine(lines[0]);
    console.log(`Processing ${lines.length - 1} total records...`);

    // Prepare batch insert values
    const insertValues = [];
    let processedCount = 0;
    let skippedCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const rowValues = parseCSVLine(lines[i]);
      if (rowValues.length !== headers.length) {
        skippedCount++;
        continue;
      }

      const row = {};
      headers.forEach((header, index) => {
        row[header.trim()] = rowValues[index]?.trim() || null;
      });

      if (!row.AccountName || !row.Currency) {
        skippedCount++;
        continue;
      }

      const endpointId = endpointMap.get(row.EndpointDesc) || null;
      
      insertValues.push([
        row.AccountName,
        row.AccountAgent || null,
        row.AccountAgentClient || null,
        row.Currency,
        endpointId,
        row.Datacenter || null,
        row.GameProviderID || null,
        row.AccountType || null,
        row.Datacenter || null, // dc legacy field
        row.MGPlayerID || null,
        row.RegisteredCasinoID || null,
        row.NetworkID || null,
        row.BaseUrl || null,
        row.PlayerID || null,
        row.AgentID || null,
        'supportasia pB9Ke2fjZR5LSpkdyRHMRkzQ4aEyG7' // Client ID
      ]);

      processedCount++;
      if (processedCount % 100 === 0) {
        console.log(`Processed ${processedCount} records...`);
      }
    }

    // Bulk insert using parameterized query
    console.log(`Starting bulk insert of ${insertValues.length} accounts...`);
    
    const placeholders = insertValues.map((_, index) => {
      const start = index * 16 + 1;
      const params = Array.from({length: 16}, (_, i) => `$${start + i}`);
      return `(${params.join(',')})`;
    }).join(',');

    const query = `
      INSERT INTO accounts (
        account_name, account_agent, account_agent_client, currency, 
        endpoint_id, data_center, game_provider_id, account_type, dc,
        mg_player_id, registered_casino_id, network_id, base_url, 
        player_id, agent_id, client_id
      ) VALUES ${placeholders}
    `;

    const flatValues = insertValues.flat();
    await client.query(query, flatValues);

    console.log(`✅ Successfully imported ${insertValues.length} accounts`);
    console.log(`⚠️  Skipped ${skippedCount} invalid records`);
    console.log(`📊 Total processed: ${processedCount} records`);

  } catch (error) {
    console.error('❌ Import failed:', error.message);
  } finally {
    await client.end();
  }
}

bulkImportAccounts();