package service

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/biisal/rowsql/configs"
	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/database/models"
	"github.com/biisal/rowsql/internal/database/queries"
	"github.com/biisal/rowsql/internal/database/repo"
	"github.com/biisal/rowsql/internal/logger"
	"github.com/biisal/rowsql/internal/utils"
	_ "github.com/go-sql-driver/mysql"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/jmoiron/sqlx"
	_ "modernc.org/sqlite"
)

const (
	ConnectionStatusDisconnected = "disconnected"
	ConnectionStatusConnected    = "connected"

	defaultConnectTimeout = 15 * time.Second
	testConnectionTimeout = 5 * time.Second
)

type ConnectionSummary struct {
	ID       string         `json:"id"`
	Name     string         `json:"name"`
	DBString string         `json:"dbString"`
	Driver   configs.Driver `json:"driver"`
	Default  bool           `json:"default"`
}

type ActiveConnection struct {
	ID       string         `json:"id"`
	Name     string         `json:"name"`
	DBString string         `json:"dbString"`
	Driver   configs.Driver `json:"driver"`
	Default  bool           `json:"default"`
}

type StartupError struct {
	ConnectionID   string `json:"connectionId"`
	ConnectionName string `json:"connectionName"`
	Message        string `json:"message"`
}

type ConnectionSnapshot struct {
	Status           string              `json:"status"`
	ActiveConnection *ActiveConnection   `json:"activeConnection,omitempty"`
	StartupError     *StartupError       `json:"startupError,omitempty"`
	ConfigError      string              `json:"configError,omitempty"`
	ConfigMissing    bool                `json:"configMissing,omitempty"`
	ConfigPath       string              `json:"configPath,omitempty"`
	Connections      []ConnectionSummary `json:"connections"`
}

type ResetConfigResult struct {
	ConfigPath string `json:"configPath"`
	BackupPath string `json:"backupPath,omitempty"`
}

type TestConnectionResult struct {
	OK      bool           `json:"ok"`
	Driver  configs.Driver `json:"driver"`
	Message string         `json:"message"`
}

type ConnectionService interface {
	Snapshot() (*ConnectionSnapshot, error)
	AddConnection(name, dbString string, isDefault bool) (*ConnectionSummary, error)
	UpdateConnection(id, name, dbString string, isDefault bool) (*ConnectionSummary, error)
	DeleteConnection(id string) error
	TestConnection(ctx context.Context, dbString string) (*TestConnectionResult, error)
	Connect(ctx context.Context, id string) (*ActiveConnection, error)
	Disconnect() error
	ResetConfig() (*ResetConfigResult, error)
}

type activeSession struct {
	info ActiveConnection
	db   *sqlx.DB
	svc  DBService
}

type ConnectionManager struct {
	store           *configs.Store
	maxItemsPerPage int

	connectMu  sync.Mutex
	stateMu    sync.RWMutex
	active     *activeSession
	startupErr *StartupError
}

var (
	_ DBService         = (*ConnectionManager)(nil)
	_ ConnectionService = (*ConnectionManager)(nil)
)

func NewConnectionManager(store *configs.Store, maxItemsPerPage int) *ConnectionManager {
	return &ConnectionManager{
		store:           store,
		maxItemsPerPage: maxItemsPerPage,
	}
}

func detectDriverCopy(raw string) (configs.Driver, string, error) {
	dsn := strings.TrimSpace(raw)
	driver, err := utils.DetectDriver(&dsn)
	if err != nil {
		return "", "", err
	}
	return driver, dsn, nil
}

func (m *ConnectionManager) ConnectStartup(ctx context.Context) {
	cfg, err := m.store.Load()
	if err != nil {
		logger.Errorln("Failed to load config for startup connection:", err)
		return
	}

	target, ok := configs.StartupTarget(cfg.Connections)
	if !ok {
		logger.Info("No startup connection selected; starting disconnected")
		return
	}

	logger.Info("Connecting to startup database '%s'...", target.Name)
	if _, err := m.Connect(ctx, target.ID); err != nil {
		logger.Errorln("Failed to connect to startup database:", err)
		m.stateMu.Lock()
		m.startupErr = &StartupError{
			ConnectionID:   target.ID,
			ConnectionName: target.Name,
			Message:        err.Error(),
		}
		m.stateMu.Unlock()
	}
}

