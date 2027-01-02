package repo

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/queries"
	"github.com/biisal/rowsql/internal/database/rowkey"
	"github.com/jmoiron/sqlx"

	_ "modernc.org/sqlite"
)

func newSQLiteRepo(t *testing.T, schemaStatements ...string) *Queries {
	t.Helper()
	db, err := sqlx.Open("sqlite", filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })

	for _, statement := range schemaStatements {
		if _, err := db.ExecContext(t.Context(), statement); err != nil {
			t.Fatalf("%s: %v", statement, err)
		}
	}

	builder, err := queries.NewBuilder(configs.DriverSQLite, 10)
	if err != nil {
		t.Fatal(err)
	}
	return New(db, configs.DriverSQLite, builder, 10)
}

func listTableRows(t *testing.T, repository *Queries, tableName string) []models.RowSet {
	t.Helper()
	rows, err := repository.ListRows(context.Background(), ListDataProps{TableName: tableName, Limit: 10})
	if err != nil {
		t.Fatal(err)
	}
	return rows
}

func countRows(t *testing.T, repository *Queries, tableName string) int {
	t.Helper()
	count, err := repository.GetRowCount(context.Background(), tableName)
	if err != nil {
		t.Fatal(err)
	}
	return count
}

func columnValue(row models.RowSet, columnName string) any {
	for _, column := range row.Columns {
		if column.ColumnName == columnName {
			return column.Value
		}
	}
	return nil
}

func TestUpdateRowChangesNonKeyColumn(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER)`,
		`INSERT INTO people (id, name, age) VALUES (1, 'old', 30)`,
	)
	original := listTableRows(t, repository, "people")[0]

	updatedColumns := make([]models.ColValue, len(original.Columns))
	copy(updatedColumns, original.Columns)
	for index := range updatedColumns {
		if updatedColumns[index].ColumnName == "name" {
			updatedColumns[index].Value = "new"
		}
	}

	err := repository.UpdateRow(context.Background(), "people", original.Key, updatedColumns)
	if err != nil {
		t.Fatal(err)
	}

	if got := columnValue(listTableRows(t, repository, "people")[0], "name"); got != "new" {
		t.Fatalf("name = %v, want new", got)
	}
}

func TestDeleteRowWithNullColumn(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE notes (id INTEGER PRIMARY KEY, title TEXT, body TEXT)`,
		`INSERT INTO notes (id, title, body) VALUES (1, 'first', NULL)`,
	)
	row := listTableRows(t, repository, "notes")[0]

	err := repository.DeleteRow(context.Background(), "notes", row.Key)
	if err != nil {
		t.Fatal(err)
	}
	if got := countRows(t, repository, "notes"); got != 0 {
		t.Fatalf("row count = %d, want 0", got)
	}
}

func TestDeleteRowInCompositeKeyTableRemovesOnlyThatRow(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE memberships (user_id INTEGER, role_id INTEGER, PRIMARY KEY (user_id, role_id))`,
		`INSERT INTO memberships VALUES (1, 10), (1, 20), (1, 30)`,
	)
	var target models.RowSet
	for _, row := range listTableRows(t, repository, "memberships") {
		if columnValue(row, "role_id") == int64(20) {
			target = row
		}
	}

	err := repository.DeleteRow(context.Background(), "memberships", target.Key)
	if err != nil {
		t.Fatal(err)
	}

	remaining := listTableRows(t, repository, "memberships")
	if len(remaining) != 2 {
		t.Fatalf("remaining rows = %d, want 2", len(remaining))
	}
	for _, row := range remaining {
		if columnValue(row, "role_id") == int64(20) {
			t.Fatal("row with role_id 20 should have been deleted")
		}
	}
}

func TestDeleteRowWithKeyFromEarlierSession(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT NOT NULL)`,
		`INSERT INTO tags (id, label) VALUES (1, 'a'), (2, 'b')`,
	)
	keyOfSecondRow := listTableRows(t, repository, "tags")[1].Key

	restartedRepository := New(repository.db, configs.DriverSQLite, repository.queryBuilder, 10)
	if err := restartedRepository.DeleteRow(context.Background(), "tags", keyOfSecondRow); err != nil {
		t.Fatal(err)
	}
	if got := countRows(t, restartedRepository, "tags"); got != 1 {
		t.Fatalf("row count = %d, want 1", got)
	}
}

