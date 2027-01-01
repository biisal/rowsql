package server

import (
	"context"
	"errors"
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

func shouldSkipAutoUpdate(version string) bool {
	return version == "" || version == "dev" || version == "latest"
}

func runAutoUpdate(parentCtx context.Context, currentVersion string) {
	if shouldSkipAutoUpdate(currentVersion) {
		return
	}

	updater, err := selfupdate.NewUpdater(selfupdate.Config{
		Validator: &selfupdate.ChecksumValidator{UniqueFilename: checksumsFileName},
	})
	if err != nil {
		logger.ErrorWriteOnlyFile("Error while preparing updater: %s", err)
		return
	}

	ctx, cancel := context.WithTimeout(parentCtx, updateCheckTimeout)
	defer cancel()

	latest, err := updater.UpdateSelf(ctx, currentVersion, selfupdate.ParseSlug(releaseSlug))
	if err != nil {
		if errors.Is(err, context.Canceled) && parentCtx.Err() != nil {
			return
		}
		logger.ErrorWriteOnlyFile("Error while updating: %s", err)
		return
	}

	if latest == nil || latest.Equal(currentVersion) {
		return
	}

	logger.Success(
		"Updated to version %s. Restart rowsql to use the new version",
		color.HiGreenString(latest.Version()),
	)
}
