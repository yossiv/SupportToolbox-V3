import fs from 'fs';
import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/games_db';

async function importAccounts() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    // Read the CSV file
    const csvContent = fs.readFileSync('attached_assets/accounts_1749496804339.csv', 'utf-8');
    const lines = csvContent.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',');
    
    // Get endpoints mapping
    const endpointsResult = await client.query('SELECT id, description FROM endpoints');
    const endpointMap = new Map();
    endpointsResult.rows.forEach(ep => {
      endpointMap.set(ep.description, ep.id);
    });

    console.log('Available endpoints:', Array.from(endpointMap.keys()));

    let importedCount = 0;
    const duplicates = new Set();

    for (let i = 1; i < lines.length; i++) {
      const rowValues = lines[i].split(',');
      if (rowValues.length !== headers.length) continue;

      const row = {};
      headers.forEach((header, index) => {
        row[header.trim()] = rowValues[index]?.trim() || null;
      });

      // Skip empty rows
      if (!row.AccountName || !row.Currency) continue;

      // Create unique key to check for duplicates
      const uniqueKey = `${row.AccountName}-${row.Currency}-${row.Datacenter}-${row.EndpointDesc}`;
      if (duplicates.has(uniqueKey)) continue;
      duplicates.add(uniqueKey);

      const endpointId = endpointMap.get(row.EndpointDesc) || null;
      
      const insertQuery = `
        INSERT INTO accounts (
          account_name, account_agent, account_agent_client, currency, 
          endpoint_id, data_center, game_provider_id, account_type, dc,
          mg_player_id, registered_casino_id, network_id, base_url, 
          player_id, agent_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      `;

      const insertValues = [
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
        row.AgentID || null
      ];

      try {
        await client.query(insertQuery, insertValues);
        importedCount++;
        if (importedCount % 50 === 0) {
          console.log(`Imported ${importedCount} accounts...`);
        }
      } catch (error) {
        console.error(`Error inserting account ${row.AccountName}:`, error.message);
      }
    }

    console.log(`Import completed. Imported ${importedCount} accounts.`);
    
  } catch (error) {
    console.error('Import failed:', error);
  } finally {
    await client.end();
  }
}

importAccounts();