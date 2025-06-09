import fs from 'fs';
import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/games_db';

async function importAccounts() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    // Read the CSV file
    const csvContent = fs.readFileSync('attached_assets/accounts_1749497385649.csv', 'utf-8');
    const lines = csvContent.split('\n').filter(line => line.trim());
    
    // Parse CSV properly handling quoted fields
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
    
    // Get endpoints mapping
    const endpointsResult = await client.query('SELECT id, description FROM endpoints');
    const endpointMap = new Map();
    endpointsResult.rows.forEach(ep => {
      endpointMap.set(ep.description, ep.id);
    });

    console.log('Available endpoints:', Array.from(endpointMap.keys()));

    let importedCount = 0;
    let skippedCount = 0;
    const duplicates = new Set();
    const batchSize = 25;

    // Process all rows
    for (let i = 1; i < lines.length; i++) {
      const rowValues = parseCSVLine(lines[i]);
      if (rowValues.length !== headers.length) {
        console.log(`Skipping line ${i}: expected ${headers.length} fields, got ${rowValues.length}`);
        skippedCount++;
        continue;
      }

      const row = {};
      headers.forEach((header, index) => {
        row[header.trim()] = rowValues[index]?.trim() || null;
      });

      // Skip empty rows
      if (!row.AccountName || !row.Currency) {
        skippedCount++;
        continue;
      }

      // Create unique key to check for duplicates
      const uniqueKey = `${row.AccountName}-${row.Currency}-${row.Datacenter}-${row.EndpointDesc}`;
      if (duplicates.has(uniqueKey)) {
        console.log(`Duplicate detected for ${row.AccountName}, skipping...`);
        skippedCount++;
        continue;
      }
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
        skippedCount++;
      }
    }

    console.log(`Import completed. Total lines processed: ${lines.length - 1}`);
    console.log(`Successfully imported: ${importedCount} accounts`);
    console.log(`Skipped: ${skippedCount} accounts`);

    console.log(`Import completed. Imported ${importedCount} accounts.`);
    
  } catch (error) {
    console.error('Import failed:', error);
  } finally {
    await client.end();
  }
}

importAccounts();