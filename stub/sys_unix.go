//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
)

func setupConsole() {}

func isTerminal(f *os.File) bool {
	st, err := f.Stat()
	return err == nil && st.Mode()&os.ModeCharDevice != 0
}

func pause() {}

func openBrowser(u, dir string) error {
	if runtime.GOOS == "darwin" {
		return exec.Command("open", u).Start()
	}
	for _, b := range []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"} {
		if p, err := exec.LookPath(b); err == nil {
			if exec.Command(p, "--app="+u).Start() == nil {
				return nil
			}
		}
	}
	if p, err := exec.LookPath("xdg-open"); err == nil {
		return exec.Command(p, u).Start()
	}
	fmt.Println("Tarayıcı bulunamadı. Bu dosyayı tarayıcıda açın:", u)
	return nil
}
