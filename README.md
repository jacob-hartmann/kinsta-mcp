# Kinsta MCP Server

[![CI](https://github.com/jacob-hartmann/kinsta-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/jacob-hartmann/kinsta-mcp/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/jacob-hartmann/kinsta-mcp/badge.svg?branch=main)](https://coveralls.io/github/jacob-hartmann/kinsta-mcp?branch=main)
[![CodeQL](https://github.com/jacob-hartmann/kinsta-mcp/actions/workflows/codeql.yml/badge.svg)](https://github.com/jacob-hartmann/kinsta-mcp/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/jacob-hartmann/kinsta-mcp/badge)](https://securityscorecards.dev/viewer/?uri=github.com/jacob-hartmann/kinsta-mcp)
[![npm version](https://img.shields.io/npm/v/kinsta-mcp)](https://www.npmjs.com/package/kinsta-mcp)
[![npm downloads](https://img.shields.io/npm/dm/kinsta-mcp)](https://www.npmjs.com/package/kinsta-mcp)
[![License](https://img.shields.io/github/license/jacob-hartmann/kinsta-mcp)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server for the [Kinsta](https://kinsta.com/) WordPress hosting platform.

This server allows AI assistants (like Claude) to interact with your Kinsta sites and infrastructure securely via the [Kinsta API](https://kinsta.com/docs/kinsta-api/).

It supports MCP 2026-07-28 while remaining compatible with earlier stdio clients.

## Quick Start

### Prerequisites

- Node.js v22 or higher
- A Kinsta account with API access
- A Kinsta API key (see [Generate an API Key](#step-1-generate-a-kinsta-api-key))

### Step 1: Generate a Kinsta API Key

1. Log in to [MyKinsta](https://my.kinsta.com/)
2. Go to **Your name > Company settings > API Keys**
3. Click **Create API Key**
4. Choose an expiration and give the key a name
5. Click **Generate** and copy the key (it's only shown once)

You'll also need your **Company ID**, which can be found in MyKinsta under Company settings.

### Step 2: Configure Your MCP Client

Choose the setup that matches your MCP client:

#### Claude Desktop (Recommended)

Add to your `claude_desktop_config.json`:

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "kinsta": {
      "command": "npx",
      "args": ["-y", "kinsta-mcp"],
      "env": {
        "KINSTA_API_KEY": "your-api-key",
        "KINSTA_COMPANY_ID": "your-company-id"
      }
    }
  }
}
```

#### Claude Code (CLI)

Add to your Claude Code MCP settings (`~/.claude/mcp.json` or project-level):

```json
{
  "mcpServers": {
    "kinsta": {
      "command": "npx",
      "args": ["-y", "kinsta-mcp"],
      "env": {
        "KINSTA_API_KEY": "your-api-key",
        "KINSTA_COMPANY_ID": "your-company-id"
      }
    }
  }
}
```

#### Cursor

In Cursor settings, add an MCP server:

```json
{
  "mcpServers": {
    "kinsta": {
      "command": "npx",
      "args": ["-y", "kinsta-mcp"],
      "env": {
        "KINSTA_API_KEY": "your-api-key",
        "KINSTA_COMPANY_ID": "your-company-id"
      }
    }
  }
}
```

## Configuration Reference

### Environment Variables

| Variable              | Required | Default                     | Description                                                                      |
| --------------------- | -------- | --------------------------- | -------------------------------------------------------------------------------- |
| `KINSTA_API_KEY`      | Yes      | -                           | Kinsta API key (Bearer token)                                                    |
| `KINSTA_COMPANY_ID`   | Yes      | -                           | Your Kinsta company ID                                                           |
| `KINSTA_API_BASE_URL` | No       | `https://api.kinsta.com/v2` | API base URL (override for testing)                                              |
| `KINSTA_TOOLSETS`     | No       | all                         | Comma-separated tool groups to load. An unknown name stops the server at startup |
| `KINSTA_READ_ONLY`    | No       | `false`                     | `true` loads only the tools that change nothing                                  |

Requests time out after 30 seconds. Rate limited responses (429), and gateway or network errors on repeatable requests, are retried up to twice. Redirects are not followed.

`KINSTA_READ_ONLY` filters the tool list. Some read tools still return secrets, such as `kinsta_environments_ssh_password`. Use the API key's own role to limit what the key can do.

## Features

### Tools

The server provides **129 tools**: one for each of the 128 operations in Kinsta API 1.130.0, plus `kinsta_ping`. Group names in parentheses are the values of `KINSTA_TOOLSETS`. A tool marked "(read)" stays available with `KINSTA_READ_ONLY=true`.

Most changes are asynchronous: the tool returns an `operation_id` to poll with `kinsta_operations_status`.

#### General (`general`)

| Tool                       | Description                                                                       |
| -------------------------- | --------------------------------------------------------------------------------- |
| `kinsta_ping`              | Check that this server is running and that API credentials are configured. (read) |
| `kinsta_auth_validate`     | Check the configured API key and return its name, expiry and company ID. (read)   |
| `kinsta_operations_status` | Get the state of an asynchronous operation. (read)                                |

#### Company (`company`)

| Tool                                    | Description                                                                                                     |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `kinsta_company_users`                  | List the company's users with their user IDs, two-factor type and company or site roles. (read)                 |
| `kinsta_company_users_get`              | Get one company user with their roles. (read)                                                                   |
| `kinsta_company_users_set-company-role` | Replace the company-level role of an existing user, which changes what they can access.                         |
| `kinsta_company_users_set-site-roles`   | Set site roles for one or more existing users; each entry applies to every listed user.                         |
| `kinsta_company_regions`                | List the data center regions where the company can create sites. (read)                                         |
| `kinsta_company_api-keys`               | List the company's API keys with name, status and expiry. (read)                                                |
| `kinsta_company_activity-logs`          | List actions performed in the company, who started them and their result. (read)                                |
| `kinsta_company_plugins`                | List WordPress plugins across all company sites, with versions, vulnerability flags and pending updates. (read) |
| `kinsta_company_themes`                 | List WordPress themes across all company sites, with versions, vulnerability flags and pending updates. (read)  |

#### Invites (`invites`)

| Tool                     | Description                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `kinsta_invites_list`    | List invitations that have not been accepted yet, with the roles they grant. (read) |
| `kinsta_invites_company` | Email invitations that grant a company-wide role once accepted.                     |
| `kinsta_invites_sites`   | Email invitations that grant access to specific sites once accepted.                |
| `kinsta_invites_cancel`  | Cancel a pending invitation.                                                        |

#### Site labels (`labels`)

| Tool                   | Description                                                              |
| ---------------------- | ------------------------------------------------------------------------ |
| `kinsta_labels_list`   | List the company's site labels and the sites that carry each one. (read) |
| `kinsta_labels_add`    | Create a site label.                                                     |
| `kinsta_labels_rename` | Rename a site label; sites keep it under the new name.                   |
| `kinsta_labels_delete` | Delete a site label and remove it from every site that carries it.       |

#### DNS (Kinsta DNS) (`dns`)

| Tool                        | Description                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| `kinsta_dns_domains`        | List the DNS zones managed by Kinsta DNS. (read)                                               |
| `kinsta_dns_records`        | List the DNS records of a Kinsta DNS domain. (read)                                            |
| `kinsta_dns_records_create` | Create a DNS record.                                                                           |
| `kinsta_dns_records_update` | Change an existing record, found by name and type: add values, remove values or set the TTL.   |
| `kinsta_dns_records_delete` | Delete a record and all of its values from live DNS, which can take a website or mail offline. |

#### Sites (`sites`)

| Tool                        | Description                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `kinsta_sites_list`         | List the company's WordPress sites, optionally with their environments. (read)              |
| `kinsta_sites_get`          | Get one site with a short list of its environments. (read)                                  |
| `kinsta_sites_create`       | Create a site with WordPress installed.                                                     |
| `kinsta_sites_create-plain` | Create a site with an empty live environment and no WordPress, for example to migrate into. |
| `kinsta_sites_clone`        | Create a new site as a copy of an existing environment's files and database.                |
| `kinsta_sites_delete`       | Permanently delete a site with all its environments, files and databases.                   |
| `kinsta_sites_reset`        | Delete the site's files and database and replace them with a fresh WordPress install.       |

#### Environments (`environments`)

| Tool                                      | Description                                                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `kinsta_environments_list`                | List a site's environments with their IDs, domains, PHP version, SSH connection and cache IDs. (read)      |
| `kinsta_environments_create`              | Create a staging environment with a fresh WordPress install.                                               |
| `kinsta_environments_create-plain`        | Create an empty staging environment without WordPress.                                                     |
| `kinsta_environments_clone`               | Create a staging environment as a copy of an existing one, files and database included.                    |
| `kinsta_environments_push`                | Copy files and/or database from one environment to another.                                                |
| `kinsta_environments_delete`              | Permanently delete an environment with its files and database.                                             |
| `kinsta_environments_php-allocation`      | Set PHP threads and memory of one premium staging environment, within the site's PHP memory pool.          |
| `kinsta_environments_php-allocation-site` | Set PHP threads and memory for the live and standard staging environments, which affects the live website. |
| `kinsta_environments_webroot`             | Serve the site from a subfolder of its default web root.                                                   |
| `kinsta_environments_files`               | List the top folders of an environment, two levels deep. (read)                                            |
| `kinsta_environments_clear-all-cache`     | Clear the server, CDN and edge caches of an environment.                                                   |
| `kinsta_environments_redirects`           | Get one page of an environment's redirect rules and the total count. (read)                                |
| `kinsta_environments_redirects_update`    | Change the live redirect rules.                                                                            |
| `kinsta_environments_wp-cli`              | Run one WP-CLI command, which can change the site and its database.                                        |
| `kinsta_environments_phpmyadmin`          | Create a temporary phpMyAdmin login URL.                                                                   |
| `kinsta_environments_wpa_login-url`       | Create a passwordless wp-admin login link for an existing WordPress user.                                  |
| `kinsta_environments_wpa_create-user`     | Create a WordPress administrator.                                                                          |
| `kinsta_environments_wpa_user-exists`     | Check whether a WordPress administrator with this email exists. (read)                                     |

#### SFTP/SSH (`ssh`)

| Tool                                          | Description                                                   |
| --------------------------------------------- | ------------------------------------------------------------- |
| `kinsta_environments_ssh_status`              | Check whether SFTP/SSH access is enabled. (read)              |
| `kinsta_environments_ssh_toggle`              | Turn SFTP/SSH access on or off.                               |
| `kinsta_environments_ssh_password-access`     | Turn SFTP/SSH password authentication on or off.              |
| `kinsta_environments_ssh_generate-password`   | Replace the SFTP/SSH password; the old one stops working.     |
| `kinsta_environments_ssh_password`            | Return the current SFTP/SSH password in plain text. (read)    |
| `kinsta_environments_ssh_ip-allowlist`        | Get the IP addresses allowed to connect over SFTP/SSH. (read) |
| `kinsta_environments_ssh_ip-allowlist_update` | Replace the whole SFTP/SSH allowlist.                         |
| `kinsta_environments_ssh_config`              | Get the SFTP/SSH host, port, username and command. (read)     |
| `kinsta_environments_ssh_password-expiration` | Set how long the SFTP/SSH password stays valid.               |

#### Site tools (`site-tools`)

| Tool                              | Description                                                               |
| --------------------------------- | ------------------------------------------------------------------------- |
| `kinsta_tools_clear-cache`        | Clear the server-side page cache (not CDN or edge).                       |
| `kinsta_tools_restart-php`        | Restart the PHP engine.                                                   |
| `kinsta_tools_php-version`        | Change the PHP version of an environment.                                 |
| `kinsta_tools_denied-ips`         | Get the IP addresses and ranges blocked on an environment. (read)         |
| `kinsta_tools_denied-ips_update`  | Replace the whole denied IP list; entries left out are unblocked.         |
| `kinsta_tools_force-https_get`    | Get whether HTTP requests are redirected to HTTPS. (read)                 |
| `kinsta_tools_force-https_set`    | Change how the live site redirects HTTP to HTTPS.                         |
| `kinsta_tools_search-and-replace` | Search the database and, with perform_replacement, overwrite every match. |

#### Plugins and themes (`plugins-themes`)

| Tool                         | Description                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `kinsta_plugins_list`        | Deprecated by Kinsta: use kinsta_plugins_list-wp, which adds vulnerability flags and filters. (read) |
| `kinsta_plugins_list-wp`     | List plugins on an environment with versions, available updates and vulnerability flags. (read)      |
| `kinsta_plugins_update`      | Update one plugin to a version, overwriting its files on the site.                                   |
| `kinsta_plugins_bulk-update` | Update several plugins on an environment, overwriting their files.                                   |
| `kinsta_themes_list`         | Deprecated by Kinsta: use kinsta_themes_list-wp, which adds vulnerability flags and filters. (read)  |
| `kinsta_themes_list-wp`      | List themes on an environment with versions, available updates and vulnerability flags. (read)       |
| `kinsta_themes_update`       | Update one theme to a version, overwriting its files on the site.                                    |
| `kinsta_themes_bulk-update`  | Update several themes on an environment, overwriting their files.                                    |

#### Domains (`domains`)

| Tool                          | Description                                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `kinsta_domains_list`         | List the domains attached to an environment. (read)                                                              |
| `kinsta_domains_add`          | Add a domain to an environment, optionally with a custom SSL certificate and key (sent to Kinsta, never logged). |
| `kinsta_domains_delete`       | Remove domains from an environment; the site stops answering on them.                                            |
| `kinsta_domains_verification` | Get the DNS records that verify a domain and point it to Kinsta. (read)                                          |
| `kinsta_domains_set-primary`  | Make a domain the WordPress site URL.                                                                            |

#### Custom SSL certificates (`ssl`)

| Tool                | Description                                                                           |
| ------------------- | ------------------------------------------------------------------------------------- |
| `kinsta_ssl_get`    | Show for each domain whether a custom certificate is used and when it expires. (read) |
| `kinsta_ssl_create` | Install a custom certificate on domains, replacing what they serve.                   |
| `kinsta_ssl_delete` | Remove the custom certificate from domains.                                           |

#### Edge cache and CDN (`edge-cdn`)

| Tool                            | Description                                                             |
| ------------------------------- | ----------------------------------------------------------------------- |
| `kinsta_edge-cache_clear`       | Clear the edge cache of an environment, or of one URL.                  |
| `kinsta_edge-cache_toggle`      | Enable or disable edge caching, which affects live site speed and load. |
| `kinsta_cdn_clear-cache`        | Clear the CDN cache so files are fetched from the site again.           |
| `kinsta_cdn_image-optimization` | Set the CDN image optimization mode of an environment.                  |

#### Additional SFTP users (`sftp-users`)

| Tool                       | Description                                                               |
| -------------------------- | ------------------------------------------------------------------------- |
| `kinsta_sftp-users_list`   | List an environment's additional SFTP accounts and their port. (read)     |
| `kinsta_sftp-users_toggle` | Turn additional SFTP accounts on or off; off cuts access for all of them. |
| `kinsta_sftp-users_add`    | Create an additional SFTP account.                                        |
| `kinsta_sftp-users_remove` | Delete an additional SFTP account.                                        |

#### Bot protection (`bot-protection`)

| Tool                                           | Description                                                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `kinsta_bot-protection_level`                  | Get the bot protection level of an environment. (read)                                                |
| `kinsta_bot-protection_level_set`              | Set how aggressively bots are filtered.                                                               |
| `kinsta_bot-protection_ai-crawlers`            | Check whether AI crawlers are blocked. (read)                                                         |
| `kinsta_bot-protection_ai-crawlers_set`        | Block (enabled) or allow (disabled) AI crawlers.                                                      |
| `kinsta_bot-protection_wp-automations`         | Check whether typical WordPress automations pass bot protection. (read)                               |
| `kinsta_bot-protection_wp-automations_set`     | Allow typical WordPress automations through bot protection; disabled can break cron and integrations. |
| `kinsta_bot-protection_exception-rules`        | List the bot protection exception rules of an environment. (read)                                     |
| `kinsta_bot-protection_exception-rules_add`    | Skip, challenge or block requests matching an IP, path, user agent or country.                        |
| `kinsta_bot-protection_exception-rules_remove` | Remove an exception rule, so matching requests follow the protection level again.                     |

#### Analytics (`analytics`)

| Tool                                   | Description                                                             |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `kinsta_analytics_visits`              | Visits (unique IPs) of an environment over a period. (read)             |
| `kinsta_analytics_visits-usage`        | This month's billable visits of a site. (read)                          |
| `kinsta_analytics_bandwidth`           | Server bandwidth of an environment over a period. (read)                |
| `kinsta_analytics_bandwidth-usage`     | This month's billable server bandwidth of a site. (read)                |
| `kinsta_analytics_cdn-bandwidth`       | CDN bandwidth of an environment over a period. (read)                   |
| `kinsta_analytics_cdn-bandwidth-usage` | This month's billable CDN bandwidth of a site. (read)                   |
| `kinsta_analytics_disk-space`          | Daily disk space use of an environment. (read)                          |
| `kinsta_analytics_top-countries`       | Countries sending the most requests. (read)                             |
| `kinsta_analytics_top-cities`          | Cities sending the most requests. (read)                                |
| `kinsta_analytics_top-client-ips`      | Client IP addresses sending the most requests. (read)                   |
| `kinsta_analytics_top-asns`            | Networks (ASNs) sending the most requests. (read)                       |
| `kinsta_analytics_top-browsers`        | Browsers sending the most requests. (read)                              |
| `kinsta_analytics_top-hosts`           | Host names receiving the most requests. (read)                          |
| `kinsta_analytics_top-referrers`       | Referrers of the most requests. (read)                                  |
| `kinsta_analytics_top-uas`             | User agents sending the most requests. (read)                           |
| `kinsta_analytics_visits-dispersion`   | Share of visits by device type per day. (read)                          |
| `kinsta_analytics_response-codes`      | Requests per HTTP response code over time, to spot error spikes. (read) |
| `kinsta_analytics_bot-requests`        | Requests per traffic type over time. (read)                             |
| `kinsta_analytics_bot-results`         | Allowed, challenged and blocked requests over time. (read)              |
| `kinsta_analytics_bot-breakdown`       | Top paths, user agents, countries and IPs per traffic type. (read)      |
| `kinsta_analytics_bot-traffic-flow`    | Totals per traffic type and how bot protection handled them. (read)     |

#### Backups (`backups`)

| Tool                                 | Description                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `kinsta_backups_list`                | List the restorable backups (scheduled, manual, system) of an environment. (read)                         |
| `kinsta_backups_downloadable`        | List generated backup archives and their download links, which grant access to the site's data. (read)    |
| `kinsta_backups_create`              | Create a manual backup of files and database.                                                             |
| `kinsta_backups_restore`             | Restore a backup, overwriting the target environment's files and database, which may be the live website. |
| `kinsta_backups_delete`              | Permanently delete a backup.                                                                              |
| `kinsta_backups_create-downloadable` | Generate a downloadable archive.                                                                          |
| `kinsta_backups_next-downloadable`   | Check whether a downloadable backup can be generated now, and if not, when. (read)                        |

#### Logs (`logs`)

| Tool              | Description                                                                             |
| ----------------- | --------------------------------------------------------------------------------------- |
| `kinsta_logs_get` | Get the latest lines of an environment's error, access or cache performance log. (read) |

### Resources

Read-only, `application/json`.

| Resource URI                               | Description                        |
| ------------------------------------------ | ---------------------------------- |
| `kinsta://sites`                           | All sites in the company           |
| `kinsta://regions`                         | Regions where sites can be created |
| `kinsta://domains`                         | DNS zones managed by Kinsta DNS    |
| `kinsta://sites/{site_id}`                 | One site                           |
| `kinsta://sites/{site_id}/environments`    | Environments of a site             |
| `kinsta://domains/{domain_id}/dns-records` | DNS records of a zone              |

The templates list the available objects and complete their IDs.

### Prompts

| Prompt              | Description                                                    |
| ------------------- | -------------------------------------------------------------- |
| `deploy-site`       | Create a new WordPress site                                    |
| `manage-backups`    | List, create, restore, download and delete backups             |
| `push-environment`  | Push changes between environments, for example staging to live |
| `setup-domain`      | Add a custom domain to an environment                          |
| `troubleshoot-site` | Investigate errors or slowness                                 |
| `update-plugins`    | Back up an environment, then update its plugins                |

## Development

### Setup

```bash
# Clone the repo
git clone https://github.com/jacob-hartmann/kinsta-mcp.git
cd kinsta-mcp

# Use the Node.js version from .nvmrc
# (macOS/Linux nvm): nvm install && nvm use
# (Windows nvm-windows): nvm install 22 && nvm use 22
nvm install
nvm use

# Install dependencies
pnpm install

# Copy .env.example and configure
cp .env.example .env
# Edit .env with your API key and company ID
```

### Running Locally

```bash
# Development mode (auto-reload)
pnpm dev

# Production build
pnpm build

# Production run
pnpm start
```

### Debugging

You can use the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) to debug the server:

```bash
# Run from source
pnpm inspect

# Run from built output
pnpm inspect:dist
```

`pnpm inspect` loads `.env` automatically via `dotenv` (see `.env.example`).

If you see `Ignored build scripts: esbuild...`, run `pnpm approve-builds` and allow `esbuild`.
In CI we install dependencies with lifecycle scripts disabled (`pnpm install --ignore-scripts`) and then explicitly rebuild only `esbuild` for the production build job.

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on how to contribute to this project.

## Security

See [SECURITY.md](./SECURITY.md) for security policy and reporting vulnerabilities.

## Support

This is a community project provided "as is" with **no guaranteed support**. See [SUPPORT.md](./SUPPORT.md) for details.

## License

MIT © Jacob Hartmann
