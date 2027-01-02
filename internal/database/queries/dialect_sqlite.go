package queries

import (
	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/sqlb"
)

type sqliteDialect struct{}

func (sqliteDialect) Name() configs.Driver { return configs.DriverSQLite }

func (sqliteDialect) QuoteIdentifier(identifier string) string {
	return sqlb.QuoteWith(identifier, `"`)
}

func (sqliteDialect) BindVariable(position int) string { return sqlb.PositionalDollar(position) }

func (sqliteDialect) AutoIncrementClause() string { return " AUTOINCREMENT" }

func (sqliteDialect) TypePresets() []models.ColumnTypePreset {
	return []models.ColumnTypePreset{
		{Type: "integer", AutoIncrement: true},
		{Type: "text"},
		{Type: "real"},
		{Type: "numeric"},
		{Type: "blob"},
		{Type: "boolean"},
		{Type: "date"},
		{Type: "datetime"},
	}
}

func (sqliteDialect) InsertDefaultValuesClause() string { return "DEFAULT VALUES" }

func (sqliteDialect) CheckTableExists(tableName string) (string, []any) {
	return `SELECT 1 FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?`, []any{tableName}
}

func (sqliteDialect) ListTables() string {
	return `
SELECT '' AS table_schema, name AS table_name
FROM sqlite_master
WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'
ORDER BY name`
}

func (sqliteDialect) ListColumns(tableName string) (string, []any) {
	return `
SELECT
    p.name AS column_name,
    p.type AS data_type,
    (p.dflt_value IS NOT NULL) AS has_default,
    EXISTS (
        SELECT 1
        FROM pragma_index_list(?1) il
        JOIN pragma_index_info(il.name) ii ON ii.name = p.name
        WHERE il."unique" = 1 AND il.origin <> 'pk' AND il.partial = 0
          AND (SELECT COUNT(*) FROM pragma_index_info(il.name)) = 1
    ) AS is_unique,
    (p.pk = 1 AND lower(p.type) = 'integer'
        AND (SELECT COUNT(*) FROM pragma_table_info(?1) WHERE pk > 0) = 1) AS is_auto_increment,
    (p."notnull" = 0) AS is_nullable,
    p.pk AS pk_position,
    COALESCE((
        SELECT ii.seqno + 1
        FROM pragma_index_list(?1) o
        JOIN pragma_index_info(o.name) ii ON ii.name = p.name
        WHERE NOT EXISTS (SELECT 1 FROM pragma_table_info(?1) pk WHERE pk.pk > 0)
          AND o.name = (
              SELECT l.name
              FROM pragma_index_list(?1) l
              WHERE l."unique" = 1
                AND l.origin <> 'pk'
                AND l.partial = 0
                AND NOT EXISTS (
                    SELECT 1
                    FROM pragma_index_info(l.name) i
                    LEFT JOIN pragma_table_info(?1) k ON k.name = i.name
                    WHERE COALESCE(k."notnull", 0) = 0
                )
              ORDER BY (SELECT COUNT(*) FROM pragma_index_info(l.name)), l.name
              LIMIT 1
          )
        ORDER BY ii.seqno
        LIMIT 1
    ), 0) AS unique_key_position
FROM pragma_table_info(?1) AS p
ORDER BY p.cid`, []any{tableName}
}
