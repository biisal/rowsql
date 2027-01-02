package models

type TableStructure struct {
	TableName        string            `json:"tableName"`
	TableSchema      string            `json:"tableSchema,omitempty"`
	CreateDefinition string            `json:"createDefinition"`
	Columns          []TableColumn     `json:"columns"`
	PrimaryKey       *TablePrimaryKey  `json:"primaryKey,omitempty"`
	Indexes          []TableIndex      `json:"indexes"`
	ForeignKeys      []TableForeignKey `json:"foreignKeys"`
	EngineInfo       *TableEngineInfo  `json:"engineInfo,omitempty"`
}

type TableColumn struct {
	OrdinalPosition    int     `json:"ordinalPosition"`
	Name               string  `json:"name"`
	DataType           string  `json:"dataType"`
	Nullable           bool    `json:"nullable"`
	Default            *string `json:"default,omitempty"`
	IsPrimaryKey       bool    `json:"isPrimaryKey"`
	PrimaryKeyPosition int     `json:"primaryKeyPosition,omitempty"`
	IsUnique           bool    `json:"isUnique"`
	AutoIncrement      bool    `json:"autoIncrement"`
	Extra              string  `json:"extra,omitempty"`
	Comment            string  `json:"comment,omitempty"`
}

type TablePrimaryKey struct {
	Name    string   `json:"name,omitempty"`
	Columns []string `json:"columns"`
}

type TableIndex struct {
	Name       string   `json:"name"`
	Columns    []string `json:"columns"`
	IsUnique   bool     `json:"isUnique"`
	IsPrimary  bool     `json:"isPrimary"`
	Type       string   `json:"type,omitempty"`
	Predicate  string   `json:"predicate,omitempty"`
	Definition string   `json:"definition,omitempty"`
}

type TableForeignKey struct {
	Name              string   `json:"name"`
	Columns           []string `json:"columns"`
	ReferencedSchema  string   `json:"referencedSchema,omitempty"`
	ReferencedTable   string   `json:"referencedTable"`
	ReferencedColumns []string `json:"referencedColumns"`
	OnUpdate          string   `json:"onUpdate,omitempty"`
	OnDelete          string   `json:"onDelete,omitempty"`
}

type TableEngineInfo struct {
	Engine        string `json:"engine,omitempty"`
	Collation     string `json:"collation,omitempty"`
	Charset       string `json:"charset,omitempty"`
	Comment       string `json:"comment,omitempty"`
	RowCount      *int64 `json:"rowCount,omitempty"`
	AutoIncrement *int64 `json:"autoIncrement,omitempty"`
	DataBytes     *int64 `json:"dataBytes,omitempty"`
	IndexBytes    *int64 `json:"indexBytes,omitempty"`
	TotalBytes    *int64 `json:"totalBytes,omitempty"`
}