func TestDeleteRowTwiceReportsRowNotFound(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT)`,
		`INSERT INTO tags (id, label) VALUES (1, 'a')`,
	)
	key := listTableRows(t, repository, "tags")[0].Key

	if err := repository.DeleteRow(context.Background(), "tags", key); err != nil {
		t.Fatal(err)
	}
	err := repository.DeleteRow(context.Background(), "tags", key)
	if !errors.Is(err, apperr.ErrorRowNotFound) {
		t.Fatalf("error = %v, want ErrorRowNotFound", err)
	}
}

func TestUpdateRowCanChangePrimaryKey(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT)`,
		`INSERT INTO tags (id, label) VALUES (1, 'a')`,
	)
	row := listTableRows(t, repository, "tags")[0]
	changes := []models.ColValue{{ColumnName: "id", Value: int64(5)}, {ColumnName: "label", Value: "a"}}

	if err := repository.UpdateRow(context.Background(), "tags", row.Key, changes); err != nil {
		t.Fatal(err)
	}
	if got := columnValue(listTableRows(t, repository, "tags")[0], "id"); got != int64(5) {
		t.Fatalf("id = %v, want 5", got)
	}
}

func TestUpdateRowRejectsUnknownColumn(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT)`,
		`INSERT INTO tags (id, label) VALUES (1, 'a')`,
	)
	row := listTableRows(t, repository, "tags")[0]
	changes := []models.ColValue{{ColumnName: `label" = 'x'; --`, Value: "b"}}

	err := repository.UpdateRow(context.Background(), "tags", row.Key, changes)
	if !errors.Is(err, apperr.ErrorInvalidColumn) {
		t.Fatalf("error = %v, want ErrorInvalidColumn", err)
	}
}

func TestListRowsOrdersByPrimaryKeyAndSupportsDescending(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT)`,
		`INSERT INTO tags (id, label) VALUES (3, 'c'), (1, 'a'), (2, 'b')`,
	)

	rows, err := repository.ListRows(context.Background(), ListDataProps{TableName: "tags", Limit: 10})
	if err != nil {
		t.Fatal(err)
	}
	var ids []any
	for _, row := range rows {
		ids = append(ids, columnValue(row, "id"))
	}
	if !reflect.DeepEqual(ids, []any{int64(1), int64(2), int64(3)}) {
		t.Fatalf("ids = %v", ids)
	}

	descending, err := repository.ListRows(
		context.Background(),
		ListDataProps{TableName: "tags", Limit: 10, Column: "label", Order: "DESC"},
	)
	if err != nil {
		t.Fatal(err)
	}
	if got := columnValue(descending[0], "label"); got != "c" {
		t.Fatalf("first label = %v, want c", got)
	}
}

func TestListTablesHidesHistoryAndKeepsOrder(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE b_table (id INTEGER)`,
		`CREATE TABLE a_table (id INTEGER)`,
	)
	repository.InsertHistory(context.Background(), "created")

	tables, err := repository.ListTables(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, table := range tables {
		names = append(names, table.TableName)
	}
	if !reflect.DeepEqual(names, []string{"a_table", "b_table"}) {
		t.Fatalf("names = %v", names)
	}
}

func TestHistoryRecordsInsertedRows(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t, `CREATE TABLE tags (label TEXT)`)
	ctx := context.Background()

	err := repository.InsertRow(ctx, "tags", []models.ColValue{{ColumnName: "label", Value: "a"}})
	if err != nil {
		t.Fatal(err)
	}

	history, err := repository.ListHistory(ctx, 10, 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(history) != 1 || history[0].Message != "Inserted row into table 'tags'" {
		t.Fatalf("unexpected history: %+v", history)
	}
}

func TestRunSQLQueryCapsRowsAndRecordsWrites(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t, `CREATE TABLE numbers (value INTEGER)`)
	ctx := context.Background()

	var insertStatements []string
	for value := 0; value < maxSQLEditorRows+5; value++ {
		insertStatements = append(insertStatements, fmt.Sprintf("(%d)", value))
	}
	if _, err := repository.RunSQLQuery(
		ctx,
		"INSERT INTO numbers VALUES "+strings.Join(insertStatements, ","),
	); err != nil {
		t.Fatal(err)
	}

	output, err := repository.RunSQLQuery(ctx, "SELECT value FROM numbers")
	if err != nil {
		t.Fatal(err)
	}
	if len(output.Rows) != maxSQLEditorRows || !output.Truncated {
		t.Fatalf("rows = %d, truncated = %v", len(output.Rows), output.Truncated)
	}

	history, err := repository.ListHistory(ctx, 10, 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(history) != 1 || !strings.HasPrefix(history[0].Message, "Ran SQL: INSERT INTO numbers") {
		t.Fatalf("history = %+v", history)
	}
}

