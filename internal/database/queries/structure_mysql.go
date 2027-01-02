package queries

func (mysqlDialect) TableColumns(tableName string) (string, []any) {
	return `
SELECT
    c.table_schema,
    c.ordinal_position,
    c.column_name,
    c.column_type,
    (c.is_nullable = 'YES') AS is_nullable,
    c.column_default,
    COALESCE(k.ordinal_position, 0) AS pk_position,
    (c.column_key = 'UNI') AS is_unique,
    (c.extra LIKE '%auto_increment%') AS is_auto_increment,
    COALESCE(c.extra, '') AS extra,
    COALESCE(c.column_comment, '') AS comment
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage k
    ON k.table_schema = c.table_schema
    AND k.table_name = c.table_name
    AND k.column_name = c.column_name
    AND k.constraint_name = 'PRIMARY'
WHERE c.table_schema = DATABASE()
  AND c.table_name = ?
ORDER BY c.ordinal_position`, []any{tableName}
}

func (mysqlDialect) TableIndexes(tableName string) (string, []any) {
	return `
SELECT
    s.index_name,
    CASE
        WHEN s.sub_part IS NOT NULL THEN CONCAT(COALESCE(s.column_name, ''), '(', s.sub_part, ')')
        ELSE COALESCE(s.column_name, '')
    END AS column_name,
    (s.non_unique = 0) AS is_unique,
    (s.index_name = 'PRIMARY') AS is_primary,
    COALESCE(s.index_type, '') AS index_type,
    '' AS predicate,
    '' AS definition
FROM information_schema.statistics s
WHERE s.table_schema = DATABASE()
  AND s.table_name = ?
ORDER BY (s.index_name = 'PRIMARY') DESC, s.index_name ASC, s.seq_in_index ASC`, []any{tableName}
}

func (mysqlDialect) TableForeignKeys(tableName string) (string, []any) {
	return `
SELECT
    kcu.constraint_name,
    kcu.column_name,
    kcu.referenced_table_schema,
    kcu.referenced_table_name,
    kcu.referenced_column_name,
    rc.update_rule,
    rc.delete_rule
FROM information_schema.key_column_usage kcu
JOIN information_schema.referential_constraints rc
    ON rc.constraint_schema = kcu.table_schema
    AND rc.table_name = kcu.table_name
    AND rc.constraint_name = kcu.constraint_name
WHERE kcu.table_schema = DATABASE()
  AND kcu.table_name = ?
  AND kcu.referenced_table_name IS NOT NULL
ORDER BY kcu.constraint_name ASC, kcu.ordinal_position ASC`, []any{tableName}
}

func (d mysqlDialect) TableCreateDefinition(tableName string) CreateDefinitionQuery {
	return CreateDefinitionQuery{
		Mode:  CreateDefinitionShowCreate,
		Query: "SHOW CREATE TABLE " + d.QuoteIdentifier(tableName),
	}
}

func (mysqlDialect) TableEngineInfo(tableName string) (string, []any, bool) {
	return `
SELECT
    COALESCE(t.engine, '') AS engine,
    COALESCE(t.table_collation, '') AS collation,
    COALESCE(ccsa.character_set_name, '') AS charset,
    COALESCE(t.table_comment, '') AS comment,
    t.table_rows AS row_count,
    t.auto_increment AS auto_increment,
    t.data_length AS data_bytes,
    t.index_length AS index_bytes,
    CASE
        WHEN t.data_length IS NOT NULL OR t.index_length IS NOT NULL
            THEN COALESCE(t.data_length, 0) + COALESCE(t.index_length, 0)
        ELSE NULL
    END AS total_bytes
FROM information_schema.tables t
LEFT JOIN information_schema.collation_character_set_applicability ccsa
    ON ccsa.collation_name = t.table_collation
WHERE t.table_schema = DATABASE()
  AND t.table_name = ?`, []any{tableName}, true
}
