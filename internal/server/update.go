package server

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/biisal/rowsql/internal/logger"
	"github.com/creativeprojects/go-selfupdate"
	"github.com/fatih/color"
)

const (
	updateCheckTimeout = 2 * time.Minute
	releaseSlug        = "biisal/rowsql"
	checksumsFileName  = "checksums.txt"
)

type updateResult struct {
	version string
	updated bool
}

var selfUpdateFunc = performSelfUpdate

func shouldSkipAutoUpdate(currentVersion string) bool {
	return currentVersion == "" || currentVersion == "dev" || currentVersion == "latest"
}

func performSelfUpdate(ctx context.Context, currentVersion string) (updateResult, error) {
	updater, err := selfupdate.NewUpdater(selfupdate.Config{
		Validator: &selfupdate.ChecksumValidator{UniqueFilename: checksumsFileName},
	})
	if err != nil {
		return updateResult{}, fmt.Errorf("error occurred while preparing updater: %w", err)
	}

	latest, err := updater.UpdateSelf(ctx, currentVersion, selfupdate.ParseSlug(releaseSlug))
	if err != nil {
		return updateResult{}, fmt.Errorf("error occurred while updating binary: %w", err)
	}

	if latest == nil || latest.Equal(currentVersion) {
		return updateResult{version: currentVersion, updated: false}, nil
	}

	return updateResult{version: latest.Version(), updated: true}, nil
}

func runAutoUpdate(parentCtx context.Context, currentVersion string) {
	if shouldSkipAutoUpdate(currentVersion) {
		return
	}

	ctx, cancel := context.WithTimeout(parentCtx, updateCheckTimeout)
	defer cancel()

	res, err := selfUpdateFunc(ctx, currentVersion)
	if err != nil {
		if errors.Is(err, context.Canceled) && parentCtx.Err() != nil {
			return
		}
		logger.ErrorWriteOnlyFile("Error while updating: %s", err)
		return
	}

	if !res.updated {
		return
	}

	logger.Success(
		"Updated to version %s. Restart rowsql to use the new version",
		color.HiGreenString(res.version),
	)
}