func TestRunSQLQueryRefreshesColumnMetadataAfterAlter(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t, `CREATE TABLE items (name TEXT)`)
	ctx := context.Background()

	before, err := repository.ListColsMetaData(ctx, "items")
	if err != nil || len(before) != 1 {
		t.Fatalf("before = %v, %v", before, err)
	}
	if _, err := repository.RunSQLQuery(ctx, "ALTER TABLE items ADD COLUMN size INTEGER"); err != nil {
		t.Fatal(err)
	}
	after, err := repository.ListColsMetaData(ctx, "items")
	if err != nil || len(after) != 2 {
		t.Fatalf("after = %v, %v", after, err)
	}
}

func TestPlanRowKeyPriority(t *testing.T) {
	t.Parallel()
	t.Run("primary key wins over unique", func(t *testing.T) {
		cols := []models.ColValue{
			{ColumnName: "email", ColumnType: models.ColType{IsUnique: true, IsNull: false, UniqueKeyPosition: 1}},
			{ColumnName: "id", ColumnType: models.ColType{PkPosition: 1, IsPk: true}},
		}
		plan := planRowKey(cols)
		if plan.kind != rowkey.KindPrimary || !reflect.DeepEqual(plan.columns, []string{"id"}) {
			t.Fatalf("plan = %+v", plan)
		}
	})

	t.Run("unique key position selects ordered composite columns", func(t *testing.T) {
		cols := []models.ColValue{
			{ColumnName: "code", ColumnType: models.ColType{IsNull: false, UniqueKeyPosition: 2}},
			{ColumnName: "label", ColumnType: models.ColType{IsNull: true}},
			{ColumnName: "org_id", ColumnType: models.ColType{IsNull: false, UniqueKeyPosition: 1}},
		}
		plan := planRowKey(cols)
		if plan.kind != rowkey.KindUnique || !reflect.DeepEqual(plan.columns, []string{"org_id", "code"}) {
			t.Fatalf("plan = %+v", plan)
		}
	})

	t.Run("nullable unique without unique key position has no key", func(t *testing.T) {
		cols := []models.ColValue{
			{ColumnName: "code", ColumnType: models.ColType{IsUnique: true, IsNull: true}},
			{ColumnName: "label", ColumnType: models.ColType{IsNull: true}},
		}
		plan := planRowKey(cols)
		if plan.hasKey() {
			t.Fatalf("plan = %+v, want empty keyless plan", plan)
		}
		if got := plan.defaultOrderColumns(); got != nil {
			t.Fatalf("defaultOrderColumns = %v, want nil", got)
		}
	})

	t.Run("keyless table has no key", func(t *testing.T) {
		cols := []models.ColValue{
			{ColumnName: "a"},
			{ColumnName: "b"},
		}
		plan := planRowKey(cols)
		if plan.hasKey() {
			t.Fatalf("plan = %+v, want empty keyless plan", plan)
		}
		if got := plan.defaultOrderColumns(); got != nil {
			t.Fatalf("defaultOrderColumns = %v, want nil", got)
		}
	})
}

