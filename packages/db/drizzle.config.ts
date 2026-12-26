import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    url: process.env.TIDB_DATABASE_URL || 'mysql://root@localhost:4000/shifa_cloud',
  },
});