func (m *ConnectionManager) Snapshot() (*ConnectionSnapshot, error) {
	snapshot := &ConnectionSnapshot{
		Status:      ConnectionStatusDisconnected,
		ConfigPath:  m.store.Path(),
		Connections: []ConnectionSummary{},
	}

	m.stateMu.RLock()
	if m.active != nil {
		info := m.active.info
		snapshot.Status = ConnectionStatusConnected
		snapshot.ActiveConnection = &info
	}
	if m.startupErr != nil {
		errCopy := *m.startupErr
		snapshot.StartupError = &errCopy
	}
	m.stateMu.RUnlock()

	cfg, err := m.store.Load()
	if err != nil {
		snapshot.ConfigError = err.Error()
		snapshot.ConfigMissing = errors.Is(err, os.ErrNotExist)
		return snapshot, nil
	}

	summaries := make([]ConnectionSummary, 0, len(cfg.Connections))
	for _, conn := range cfg.Connections {
		driver, _, detectErr := detectDriverCopy(conn.DBString)
		if detectErr != nil {
			driver = ""
		}
		summaries = append(summaries, ConnectionSummary{
			ID:       conn.ID,
			Name:     conn.Name,
			DBString: conn.DBString,
			Driver:   driver,
			Default:  conn.Default,
		})
	}
	snapshot.Connections = summaries

	return snapshot, nil
}

func (m *ConnectionManager) AddConnection(name, dbString string, isDefault bool) (*ConnectionSummary, error) {
	trimmedName := strings.TrimSpace(name)
	if trimmedName == "" {
		return nil, fmt.Errorf("%w: connection name is required", apperr.ErrorInvalidConnection)
	}
	driver, _, err := detectDriverCopy(dbString)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", apperr.ErrorInvalidConnection, err)
	}

	created, err := m.store.AddConnection(trimmedName, strings.TrimSpace(dbString), isDefault)
	if err != nil {
		return nil, err
	}

	if created.Default {
		m.stateMu.Lock()
		if m.active != nil {
			m.active.info.Default = false
		}
		m.stateMu.Unlock()
	}

	return &ConnectionSummary{
		ID:       created.ID,
		Name:     created.Name,
		DBString: created.DBString,
		Driver:   driver,
		Default:  created.Default,
	}, nil
}

func (m *ConnectionManager) UpdateConnection(
	id string,
	name string,
	dbString string,
	isDefault bool,
) (*ConnectionSummary, error) {
	trimmedName := strings.TrimSpace(name)
	if trimmedName == "" {
		return nil, fmt.Errorf("%w: connection name is required", apperr.ErrorInvalidConnection)
	}
	driver, _, err := detectDriverCopy(dbString)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", apperr.ErrorInvalidConnection, err)
	}

	updated, err := m.store.UpdateConnection(id, trimmedName, strings.TrimSpace(dbString), isDefault)
	if err != nil {
		return nil, err
	}

	m.stateMu.Lock()
	if m.startupErr != nil && m.startupErr.ConnectionID == updated.ID {
		m.startupErr = nil
	}
	if m.active != nil {
		if m.active.info.ID == updated.ID {
			m.active.info.Name = updated.Name
			m.active.info.Default = updated.Default
		} else if updated.Default {
			m.active.info.Default = false
		}
	}
	m.stateMu.Unlock()

	return &ConnectionSummary{
		ID:       updated.ID,
		Name:     updated.Name,
		DBString: updated.DBString,
		Driver:   driver,
		Default:  updated.Default,
	}, nil
}

func (m *ConnectionManager) DeleteConnection(id string) error {
	m.connectMu.Lock()
	defer m.connectMu.Unlock()

	if err := m.store.DeleteConnection(id); err != nil {
		return err
	}

	var oldDB *sqlx.DB
	m.stateMu.Lock()
	if m.startupErr != nil && m.startupErr.ConnectionID == id {
		m.startupErr = nil
	}
	if m.active != nil && m.active.info.ID == id {
		oldDB = m.active.db
		m.active = nil
	}
	m.stateMu.Unlock()

	if oldDB != nil {
		if err := oldDB.Close(); err != nil {
			logger.Errorln("Failed to close deleted database connection:", err)
		}
	}
	return nil
}

