import * as migration_20261208_111413_initial from './20261208_111413_initial';
import * as migration_20261208_121309_add_mcp_api_keys from './20261208_121309_add_mcp_api_keys';
import * as migration_20261208_150000_add_guest_slugs from './20261208_150000_add_guest_slugs';
import * as migration_20261209_092847_add_blog from './20261209_092847_add_blog';
import * as migration_20261209_095200_localize_blog from './20261209_095200_localize_blog';
import * as migration_20261209_102531_blog_slug_lock from './20261209_102531_blog_slug_lock';
import * as migration_20261209_103824_site_pages from './20261209_103824_site_pages';
import * as migration_20261209_153430_pages_cta from './20261209_153430_pages_cta';
import * as migration_20261209_155819_seating_plan from './20261209_155819_seating_plan';
import * as migration_20261209_165837_gift_list from './20261209_165837_gift_list';
import * as migration_20261209_165900_team_invites from './20261209_165900_team_invites';
import * as migration_20261209_165950_eve_chats from './20261209_165950_eve_chats';
import * as migration_20261209_170000_seed_site_content from './20261209_170000_seed_site_content';
import * as migration_20261221_083110_task_manager from './20261221_083110_task_manager';
import * as migration_20261230_121851_import_export from './20261230_121851_import_export';

export const migrations = [
  {
    up: migration_20261208_111413_initial.up,
    down: migration_20261208_111413_initial.down,
    name: '20261208_111413_initial',
  },
  {
    up: migration_20261208_121309_add_mcp_api_keys.up,
    down: migration_20261208_121309_add_mcp_api_keys.down,
    name: '20261208_121309_add_mcp_api_keys',
  },
  {
    up: migration_20261208_150000_add_guest_slugs.up,
    down: migration_20261208_150000_add_guest_slugs.down,
    name: '20261208_150000_add_guest_slugs',
  },
  {
    up: migration_20261209_092847_add_blog.up,
    down: migration_20261209_092847_add_blog.down,
    name: '20261209_092847_add_blog',
  },
  {
    up: migration_20261209_095200_localize_blog.up,
    down: migration_20261209_095200_localize_blog.down,
    name: '20261209_095200_localize_blog',
  },
  {
    up: migration_20261209_102531_blog_slug_lock.up,
    down: migration_20261209_102531_blog_slug_lock.down,
    name: '20261209_102531_blog_slug_lock',
  },
  {
    up: migration_20261209_103824_site_pages.up,
    down: migration_20261209_103824_site_pages.down,
    name: '20261209_103824_site_pages',
  },
  {
    up: migration_20261209_153430_pages_cta.up,
    down: migration_20261209_153430_pages_cta.down,
    name: '20261209_153430_pages_cta',
  },
  {
    up: migration_20261209_155819_seating_plan.up,
    down: migration_20261209_155819_seating_plan.down,
    name: '20261209_155819_seating_plan',
  },
  {
    up: migration_20261209_165837_gift_list.up,
    down: migration_20261209_165837_gift_list.down,
    name: '20261209_165837_gift_list',
  },
  {
    up: migration_20261209_165900_team_invites.up,
    down: migration_20261209_165900_team_invites.down,
    name: '20261209_165900_team_invites',
  },
  {
    up: migration_20261209_165950_eve_chats.up,
    down: migration_20261209_165950_eve_chats.down,
    name: '20261209_165950_eve_chats',
  },
  {
    up: migration_20261209_170000_seed_site_content.up,
    down: migration_20261209_170000_seed_site_content.down,
    name: '20261209_170000_seed_site_content',
  },
  {
    up: migration_20261221_083110_task_manager.up,
    down: migration_20261221_083110_task_manager.down,
    name: '20261221_083110_task_manager',
  },
  {
    up: migration_20261230_121851_import_export.up,
    down: migration_20261230_121851_import_export.down,
    name: '20261230_121851_import_export'
  },
];
