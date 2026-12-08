import * as migration_20261208_111413_initial from './20261208_111413_initial';
import * as migration_20261208_121309_add_mcp_api_keys from './20261208_121309_add_mcp_api_keys';

export const migrations = [
  {
    up: migration_20261208_111413_initial.up,
    down: migration_20261208_111413_initial.down,
    name: '20261208_111413_initial',
  },
  {
    up: migration_20261208_121309_add_mcp_api_keys.up,
    down: migration_20261208_121309_add_mcp_api_keys.down,
    name: '20261208_121309_add_mcp_api_keys'
  },
];