func (m *ConnectionManager) TestConnection(ctx context.Context, dbString string) (*TestConnectionResult, error) {
	driver, dsn, err := detectDriverCopy(dbString)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", apperr.ErrorInvalidConnection, err)
	}

	if driver == configs.DriverSQLite &&
		dsn != ":memory:" &&
		!strings.HasPrefix(strings.ToLower(dsn), "file:") {
		_, statErr := os.Stat(dsn)
		if errors.Is(statErr, os.ErrNotExist) {
			parentInfo, dirErr := os.Stat(filepath.Dir(dsn))
			if dirErr != nil || !parentInfo.IsDir() {
				return &TestConnectionResult{
					OK:      false,
					Driver:  driver,
					Message: "SQLite parent directory does not exist",
				}, nil
			}
			return &TestConnectionResult{
				OK:      true,
				Driver:  driver,
				Message: "SQLite file does not exist yet and will be created on connect",
			}, nil
		}
		if statErr != nil {
			return &TestConnectionResult{
				OK:      false,
				Driver:  driver,
				Message: statErr.Error(),
			}, nil
		}
	}

	testCtx, cancel := context.WithTimeout(ctx, testConnectionTimeout)
	defer cancel()

	dbConn, err := sqlx.ConnectContext(testCtx, string(driver), dsn)
	if err != nil {
		return &TestConnectionResult{
			OK:      false,
			Driver:  driver,
			Message: err.Error(),
		}, nil
	}
	defer func() {
		if closeErr := dbConn.Close(); closeErr != nil {
			logger.Errorln("Failed to close test database connection:", closeErr)
		}
	}()

	if err := dbConn.PingContext(testCtx); err != nil {
		return &TestConnectionResult{
			OK:      false,
			Driver:  driver,
			Message: err.Error(),
		}, nil
	}

	return &TestConnectionResult{
		OK:      true,
		Driver:  driver,
		Message: fmt.Sprintf("Connected to %s successfully", driver),
	}, nil
}

func (m *ConnectionManager) Connect(ctx context.Context, id string) (*ActiveConnection, error) {
	m.connectMu.Lock()
	defer m.connectMu.Unlock()

	cfg, err := m.store.Load()
	if err != nil {
		return nil, err
	}

	var target *configs.SavedConnection
	for i := range cfg.Connections {
		if cfg.Connections[i].ID == id {
			c := cfg.Connections[i]
			target = &c
			break
		}
	}
	if target == nil {
		return nil, apperr.ErrorConnectionNotFound
	}

	driver, dsn, err := detectDriverCopy(target.DBString)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", apperr.ErrorInvalidConnection, err)
	}

	connectCtx, cancel := context.WithTimeout(ctx, defaultConnectTimeout)
	defer cancel()

	dbConn, err := sqlx.ConnectContext(connectCtx, string(driver), dsn)
	if err != nil {
		return nil, err
	}

	queryBuilder, err := queries.NewBuilder(driver, m.maxItemsPerPage)
	if err != nil {
		_ = dbConn.Close()
		return nil, err
	}

	dbRepo := repo.New(dbConn, driver, queryBuilder, m.maxItemsPerPage)
	if err := dbRepo.Init(connectCtx); err != nil {
		_ = dbConn.Close()
		return nil, err
	}

	dbSvc := NewService(dbRepo, m.maxItemsPerPage)
	info := ActiveConnection{
		ID:       target.ID,
		Name:     target.Name,
		DBString: target.DBString,
		Driver:   driver,
		Default:  target.Default,
	}

	var oldDB *sqlx.DB
	m.stateMu.Lock()
	if m.active != nil {
		oldDB = m.active.db
	}
	m.active = &activeSession{
		info: info,
		db:   dbConn,
		svc:  dbSvc,
	}
	m.startupErr = nil
	m.stateMu.Unlock()

	if oldDB != nil {
		if closeErr := oldDB.Close(); closeErr != nil {
			logger.Errorln("Failed to close previous database connection:", closeErr)
		}
	}

	logger.Info("Connected to %s database '%s'", driver, info.Name)
	infoCopy := info
	return &infoCopy, nil
}

func (m *ConnectionManager) Disconnect() error {
	m.connectMu.Lock()
	defer m.connectMu.Unlock()

	var oldDB *sqlx.DB
	m.stateMu.Lock()
	if m.active != nil {
		oldDB = m.active.db
		m.active = nil
	}
	m.startupErr = nil
	m.stateMu.Unlock()

	if oldDB != nil {
		if err := oldDB.Close(); err != nil {
			return err
		}
	}
	return nil
}

