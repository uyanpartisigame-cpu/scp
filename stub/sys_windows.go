package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

var (
	kernel32           = syscall.NewLazyDLL("kernel32.dll")
	setConsoleOutputCP = kernel32.NewProc("SetConsoleOutputCP")
	setConsoleCP       = kernel32.NewProc("SetConsoleCP")
	getConsoleProcList = kernel32.NewProc("GetConsoleProcessList")
	getConsoleMode     = kernel32.NewProc("GetConsoleMode")
)

func setupConsole() {
	setConsoleOutputCP.Call(65001)
	setConsoleCP.Call(65001)
}

func isTerminal(f *os.File) bool {
	var mode uint32
	r, _, _ := getConsoleMode.Call(f.Fd(), uintptr(unsafe.Pointer(&mode)))
	return r != 0
}

// Program çift tıklamayla açıldıysa (konsolda tek süreç bizsek) pencere hemen kapanmasın.
func pause() {
	var ids [4]uint32
	n, _, _ := getConsoleProcList.Call(uintptr(unsafe.Pointer(&ids[0])), 4)
	if n == 1 {
		fmt.Print("\nKapatmak için Enter'a basın…")
		fmt.Scanln()
	}
}

func openBrowser(u, dir string) error {
	pf, pf86, local := os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), os.Getenv("LocalAppData")
	cands := []string{
		filepath.Join(pf86, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(pf86, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(local, `Google\Chrome\Application\chrome.exe`),
	}
	for _, c := range cands {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			if exec.Command(c, "--app="+u).Start() == nil {
				return nil
			}
		}
	}
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start()
}
