package server

import "testing"

func TestShouldSkipAutoUpdate(t *testing.T) {
	t.Parallel()

	tests := []struct {
		version string
		want    bool
	}{
		{version: "", want: true},
		{version: "dev", want: true},
		{version: "latest", want: true},
		{version: "0.1.12", want: false},
		{version: "v1.2.3", want: false},
	}

	for _, tc := range tests {
		if got := shouldSkipAutoUpdate(tc.version); got != tc.want {
			t.Errorf("shouldSkipAutoUpdate(%q) = %v, want %v", tc.version, got, tc.want)
		}
	}
}