func (m *ConnectionManager) ResetConfig() (*ResetConfigResult, error) {
	m.connectMu.Lock()
	defer m.connectMu.Unlock()

	backupPath, err := m.store.BackupAndReset()
	if err != nil {
		return nil, err
	}

	var oldDB *sqlx.DB
	m.stateMu.Lock()
	if m.active != nil {
		oldDB = m.active.db
		m.active = nil
	}
	m.startupErr = nil
	m.stateMu.Unlock()

	if oldDB != nil {
		if closeErr := oldDB.Close(); closeErr != nil {
			logger.Errorln("Failed to close database connection during config reset:", closeErr)
		}
	}

	return &ResetConfigResult{
		ConfigPath: m.store.Path(),
		BackupPath: backupPath,
	}, nil
}

func (m *ConnectionManager) Close() error {
	return m.Disconnect()
}

func (m *ConnectionManager) activeService() (DBService, error) {
	m.stateMu.RLock()
	session := m.active
	m.stateMu.RUnlock()
	if session == nil {
		return nil, apperr.ErrorNoActiveConnection
	}
	return session.svc, nil
}

func (m *ConnectionManager) CheckTableExists(ctx context.Context, tableName string) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.CheckTableExists(ctx, tableName)
}

func (m *ConnectionManager) ListTables(ctx context.Context) ([]models.ListTablesRow, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.ListTables(ctx)
}

func (m *ConnectionManager) ListCols(ctx context.Context, tableName string) ([]models.ColValue, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.ListCols(ctx, tableName)
}

func (m *ConnectionManager) GetTableStructure(ctx context.Context, tableName string) (*models.TableStructure, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.GetTableStructure(ctx, tableName)
}

func (m *ConnectionManager) ListRows(
	ctx context.Context,
	tableName string,
	page int,
	column string,
	order string,
) ([]models.RowSet, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.ListRows(ctx, tableName, page, column, order)
}

func (m *ConnectionManager) InsertRow(ctx context.Context, tableName string, form []models.ColValue) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.InsertRow(ctx, tableName, form)
}

func (m *ConnectionManager) GetRow(ctx context.Context, tableName, key string) ([]models.ColValue, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.GetRow(ctx, tableName, key)
}

func (m *ConnectionManager) UpdateRow(ctx context.Context, tableName, key string, values []models.ColValue) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.UpdateRow(ctx, tableName, key, values)
}

func (m *ConnectionManager) PreviewCreateTable(tableName string, inputs []models.ColValue) (string, error) {
	svc, err := m.activeService()
	if err != nil {
		return "", err
	}
	return svc.PreviewCreateTable(tableName, inputs)
}

func (m *ConnectionManager) CreateTable(ctx context.Context, tableName string, inputs []models.ColValue) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.CreateTable(ctx, tableName, inputs)
}

func (m *ConnectionManager) GetRowCount(ctx context.Context, tableName string) (int, error) {
	svc, err := m.activeService()
	if err != nil {
		return 0, err
	}
	return svc.GetRowCount(ctx, tableName)
}

func (m *ConnectionManager) DeleteRow(ctx context.Context, tableName, key string) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.DeleteRow(ctx, tableName, key)
}

func (m *ConnectionManager) GetTableFormDataTypes() (*TableFormOptions, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.GetTableFormDataTypes()
}

func (m *ConnectionManager) DeleteTable(ctx context.Context, tableName, verificationQuery string) error {
	svc, err := m.activeService()
	if err != nil {
		return err
	}
	return svc.DeleteTable(ctx, tableName, verificationQuery)
}

func (m *ConnectionManager) ListHistory(ctx context.Context, page int) ([]models.History, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.ListHistory(ctx, page)
}

func (m *ConnectionManager) HasNextPage(_ context.Context, total, page int) bool {
	return total > page*m.maxItemsPerPage
}

func (m *ConnectionManager) TotalPages(totalRows int) int {
	return (totalRows + m.maxItemsPerPage - 1) / m.maxItemsPerPage
}

func (m *ConnectionManager) RunSQLQuery(ctx context.Context, query string) (*models.RunSQLQueryOutput, error) {
	svc, err := m.activeService()
	if err != nil {
		return nil, err
	}
	return svc.RunSQLQuery(ctx, query)
}
