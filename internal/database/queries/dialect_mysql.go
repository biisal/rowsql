package queries

import (
	"strings"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/sqlb"
)

type mysqlDialect struct{}

func (mysqlDialect) Name() configs.Driver { return configs.DriverMySQL }

func (mysqlDialect) QuoteIdentifier(identifier string) string {
	return sqlb.QuoteWith(identifier, "`")
}

func (mysqlDialect) BindVariable(int) string { return "?" }

var mysqlAutoIncrementTypes = map[string]bool{
	"TINYINT": true, "SMALLINT": true, "MEDIUMINT": true,
	"INT": true, "INTEGER": true, "BIGINT": true,
}

func (mysqlDialect) ApplyAutoIncrement(typeName string, compositePK bool) (string, string, error) {
	trimmed := strings.TrimSpace(typeName)
	if compositePK || strings.Contains(trimmed, "[") {
		return "", "", apperr.ErrorInvalidAutoIncrement
	}
	if !mysqlAutoIncrementTypes[baseTypeName(trimmed)] {
		return "", "", apperr.ErrorInvalidAutoIncrement
	}
	return trimmed, " AUTO_INCREMENT", nil
}

func (mysqlDialect) TypePresets() []models.ColumnTypePreset {
	return []models.ColumnTypePreset{
		{Type: "bigint", AutoIncrement: true},
		{Type: "int", AutoIncrement: true},
		{Type: "varchar(255)"},
		{Type: "text"},
		{Type: "decimal(18, 2)"},
		{Type: "double"},
		{Type: "boolean"},
		{Type: "date"},
		{Type: "datetime(6)"},
		{Type: "timestamp"},
		{Type: "time(6)"},
		{Type: "json"},
		{Type: "char(36)"},
		{Type: "longtext"},
	}
}

func (mysqlDialect) InsertDefaultValuesClause() string { return "() VALUES ()" }

func (mysqlDialect) LimitsWritesToOneRow() bool { return true }

func (mysqlDialect) PhysicalRowID() (PhysicalRowID, bool) { return PhysicalRowID{}, false }

func (mysqlDialect) CheckTableExists(tableName string) (string, []any) {
	return `SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?`, []any{
		tableName,
	}
}

func (mysqlDialect) ListTables() string {
	return `
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_type = 'BASE TABLE'
  AND table_schema = DATABASE()
ORDER BY table_name`
}

func (mysqlDialect) ListColumns(tableName string) (string, []any) {
	return `
SELECT
    c.column_name,
    c.data_type,
    (c.column_default IS NOT NULL) AS has_default,
    (c.column_key = 'UNI') AS is_unique,
    (c.extra LIKE '%auto_increment%') AS is_auto_increment,
    (c.is_nullable = 'YES') AS is_nullable,
    COALESCE(k.ordinal_position, 0) AS pk_position
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage k
    ON k.table_schema = c.table_schema
    AND k.table_name = c.table_name
    AND k.column_name = c.column_name
    AND k.constraint_name = 'PRIMARY'
WHERE c.table_schema = DATABASE() AND c.table_name = ?
ORDER BY c.ordinal_position`, []any{tableName}
}
