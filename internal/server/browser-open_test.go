package server

import (
	"slices"
	"testing"
)

func TestIsAndroidEnvironment(t *testing.T) {
	tests := []struct {
		name string
		env  map[string]string
		want bool
	}{
		{
			name: "unset",
			env:  map[string]string{},
			want: false,
		},
		{
			name: "termux version set",
			env:  map[string]string{"TERMUX_VERSION": "0.118.1"},
			want: true,
		},
		{
			name: "android root set",
			env:  map[string]string{"ANDROID_ROOT": "/system"},
			want: true,
		},
		{
			name: "android data set",
			env:  map[string]string{"ANDROID_DATA": "/data"},
			want: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("TERMUX_VERSION", "")
			t.Setenv("ANDROID_ROOT", "")
			t.Setenv("ANDROID_DATA", "")
			for k, v := range tt.env {
				t.Setenv(k, v)
			}

			if got := isAndroidEnvironment(); got != tt.want {
				t.Fatalf("isAndroidEnvironment() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestBrowserCandidates(t *testing.T) {
	const testURL = "http://127.0.0.1:8080/?token=abc"

	tests := []struct {
		name string
		goos string
		wsl  bool
		want []browserCommand
	}{
		{
			name: "darwin",
			goos: "darwin",
			want: []browserCommand{
				{name: "open", args: []string{testURL}},
			},
		},
		{
			name: "windows",
			goos: "windows",
			want: []browserCommand{
				{name: "rundll32", args: []string{"url.dll,FileProtocolHandler", testURL}},
				{name: "cmd.exe", args: []string{"/c", "start", testURL}},
			},
		},
		{
			name: "android",
			goos: "android",
			want: []browserCommand{
				{name: "termux-open-url", args: []string{testURL}},
				{name: "xdg-open", args: []string{testURL}},
				{name: "am", args: []string{"start", "-a", "android.intent.action.VIEW", "-d", testURL}},
			},
		},
		{
			name: "linux non-wsl",
			goos: "linux",
			wsl:  false,
			want: []browserCommand{
				{name: "xdg-open", args: []string{testURL}},
				{name: "sensible-browser", args: []string{testURL}},
				{name: "gio", args: []string{"open", testURL}},
				{name: "google-chrome", args: []string{testURL}},
				{name: "firefox", args: []string{testURL}},
				{name: "chromium", args: []string{testURL}},
			},
		},
		{
			name: "linux wsl",
			goos: "linux",
			wsl:  true,
			want: []browserCommand{
				{name: "wslview", args: []string{testURL}},
				{
					name: "powershell.exe",
					args: []string{
						"-NoProfile",
						"-NonInteractive",
						"-Command",
						"Start-Process",
						`"` + testURL + `"`,
					},
				},
				{name: "cmd.exe", args: []string{"/c", "start", "", testURL}},
				{name: "xdg-open", args: []string{testURL}},
				{name: "sensible-browser", args: []string{testURL}},
				{name: "gio", args: []string{"open", testURL}},
				{name: "google-chrome", args: []string{testURL}},
				{name: "firefox", args: []string{testURL}},
				{name: "chromium", args: []string{testURL}},
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := browserCandidates(tt.goos, testURL, tt.wsl)
			if len(got) != len(tt.want) {
				t.Fatalf("len(browserCandidates(%q, wsl=%v)) = %d, want %d: got %+v",
					tt.goos, tt.wsl, len(got), len(tt.want), got)
			}
			for i := range tt.want {
				if got[i].name != tt.want[i].name || !slices.Equal(got[i].args, tt.want[i].args) {
					t.Fatalf("candidate[%d] = %+v, want %+v", i, got[i], tt.want[i])
				}
			}
		})
	}
}
