package queries

func (sqliteDialect) TableColumns(tableName string) (string, []any) {
	return `
SELECT
    '' AS table_schema,
    ROW_NUMBER() OVER (ORDER BY p.cid) AS ordinal_position,
    p.name AS column_name,
    p.type AS data_type,
    (p."notnull" = 0) AS is_nullable,
    p.dflt_value AS column_default,
    p.pk AS pk_position,
    EXISTS (
        SELECT 1
        FROM pragma_index_list(?) il
        JOIN pragma_index_info(il.name) ii ON ii.name = p.name
        WHERE il."unique" = 1 AND il.origin <> 'pk'
          AND (SELECT COUNT(*) FROM pragma_index_info(il.name)) = 1
    ) AS is_unique,
    (p.pk = 1 AND lower(p.type) = 'integer'
        AND (SELECT COUNT(*) FROM pragma_table_info(?) WHERE pk > 0) = 1) AS is_auto_increment,
    CASE p.hidden
        WHEN 2 THEN 'GENERATED VIRTUAL'
        WHEN 3 THEN 'GENERATED STORED'
        ELSE ''
    END AS extra,
    '' AS comment
FROM pragma_table_xinfo(?) AS p
WHERE p.hidden IN (0, 2, 3)
ORDER BY p.cid`, []any{tableName, tableName, tableName}
}

func (sqliteDialect) TableIndexes(tableName string) (string, []any) {
	return `
SELECT
    il.name AS index_name,
    COALESCE(ii.name, '') AS column_name,
    (il."unique" = 1) AS is_unique,
    (il.origin = 'pk') AS is_primary,
    '' AS index_type,
    '' AS predicate,
    COALESCE(sm.sql, '') AS definition
FROM pragma_index_list(?) il
JOIN pragma_index_info(il.name) ii ON 1 = 1
LEFT JOIN sqlite_master sm ON sm.type = 'index' AND sm.name = il.name
ORDER BY (il.origin = 'pk') DESC, il.name ASC, ii.seqno ASC`, []any{tableName}
}

func (sqliteDialect) TableForeignKeys(tableName string) (string, []any) {
	return `
SELECT
    'fk_' || CAST(id AS TEXT) AS constraint_name,
    "from" AS column_name,
    '' AS referenced_schema,
    "table" AS referenced_table,
    COALESCE("to", '') AS referenced_column,
    on_update,
    on_delete
FROM pragma_foreign_key_list(?)
ORDER BY id ASC, seq ASC`, []any{tableName}
}

func (sqliteDialect) TableCreateDefinition(tableName string) CreateDefinitionQuery {
	return CreateDefinitionQuery{
		Mode:  CreateDefinitionSingleRow,
		Query: `SELECT COALESCE(sql, '') FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?`,
		Args:  []any{tableName},
	}
}

func (sqliteDialect) TableEngineInfo(string) (string, []any, bool) {
	return "", nil, false
}
