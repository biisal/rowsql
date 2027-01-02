package queries

import (
	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/sqlb"
)

type mysqlDialect struct{}

func (mysqlDialect) Name() configs.Driver { return configs.DriverMySQL }

func (mysqlDialect) QuoteIdentifier(identifier string) string {
	return sqlb.QuoteWith(identifier, "`")
}

func (mysqlDialect) BindVariable(int) string { return "?" }

func (mysqlDialect) AutoIncrementClause() string { return " AUTO_INCREMENT" }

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
    COALESCE(k.ordinal_position, 0) AS pk_position,
    COALESCE(uk.position, 0) AS unique_key_position
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage k
    ON k.table_schema = c.table_schema
    AND k.table_name = c.table_name
    AND k.column_name = c.column_name
    AND k.constraint_name = 'PRIMARY'
LEFT JOIN (
    SELECT s.column_name, s.seq_in_index AS position
    FROM information_schema.statistics s
    WHERE s.table_schema = DATABASE()
      AND s.table_name = ?
      AND s.index_name = (
          SELECT s2.index_name
          FROM information_schema.statistics s2
          LEFT JOIN information_schema.columns c2
              ON c2.table_schema = s2.table_schema
              AND c2.table_name = s2.table_name
              AND c2.column_name = s2.column_name
          WHERE s2.table_schema = DATABASE()
            AND s2.table_name = ?
            AND s2.non_unique = 0
            AND s2.index_name <> 'PRIMARY'
            AND NOT EXISTS (
                SELECT 1
                FROM information_schema.statistics pk
                WHERE pk.table_schema = DATABASE()
                  AND pk.table_name = ?
                  AND pk.index_name = 'PRIMARY'
            )
          GROUP BY s2.index_name
          HAVING SUM(
              s2.column_name IS NULL
              OR s2.sub_part IS NOT NULL
              OR c2.is_nullable IS NULL
              OR c2.is_nullable = 'YES'
          ) = 0
          ORDER BY COUNT(*), s2.index_name
          LIMIT 1
      )
) uk ON uk.column_name = c.column_name
WHERE c.table_schema = DATABASE() AND c.table_name = ?
ORDER BY c.ordinal_position`, []any{tableName, tableName, tableName, tableName}
}
