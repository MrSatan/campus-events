import { loadWorkspaceEnv } from '../core/config/load-env.js';

process.env['NODE_ENV'] = 'test';
loadWorkspaceEnv();
