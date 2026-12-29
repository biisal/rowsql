package configs

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/biisal/rowsql/internal/apperr"
)

const (
	defaultConfigDirName  = ".rowsql"
	defaultConfigFileName = "config.json"
	configDirPerm         = 0o750
	configFilePerm        = 0o600
	connectionIDBytes     = 8
)

type Store struct {
	path string
	mu   sync.Mutex
}

func OpenStore(path string) (*Store, error) {
	fullPath, err := resolveConfigPath(path)
	if err != nil {
		return nil, err
	}

	if err := os.MkdirAll(filepath.Dir(fullPath), configDirPerm); err != nil {
		return nil, fmt.Errorf("creating config directory: %w", err)
	}

	if _, err := os.Stat(fullPath); errors.Is(err, os.ErrNotExist) {
		if err := writeConfigFile(fullPath, DefaultAppConfig()); err != nil {
			return nil, fmt.Errorf("creating default config: %w", err)
		}
	} else if err != nil {
		return nil, fmt.Errorf("checking config file: %w", err)
	}

	return &Store{path: fullPath}, nil
}

func (s *Store) Path() string {
	return s.path
}

func (s *Store) BackupAndReset() (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var backupPath string
	raw, err := os.ReadFile(s.path)
	if err == nil {
		backupPath, err = nextBackupPath(s.path, time.Now())
		if err != nil {
			return "", err
		}
		if err := atomicWriteFile(backupPath, raw); err != nil {
			return "", fmt.Errorf("backing up config file: %w", err)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return "", fmt.Errorf("reading existing config for backup: %w", err)
	}

	if err := writeConfigFile(s.path, DefaultAppConfig()); err != nil {
		return "", fmt.Errorf("resetting config file: %w", err)
	}
	return backupPath, nil
}

func nextBackupPath(path string, now time.Time) (string, error) {
	dir := filepath.Dir(path)
	base := filepath.Base(path)
	ext := filepath.Ext(base)
	stem := strings.TrimSuffix(base, ext)
	timestamp := now.Format("20060102-150405")

	for attempt := 0; ; attempt++ {
		suffix := ""
		if attempt > 0 {
			suffix = fmt.Sprintf("-%d", attempt)
		}
		candidate := filepath.Join(dir, fmt.Sprintf("%s.backup-%s%s%s", stem, timestamp, suffix, ext))
		_, err := os.Stat(candidate)
		if errors.Is(err, os.ErrNotExist) {
			return candidate, nil
		}
		if err != nil {
			return "", fmt.Errorf("checking backup path: %w", err)
		}
	}
}

func (s *Store) Load() (AppConfig, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	cfg, err := s.loadLocked()
	if err != nil {
		return AppConfig{}, err
	}
	cfg.Connections = slices.Clone(cfg.Connections)
	return cfg, nil
}

func (s *Store) Save(cfg AppConfig) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	normalized, err := normalizeConfig(cfg)
	if err != nil {
		return err
	}
	return s.saveLocked(normalized)
}