func TestSQLiteUniqueKeySelection(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE composite_unique (
			org_id INTEGER NOT NULL,
			code TEXT NOT NULL,
			label TEXT,
			UNIQUE (org_id, code)
		)`,
		`INSERT INTO composite_unique VALUES (1, 'b', 'second'), (1, 'a', 'first')`,
		`CREATE TABLE shortest_unique (a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL)`,
		`CREATE UNIQUE INDEX idx_wide ON shortest_unique (a, b)`,
		`CREATE UNIQUE INDEX idx_narrow ON shortest_unique (c)`,
		`INSERT INTO shortest_unique VALUES ('x', 'y', 'z')`,
		`CREATE TABLE nullable_unique (code TEXT UNIQUE, label TEXT)`,
		`INSERT INTO nullable_unique VALUES ('x', 'one'), (NULL, 'two')`,
		`CREATE TABLE partial_unique (code TEXT NOT NULL, active INTEGER NOT NULL)`,
		`CREATE UNIQUE INDEX idx_partial ON partial_unique (code) WHERE active = 1`,
		`INSERT INTO partial_unique VALUES ('x', 1)`,
		`CREATE TABLE expr_unique (code TEXT NOT NULL, label TEXT)`,
		`CREATE UNIQUE INDEX idx_expr ON expr_unique (lower(code))`,
		`INSERT INTO expr_unique VALUES ('X', 'one')`,
		`CREATE TABLE pk_and_unique (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE)`,
		`INSERT INTO pk_and_unique VALUES (1, 'a@example.com')`,
	)
	ctx := context.Background()

	compositeRows := listTableRows(t, repository, "composite_unique")
	if len(compositeRows) != 2 || columnValue(compositeRows[0], "code") != "a" {
		t.Fatalf("compositeRows not ordered by unique key: %+v", compositeRows)
	}
	compositeKey, err := rowkey.Decode(compositeRows[0].Key)
	if err != nil {
		t.Fatal(err)
	}
	if compositeKey.Kind != rowkey.KindUnique || !reflect.DeepEqual(compositeKey.Columns, []string{"org_id", "code"}) {
		t.Fatalf("compositeKey = %+v", compositeKey)
	}
	update := []models.ColValue{
		{ColumnName: "org_id", Value: int64(1)},
		{ColumnName: "code", Value: "a"},
		{ColumnName: "label", Value: "updated"},
	}
	if err := repository.UpdateRow(ctx, "composite_unique", compositeRows[0].Key, update); err != nil {
		t.Fatal(err)
	}
	if got := columnValue(listTableRows(t, repository, "composite_unique")[0], "label"); got != "updated" {
		t.Fatalf("updated label = %v, want updated", got)
	}
	if err := repository.DeleteRow(ctx, "composite_unique", compositeRows[0].Key); err != nil {
		t.Fatal(err)
	}
	if got := countRows(t, repository, "composite_unique"); got != 1 {
		t.Fatalf("remaining composite rows = %d, want 1", got)
	}

	shortestKey, err := rowkey.Decode(listTableRows(t, repository, "shortest_unique")[0].Key)
	if err != nil {
		t.Fatal(err)
	}
	if shortestKey.Kind != rowkey.KindUnique || !reflect.DeepEqual(shortestKey.Columns, []string{"c"}) {
		t.Fatalf("shortestKey = %+v, want unique on [c]", shortestKey)
	}

	for _, tableName := range []string{"nullable_unique", "partial_unique", "expr_unique"} {
		row := listTableRows(t, repository, tableName)[0]
		if row.Key != "" {
			t.Fatalf("%s row key = %q, want empty", tableName, row.Key)
		}
	}

	pkCols, err := repository.ListColsMetaData(ctx, "pk_and_unique")
	if err != nil {
		t.Fatal(err)
	}
	for _, col := range pkCols {
		if col.ColumnType.UniqueKeyPosition != 0 {
			t.Fatalf(
				"pk_and_unique.%s UniqueKeyPosition = %d, want 0",
				col.ColumnName,
				col.ColumnType.UniqueKeyPosition,
			)
		}
	}
}

func TestListRowsWorksOnSQLiteViewAndWithoutRowIDTable(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE base_items (code TEXT PRIMARY KEY, label TEXT) WITHOUT ROWID`,
		`INSERT INTO base_items (code, label) VALUES ('b', 'two'), ('a', 'one')`,
		`CREATE VIEW items_view AS SELECT code, label FROM base_items`,
	)
	ctx := context.Background()

	if err := repository.CheckTableExistsInDB(ctx, "items_view"); err != nil {
		t.Fatalf("view should exist: %v", err)
	}
	if err := repository.CheckTableExistsInDB(ctx, "base_items"); err != nil {
		t.Fatalf("without rowid table should exist: %v", err)
	}
	if err := repository.CheckTableExistsInDB(ctx, "missing_table"); err == nil {
		t.Fatal("missing_table should not exist")
	}

	viewRows := listTableRows(t, repository, "items_view")
	if len(viewRows) != 2 {
		t.Fatalf("viewRows len = %d, want 2", len(viewRows))
	}
	if viewRows[0].Key != "" {
		t.Fatalf("view row key = %q, want empty", viewRows[0].Key)
	}
	if err := repository.DeleteRow(ctx, "items_view", ""); !errors.Is(err, apperr.ErrorRowNotEditable) {
		t.Fatalf("DeleteRow on view error = %v, want ErrorRowNotEditable", err)
	}

	tableRows := listTableRows(t, repository, "base_items")
	if len(tableRows) != 2 || columnValue(tableRows[0], "code") != "a" {
		t.Fatalf("tableRows = %+v", tableRows)
	}
	tableKey, err := rowkey.Decode(tableRows[0].Key)
	if err != nil {
		t.Fatal(err)
	}
	if tableKey.Kind != rowkey.KindPrimary {
		t.Fatalf("base_items key kind = %s, want %s", tableKey.Kind, rowkey.KindPrimary)
	}
}

