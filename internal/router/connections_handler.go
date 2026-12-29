package router

import (
	"context"
	"errors"

	"github.com/biisal/rowsql/internal/apperr"
	"github.com/biisal/rowsql/internal/service"
	"github.com/danielgtaylor/huma/v2"
)

type ConnectionHandler struct {
	service service.ConnectionService
}

func NewConnectionHandler(svc service.ConnectionService) ConnectionHandler {
	return ConnectionHandler{service: svc}
}

type ListConnectionsOutput struct {
	Body *service.ConnectionSnapshot
}

func (h ConnectionHandler) ListConnections(
	_ context.Context,
	_ *struct{},
) (*ListConnectionsOutput, error) {
	snapshot, err := h.service.Snapshot()
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &ListConnectionsOutput{Body: snapshot}, nil
}

type ConnectionRequest struct {
	Name     string `json:"name"`
	DBString string `json:"dbString"`
	Default  bool   `json:"default,omitempty"`
}

type CreateConnectionInput struct {
	Body ConnectionRequest
}

type UpdateConnectionInput struct {
	ID   string `path:"id"`
	Body ConnectionRequest
}

type ConnectionSummaryOutput struct {
	Body *service.ConnectionSummary
}

func (h ConnectionHandler) CreateConnection(
	_ context.Context,
	input *CreateConnectionInput,
) (*ConnectionSummaryOutput, error) {
	created, err := h.service.AddConnection(input.Body.Name, input.Body.DBString, input.Body.Default)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &ConnectionSummaryOutput{Body: created}, nil
}

func (h ConnectionHandler) UpdateConnection(
	_ context.Context,
	input *UpdateConnectionInput,
) (*ConnectionSummaryOutput, error) {
	updated, err := h.service.UpdateConnection(
		input.ID,
		input.Body.Name,
		input.Body.DBString,
		input.Body.Default,
	)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &ConnectionSummaryOutput{Body: updated}, nil
}

type DeleteConnectionInput struct {
	ID string `path:"id"`
}

func (h ConnectionHandler) DeleteConnection(
	_ context.Context,
	input *DeleteConnectionInput,
) (*struct{}, error) {
	if err := h.service.DeleteConnection(input.ID); err != nil {
		return nil, toHTTPError(err)
	}
	return nil, nil
}

type TestConnectionInput struct {
	Body struct {
		DBString string `json:"dbString"`
	}
}

type TestConnectionOutput struct {
	Body *service.TestConnectionResult
}

func (h ConnectionHandler) TestConnection(
	ctx context.Context,
	input *TestConnectionInput,
) (*TestConnectionOutput, error) {
	result, err := h.service.TestConnection(ctx, input.Body.DBString)
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &TestConnectionOutput{Body: result}, nil
}

type ConnectConnectionInput struct {
	ID string `path:"id"`
}

type ConnectConnectionOutput struct {
	Body *service.ActiveConnection
}

func (h ConnectionHandler) ConnectConnection(
	ctx context.Context,
	input *ConnectConnectionInput,
) (*ConnectConnectionOutput, error) {
	active, err := h.service.Connect(ctx, input.ID)
	if err != nil {
		if errors.Is(err, apperr.ErrorConnectionNotFound) {
			return nil, huma.Error404NotFound(err.Error())
		}
		if errors.Is(err, apperr.ErrorInvalidConnection) {
			return nil, huma.Error400BadRequest(err.Error())
		}
		return nil, huma.Error502BadGateway(err.Error())
	}
	return &ConnectConnectionOutput{Body: active}, nil
}

func (h ConnectionHandler) DisconnectConnection(
	_ context.Context,
	_ *struct{},
) (*struct{}, error) {
	if err := h.service.Disconnect(); err != nil {
		return nil, toHTTPError(err)
	}
	return nil, nil
}

type ResetConfigOutput struct {
	Body *service.ResetConfigResult
}

func (h ConnectionHandler) ResetConfig(
	_ context.Context,
	_ *struct{},
) (*ResetConfigOutput, error) {
	result, err := h.service.ResetConfig()
	if err != nil {
		return nil, toHTTPError(err)
	}
	return &ResetConfigOutput{Body: result}, nil
}