func (s *Store) AddConnection(name, dbString string, isDefault bool) (SavedConnection, error) {
	trimmedName := strings.TrimSpace(name)
	trimmedDBString := strings.TrimSpace(dbString)
	if trimmedName == "" || trimmedDBString == "" {
		return SavedConnection{}, fmt.Errorf("%w: name and db_string are required", apperr.ErrorInvalidConnection)
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	cfg, err := s.loadLocked()
	if err != nil {
		return SavedConnection{}, err
	}

	id, err := generateUniqueConnectionID(cfg.Connections)
	if err != nil {
		return SavedConnection{}, err
	}

	if isDefault {
		clearDefaultFlags(cfg.Connections)
	}

	created := SavedConnection{
		ID:       id,
		Name:     trimmedName,
		DBString: trimmedDBString,
		Default:  isDefault,
	}
	cfg.Connections = append(cfg.Connections, created)
	if err := s.saveLocked(cfg); err != nil {
		return SavedConnection{}, err
	}
	return created, nil
}

func (s *Store) UpdateConnection(id, name, dbString string, isDefault bool) (SavedConnection, error) {
	trimmedID := strings.TrimSpace(id)
	trimmedName := strings.TrimSpace(name)
	trimmedDBString := strings.TrimSpace(dbString)
	if trimmedID == "" || trimmedName == "" || trimmedDBString == "" {
		return SavedConnection{}, fmt.Errorf("%w: id, name, and db_string are required", apperr.ErrorInvalidConnection)
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	cfg, err := s.loadLocked()
	if err != nil {
		return SavedConnection{}, err
	}

	idx := slices.IndexFunc(cfg.Connections, func(c SavedConnection) bool {
		return c.ID == trimmedID
	})
	if idx == -1 {
		return SavedConnection{}, apperr.ErrorConnectionNotFound
	}

	if isDefault {
		clearDefaultFlags(cfg.Connections)
	}

	updated := SavedConnection{
		ID:       trimmedID,
		Name:     trimmedName,
		DBString: trimmedDBString,
		Default:  isDefault,
	}
	cfg.Connections[idx] = updated
	if err := s.saveLocked(cfg); err != nil {
		return SavedConnection{}, err
	}
	return updated, nil
}

func (s *Store) DeleteConnection(id string) error {
	trimmedID := strings.TrimSpace(id)
	if trimmedID == "" {
		return apperr.ErrorConnectionNotFound
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	cfg, err := s.loadLocked()
	if err != nil {
		return err
	}

	idx := slices.IndexFunc(cfg.Connections, func(c SavedConnection) bool {
		return c.ID == trimmedID
	})
	if idx == -1 {
		return apperr.ErrorConnectionNotFound
	}

	cfg.Connections = slices.Delete(cfg.Connections, idx, idx+1)
	return s.saveLocked(cfg)
}

func (s *Store) loadLocked() (AppConfig, error) {
	data, err := os.ReadFile(s.path)
	if err != nil {
		return AppConfig{}, fmt.Errorf("reading config file: %w", err)
	}

	var cfg AppConfig
	if err := json.Unmarshal(data, &cfg); err != nil {
		return AppConfig{}, fmt.Errorf("%w: %w", apperr.ErrorInvalidJSONFile, err)
	}

	return normalizeConfig(cfg)
}

func (s *Store) saveLocked(cfg AppConfig) error {
	return writeConfigFile(s.path, cfg)
}

func normalizeConfig(cfg AppConfig) (AppConfig, error) {
	ApplyDefaults(&cfg)
	conns := slices.Clone(cfg.Connections)
	seenIDs := make(map[string]struct{}, len(conns))
	defaultSeen := false

	for i := range conns {
		dbString := strings.TrimSpace(conns[i].DBString)
		if dbString == "" {
			return AppConfig{}, fmt.Errorf(
				"%w: connection db_string cannot be empty",
				apperr.ErrorInvalidConnection,
			)
		}
		conns[i].DBString = dbString

		id := strings.TrimSpace(conns[i].ID)
		if id == "" {
			id = fmt.Sprintf("conn-%d", i+1)
		}
		if _, exists := seenIDs[id]; exists {
			return AppConfig{}, fmt.Errorf(
				"%w: duplicate connection id %q",
				apperr.ErrorInvalidConnection,
				id,
			)
		}
		seenIDs[id] = struct{}{}
		conns[i].ID = id

		name := strings.TrimSpace(conns[i].Name)
		if name == "" {
			name = fmt.Sprintf("Connection %d", i+1)
		}
		conns[i].Name = name

		if conns[i].Default {
			if defaultSeen {
				conns[i].Default = false
			} else {
				defaultSeen = true
			}
		}
	}

	cfg.Connections = conns
	return cfg, nil
}

func clearDefaultFlags(conns []SavedConnection) {
	for i := range conns {
		conns[i].Default = false
	}
}

func generateUniqueConnectionID(conns []SavedConnection) (string, error) {
	buf := make([]byte, connectionIDBytes)
	for {
		if _, err := rand.Read(buf); err != nil {
			return "", fmt.Errorf("generating connection id: %w", err)
		}
		id := "conn_" + hex.EncodeToString(buf)
		exists := slices.ContainsFunc(conns, func(c SavedConnection) bool {
			return c.ID == id
		})
		if !exists {
			return id, nil
		}
	}
}

func resolveConfigPath(path string) (string, error) {
	trimmed := strings.TrimSpace(path)
	if trimmed == "" {
		userHome, err := os.UserHomeDir()
		if err != nil {
			return "", fmt.Errorf("getting home dir: %w", err)
		}
		return filepath.Join(userHome, defaultConfigDirName, defaultConfigFileName), nil
	}

	if trimmed == "~" || strings.HasPrefix(trimmed, "~/") {
		userHome, err := os.UserHomeDir()
		if err != nil {
			return "", fmt.Errorf("getting home dir: %w", err)
		}
		if trimmed == "~" {
			return userHome, nil
		}
		return filepath.Join(userHome, trimmed[2:]), nil
	}

	return trimmed, nil
}

func writeConfigFile(path string, cfg AppConfig) error {
	if err := os.MkdirAll(filepath.Dir(path), configDirPerm); err != nil {
		return fmt.Errorf("creating config directory: %w", err)
	}
	ApplyDefaults(&cfg)
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return fmt.Errorf("marshaling config: %w", err)
	}
	data = append(data, '\n')
	return atomicWriteFile(path, data)
}

func atomicWriteFile(path string, data []byte) error {
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, ".config-*.tmp")
	if err != nil {
		return fmt.Errorf("creating temp config file: %w", err)
	}
	tmpPath := tmp.Name()
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(tmpPath)
		}
	}()

	if err := tmp.Chmod(configFilePerm); err != nil {
		_ = tmp.Close()
		return fmt.Errorf("setting temp config permissions: %w", err)
	}
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return fmt.Errorf("writing temp config file: %w", err)
	}
	if err := tmp.Sync(); err != nil {
		_ = tmp.Close()
		return fmt.Errorf("syncing temp config file: %w", err)
	}
	if err := tmp.Close(); err != nil {
		return fmt.Errorf("closing temp config file: %w", err)
	}
	if err := os.Rename(tmpPath, path); err != nil {
		return fmt.Errorf("replacing config file: %w", err)
	}
	cleanup = false
	return nil
}
