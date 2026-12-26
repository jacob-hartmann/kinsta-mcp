# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0] - 2026-12-26

One tool for every operation in Kinsta API 1.130.0 (129 tools), with typed results.

### Breaking changes

| Old                                                                                                                          | New                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `env_id` on `kinsta_edge-cache_clear`, `kinsta_edge-cache_toggle`, `kinsta_cdn_clear-cache`, `kinsta_cdn_image-optimization` | `environment_id`                                                                                                                                                      |
| `backup_id` as a string on `kinsta_backups_delete`                                                                           | a number                                                                                                                                                              |
| `offset` on `kinsta_environments_redirects`                                                                                  | `index`, a page number starting at 1                                                                                                                                  |
| `limit`, `offset`, `key`, `order`, `search_query`, `regex_search` on `kinsta_environments_redirects_update`                  | removed                                                                                                                                                               |
| Untyped `rules_to_update` and `new_value`                                                                                    | Typed rules with `domain`, `from`, `to` and `type`. `rules_to_update` holds the rules to add, replace or delete. `new_value` is one replacement rule, for UPDATE only |
| Any string as `exp_interval`                                                                                                 | `hours_24`, `days_7`, `days_30`, `days_90` or `never`                                                                                                                 |
| Longer `display_name` on `kinsta_environments_clone`                                                                         | At most 12 characters                                                                                                                                                 |
| Any `wp_command` starting with `wp `                                                                                         | At most 5000 characters, limited to the characters Kinsta accepts                                                                                                     |

Results are now also returned as `structuredContent`. Array responses are wrapped as `{ "items": [...] }`.

### Added

- Tools for bot protection and its analytics, custom SSL certificates, clearing all caches, single company users and their roles, invites and site labels.
- Output schemas, titles, input descriptions and all four annotations on every tool.
- `KINSTA_TOOLSETS` and `KINSTA_READ_ONLY`.
- Resources `kinsta://domains` and `kinsta://domains/{domain_id}/dns-records`, ID completion on resource templates, and cache hints.
- Prompts `troubleshoot-site` and `update-plugins`.
- Retries for rate limits and, on repeatable requests, gateway and network errors.

### Changed

- `kinsta_plugins_list` and `kinsta_themes_list` are marked deprecated, as in Kinsta's API. Use the `list-wp` tools.
- Tool errors say what to do next.
- A missing resource returns the protocol's invalid params error (-32602).

### Fixed

- `kinsta_operations_status` rejected real operation IDs because they contain a colon.
- Plugin and theme filters are now sent in the request body, as Kinsta documents them.
- Empty responses are treated as success.
- Redirect rule fields, paging, password expiration values and WP-CLI limits match the API.

### Security

- Redirects from the API are refused, so the API key is not sent anywhere else.

## [1.2.0] - 2026-12-26

Dependency release. Tools, resources and prompts are unchanged.

### Changed

- Updated runtime dependencies: `@modelcontextprotocol/server` 2.6.0 and `dotenv` 18.0.10.
- Updated development tooling, including TypeScript 6, Vitest 5, ESLint 10.17 and tsup 9, and the pinned GitHub Actions.

## [1.1.1] - 2026-11-26

This release updates dependencies only. Tools, resources, and prompts are unchanged.

### Security

- Updated `@modelcontextprotocol/server` from 2.0.0 to 2.4.0. This fixes advisories in the MCP TypeScript SDK that affected versions before 2.1.0 and 2.3.0.
- Updated `zod` from 4.6.5 to 4.6.7. This fixes memory exhaustion when validating oversized input.

### Changed

- Updated development tooling (MCP Inspector, Vitest, ESLint, Prettier, typescript-eslint, tsx, Node.js types) and the pinned GitHub Actions.

## [1.1.0] - 2026-09-15

### Added

- 18 tools added in Kinsta API 1.110.0, including WordPress admin, Force HTTPS, search and replace, analytics, and downloadable backups.

### Changed

- Tool names now use MCP-safe underscores instead of dots.
- Updated to MCP 2026-07-28 and refreshed the inspector, test tools, lint tools, and GitHub Actions.
- Updated existing tools to match Kinsta API 1.110.0 paths and request fields.

### Fixed

- Resource names are now accepted by clients with strict MCP name validation.
- Fixed tool discovery in Claude Desktop Chat and Cursor.
- Fixed WordPress plugin, theme, analytics, backup, domain, CDN, SSH, site tool, and log requests.

## [1.0.0] - 2026-02-08

### Added

- 83 MCP tools across 13 categories (connectivity, auth, operations, company, sites, environments, site-tools, plugins & themes, domains, DNS, edge cache & CDN, SFTP users, backups, analytics, logs)
- 6 MCP resources (sites list, site details, site environments, regions)
- 4 guided prompts (deploy-site, manage-backups, push-environment, setup-domain)
- Comprehensive test suite (26 test files covering all tools, resources, prompts, and utilities)
- Client-side caching for Kinsta API client
- Tool titles and detailed descriptions for improved discoverability

### Changed

- Refactored API paths for domain and environment tools
- Enhanced error handling and input validation across all tools
- Improved server instructions for better LLM guidance

### Fixed

- ESLint compatibility with TypeScript (downgraded to 9.x)

### Security

- Updated GitHub Actions dependencies (CodeQL, Harden-Runner, SBOM-Action)
