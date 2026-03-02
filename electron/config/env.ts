import { config } from 'dotenv';
import { join } from 'path';

const envPath = join(process.cwd(), '.env');
config({ path: envPath });

export const getEnvFallbackConfig = () => ({
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openrouterDefaultModel: process.env.OPENROUTER_DEFAULT_MODEL || '',
  timeoutMs: Number(process.env.CODECKOALA_TIMEOUT_MS || process.env.VIBEFFMPEG_TIMEOUT_MS || '30000')
});
