<h1 align="center">RowSQL</h1>

<p align="center">
  <a href="https://opensource.org/licenses/MIT"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square" /></a>
</p>

RowSQL is a simple tool to view and manage your databases. It provides a clean web interface to look at your information, edit records, and track your activity without needing complex desktop software.

<img width="3356" height="2080" alt="rowsql landing" src="https://github.com/user-attachments/assets/402e7a9f-8765-478d-9ceb-be7d137be4e7" />

## Features

- **Easy Viewing**: See your data in a clear, organized table.
- **Direct Editing**: Add, update, or delete records using simple forms.
- **Activity Log**: See a history of the changes you've made.
- **Filtering**: Find exactly what you need with easy search and sort options.
- **Multiple Databases**: Works with SQLite, MySQL, and PostgreSQL.

## Quick Install

Run this command in your terminal to install RowSQL:

```bash
curl -fsSL https://raw.githubusercontent.com/biisal/rowsql/refs/heads/main/install | bash
```

## How to use

1. **Start RowSQL**: Run `rowsql` in your terminal. On first run, RowSQL creates `~/.rowsql/config.json` automatically with no terminal prompts and opens your browser.
2. **Choose or add a database**:
   - If a saved connection has `"default": true`, RowSQL connects to it automatically.
   - If only one connection exists, RowSQL connects to it automatically.
   - Otherwise (or if the startup connection fails), RowSQL opens the web Connection Picker where you can test, add, edit, delete, or connect to a database.
   - If `config.json` is invalid, the web UI lets you back up the old file with a timestamp and create a fresh `config.json`.
3. **Switch or manage connections**: While connected, switch databases from the sidebar selector or `Cmd+K`, and manage saved connections on the **Settings** page (`/settings`). All changes are written atomically to `config.json`.

### CLI Flags

- **`-c, --config`**: Path to `config.json` (default `~/.rowsql/config.json`).
- **`-e, --env`**: Alias for `--config`.
- **`--host`**: Override the server bind host from `config.json`.
- **`--port`**: Override the server listen port from `config.json`.
- **`-d, --dev`**: Run in development mode (skips the session token and enables debug logging).
- **`-v, --version`**: Print the current version.

### Configuration Details

Settings are stored in `~/.rowsql/config.json` (or `%USERPROFILE%\.rowsql\config.json` on Windows):

```json
{
  "host": "127.0.0.1",
  "port": 8080,
  "disable_auto_update": false,
  "max_items_per_page": 50,
  "min_items_per_page": 5,
  "log_file_path": "~/.rowsql/rowsql.log",
  "connections": [
    {
      "id": "conn_1",
      "name": "Local SQLite",
      "db_string": "my_local_data.db",
      "default": true
    },
    {
      "id": "conn_2",
      "name": "Customers Postgres",
      "db_string": "postgres://admin:password@localhost:5432/customers"
    }
  ]
}
```

- **`host` / `port`**: Bind address and starting port for the RowSQL web server.
- **`connections`**: Saved database connections managed through the web UI (or edited directly).
  - **`id`**: Unique identifier for the connection.
  - **`name`**: Display name shown in the Connection Picker, sidebar switcher, and Settings.
  - **`db_string`**: Database file path or connection URL.
  - **`default`**: Optional boolean. When `true`, RowSQL connects to this database on startup.
- **`disable_auto_update`**: If set to `true`, RowSQL stops checking for new versions automatically.
- **`max_items_per_page` / `min_items_per_page`**: Row pagination limits.
- **`log_file_path`**: File where RowSQL writes logs.

### Connection Examples

RowSQL uses a "connection string" (`db_string`) to find your database. Here are common formats:

- **SQLite**: Use the path to your database file (for example, `my_data.db`).
- **PostgreSQL or MySQL**: Use a standard connection address (for example, `postgres://user:password@localhost:5432/my_db`).

## Contributing

We welcome your help! If you find a bug or have a suggestion, please open an issue or submit a pull request.

For technical details and how to build from source, see [DEVELOPMENT.md](./DEVELOPMENT.md).

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<img src="./frontend/public/logo.png" alt="RowSQL Logo" height="100">
