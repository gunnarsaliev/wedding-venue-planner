import * as migration_20261208_111413_initial from './20261208_111413_initial';
import * as migration_20261208_121309_add_mcp_api_keys from './20261208_121309_add_mcp_api_keys';
import * as migration_20261208_150000_add_guest_slugs from './20261208_150000_add_guest_slugs';
import * as migration_20261209_092847_add_blog from './20261209_092847_add_blog';
import * as migration_20261209_095200_localize_blog from './20261209_095200_localize_blog';
import * as migration_20261209_102531_blog_slug_lock from './20261209_102531_blog_slug_lock';
import * as migration_20261209_103824_site_pages from './20261209_103824_site_pages';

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
    name: '20261209_103824_site_pages'
  },
];