func TestKeylessTableAllowsInsertButRejectsReadEditDelete(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE notes (title TEXT, body TEXT)`,
		`INSERT INTO notes (title, body) VALUES ('same', NULL), ('same', NULL)`,
	)
	ctx := context.Background()

	rows := listTableRows(t, repository, "notes")
	if len(rows) != 2 || rows[0].Key != "" || rows[1].Key != "" {
		t.Fatalf("expected 2 keyless rows with empty key, got %+v", rows)
	}

	insert := []models.ColValue{
		{ColumnName: "title", Value: "added"},
		{ColumnName: "body", Value: nil},
	}
	if err := repository.InsertRow(ctx, "notes", insert); err != nil {
		t.Fatal(err)
	}
	if got := countRows(t, repository, "notes"); got != 3 {
		t.Fatalf("row count = %d, want 3", got)
	}

	forgedKey, err := (rowkey.Key{
		Kind:    rowkey.KindPrimary,
		Columns: []string{"title"},
		Values:  []any{"same"},
	}).Encode()
	if err != nil {
		t.Fatal(err)
	}

	for _, candidate := range []string{"", forgedKey} {
		if _, err := repository.GetRow(ctx, "notes", candidate); !errors.Is(err, apperr.ErrorRowNotEditable) {
			t.Fatalf("GetRow(%q) error = %v, want ErrorRowNotEditable", candidate, err)
		}
		if err := repository.UpdateRow(ctx, "notes", candidate, insert); !errors.Is(err, apperr.ErrorRowNotEditable) {
			t.Fatalf("UpdateRow(%q) error = %v, want ErrorRowNotEditable", candidate, err)
		}
		if err := repository.DeleteRow(ctx, "notes", candidate); !errors.Is(err, apperr.ErrorRowNotEditable) {
			t.Fatalf("DeleteRow(%q) error = %v, want ErrorRowNotEditable", candidate, err)
		}
	}
	if got := countRows(t, repository, "notes"); got != 3 {
		t.Fatalf("row count = %d, want 3", got)
	}
}

func TestDeleteAndUpdateRejectMismatchedKeyColumns(t *testing.T) {
	t.Parallel()
	repository := newSQLiteRepo(t,
		`CREATE TABLE tags (id INTEGER PRIMARY KEY, label TEXT)`,
		`INSERT INTO tags (id, label) VALUES (1, 'a')`,
	)
	ctx := context.Background()

	wrongKey, err := (rowkey.Key{
		Kind:    rowkey.KindPrimary,
		Columns: []string{"label"},
		Values:  []any{"a"},
	}).Encode()
	if err != nil {
		t.Fatal(err)
	}

	if err := repository.DeleteRow(ctx, "tags", wrongKey); !errors.Is(err, rowkey.ErrInvalidKey) {
		t.Fatalf("DeleteRow error = %v, want ErrInvalidKey", err)
	}
	changes := []models.ColValue{{ColumnName: "label", Value: "b"}}
	if err := repository.UpdateRow(ctx, "tags", wrongKey, changes); !errors.Is(err, rowkey.ErrInvalidKey) {
		t.Fatalf("UpdateRow error = %v, want ErrInvalidKey", err)
	}
	if got := countRows(t, repository, "tags"); got != 1 {
		t.Fatalf("row count = %d, want 1", got)
	}
}
