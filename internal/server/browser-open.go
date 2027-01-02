package server

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"strings"
)

type browserCommand struct {
	name string
	args []string
}

func isWSL() bool {
	if os.Getenv("WSL_DISTRO_NAME") != "" || os.Getenv("WSL_INTEROP") != "" {
		return true
	}
	data, err := os.ReadFile("/proc/version")
	if err == nil &&
		(strings.Contains(strings.ToLower(string(data)), "microsoft") ||
			strings.Contains(strings.ToLower(string(data)), "wsl")) {
		return true
	}
	return false
}

func isAndroidEnvironment() bool {
	return os.Getenv("TERMUX_VERSION") != "" ||
		os.Getenv("ANDROID_ROOT") != "" ||
		os.Getenv("ANDROID_DATA") != ""
}

func browserCandidates(goos, url string, wsl bool) []browserCommand {
	switch goos {
	case "darwin":
		return []browserCommand{{name: "open", args: []string{url}}}
	case "windows":
		return []browserCommand{
			{name: "rundll32", args: []string{"url.dll,FileProtocolHandler", url}},
			{name: "cmd.exe", args: []string{"/c", "start", url}},
		}
	case "android":
		return []browserCommand{
			{name: "termux-open-url", args: []string{url}},
			{name: "xdg-open", args: []string{url}},
			{name: "am", args: []string{"start", "-a", "android.intent.action.VIEW", "-d", url}},
		}
	default:
		var cmds []browserCommand
		if wsl {
			cmds = append(
				cmds,
				browserCommand{name: "wslview", args: []string{url}},
				browserCommand{
					name: "powershell.exe",
					args: []string{
						"-NoProfile",
						"-NonInteractive",
						"-Command",
						"Start-Process",
						fmt.Sprintf(`"%s"`, url),
					},
				},
				browserCommand{name: "cmd.exe", args: []string{"/c", "start", "", url}},
			)
		}
		return append(
			cmds,
			browserCommand{name: "xdg-open", args: []string{url}},
			browserCommand{name: "sensible-browser", args: []string{url}},
			browserCommand{name: "gio", args: []string{"open", url}},
			browserCommand{name: "google-chrome", args: []string{url}},
			browserCommand{name: "firefox", args: []string{url}},
			browserCommand{name: "chromium", args: []string{url}},
		)
	}
}

//nolint:noctx // detached browser launch
func openBrowser(url string) {
	// Android's seccomp policy kills GOOS=linux binaries with SIGSYS on faccessat2 during exec.LookPath.
	if runtime.GOOS == "linux" && isAndroidEnvironment() {
		return
	}

	if b := os.Getenv("BROWSER"); b != "" {
		if cmd := exec.Command(b, url); cmd.Start() == nil {
			return
		}
	}

	for _, candidate := range browserCandidates(runtime.GOOS, url, isWSL()) {
		if cmd := exec.Command(candidate.name, candidate.args...); cmd.Start() == nil {
			return
		}
	}
}
