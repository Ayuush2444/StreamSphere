import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { passwordHash } from './security.mjs';

export const pool = new pg.Pool({connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000, statement_timeout: 8000});
pool.on('error', error => console.error(JSON.stringify({event:'db_idle_error',code:error.code})));
export const query = (sql, values) => pool.query(sql, values);

export async function transaction(operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const value = await operation((sql, values) => client.query(sql, values));
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export const grants = {
  viewer: [],
  editor: ['catalog:write'],
  media: ['media:write'],
  support: ['subscription:write'],
  admin: ['catalog:write','media:write','subscription:write','analytics:read','incident:write','users:write']
};

export async function initialize() {
  const migration = await readFile(new URL('../database/001_initial.sql', import.meta.url), 'utf8');
  const catalog = JSON.parse(await readFile(new URL('../database/catalog.json', import.meta.url),'utf8'));
  await transaction(async q => {
    await q('SELECT pg_advisory_xact_lock(202614)');
    await q('CREATE TABLE IF NOT EXISTS schema_migrations(version integer PRIMARY KEY, applied_at timestamptz DEFAULT now())');
    if ((await q('SELECT 1 FROM schema_migrations WHERE version=1')).rowCount) return;
    await q(migration);
    for (const [role, permissions] of Object.entries(grants)) {
      await q('INSERT INTO roles VALUES($1)',[role]);
      for (const permission of permissions) {
        await q('INSERT INTO permissions VALUES($1) ON CONFLICT DO NOTHING',[permission]);
        await q('INSERT INTO role_permissions VALUES($1,$2)',[role,permission]);
      }
    }
    await q("INSERT INTO plans VALUES ('essential','Essential',799,1),('studio','Studio',1299,3)");
    await q("INSERT INTO entitlements SELECT id,'premium' FROM plans");
    for (const item of catalog) {
      await q('INSERT INTO categories VALUES($1) ON CONFLICT DO NOTHING',[item[3]]);
      await q('INSERT INTO content(id,title,description,genre,kind,year,art,popularity,published) VALUES($1,$2,$3,$4,$5,$6,$7,$8,true)',item);
      await q('INSERT INTO content_metadata(content_id) VALUES($1)',[item[0]]);
      await q("INSERT INTO media_assets(content_id,storage_key,state) VALUES($1,'demo.mp4','ready')",[item[0]]);
    }
    if (process.env.DEMO_PASSWORD) {
      if (process.env.DEMO_PASSWORD.length < 12) throw new Error('DEMO_PASSWORD must contain at least 12 characters');
      for (const role of Object.keys(grants)) {
        const {rows:[user]} = await q('INSERT INTO users (email,name,password) VALUES($1,$2,$3) RETURNING id',[
          role+'@streamsphere.test', role[0].toUpperCase()+role.slice(1), passwordHash(process.env.DEMO_PASSWORD)
        ]);
        await q('INSERT INTO user_roles VALUES($1,$2)',[user.id,role]);
        await q("INSERT INTO subscriptions VALUES($1,'studio','active',now()+interval '30 days')",[user.id]);
        await q("INSERT INTO playlists(user_id,name) VALUES($1,'Watchlist')",[user.id]);
      }
    }
    await q('INSERT INTO schema_migrations(version) VALUES(1)');
  });
  const emailMigration=await readFile(new URL('../database/002_email_outbox.sql',import.meta.url),'utf8');
  await transaction(async q=>{
    await q('SELECT pg_advisory_xact_lock(202614)');
    if ((await q('SELECT 1 FROM schema_migrations WHERE version=2')).rowCount) return;
    await q(emailMigration);
    await q('INSERT INTO schema_migrations(version) VALUES(2)');
  });
}
