// scp masaüstü çalıştırıcısı: kendi dosyasının sonuna eklenmiş kodu okur,
// HTML ise tarayıcıda uygulama penceresi olarak açar, değilse çevrimiçi derleyicide çalıştırır.
package main

import (
	"bufio"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const magic = "SCPPAYL1"

type Payload struct {
	Name     string `json:"name"`
	Lang     string `json:"lang"`
	LangName string `json:"langName"`
	Code     string `json:"code"`
	Stdin    string `json:"stdin"`
	HTML     string `json:"html"`
}

func readPayload() (*Payload, error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	f, err := os.Open(exe)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return nil, err
	}
	size := st.Size()
	tail := make([]byte, 16)
	if size < 16 {
		return nil, errors.New("dosya bozuk")
	}
	if _, err := f.ReadAt(tail, size-16); err != nil {
		return nil, err
	}
	if string(tail[8:]) != magic {
		return nil, errors.New("bu program scp ile paketlenmemiş")
	}
	n := int64(binary.LittleEndian.Uint64(tail[:8]))
	if n <= 0 || n > size-16 || n > 64<<20 {
		return nil, errors.New("dosya bozuk")
	}
	buf := make([]byte, n)
	if _, err := f.ReadAt(buf, size-16-n); err != nil {
		return nil, err
	}
	var p Payload
	if err := json.Unmarshal(buf, &p); err != nil {
		return nil, err
	}
	return &p, nil
}

func main() {
	setupConsole()
	p, err := readPayload()
	if err != nil {
		fmt.Fprintln(os.Stderr, "Hata:", err)
		pause()
		os.Exit(1)
	}
	if p.HTML != "" {
		if err := openHTML(p); err != nil {
			fmt.Fprintln(os.Stderr, "Açılamadı:", err)
			pause()
			os.Exit(1)
		}
		return
	}
	os.Exit(runConsole(p))
}

var unsafeChars = regexp.MustCompile(`[^\p{L}\p{N}_-]+`)

func openHTML(p *Payload) error {
	name := unsafeChars.ReplaceAllString(p.Name, "_")
	if name == "" {
		name = "app"
	}
	dir := filepath.Join(os.TempDir(), "scp-"+name)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	file := filepath.Join(dir, "index.html")
	if err := os.WriteFile(file, []byte(p.HTML), 0o600); err != nil {
		return err
	}
	path := filepath.ToSlash(file)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	u := (&url.URL{Scheme: "file", Path: path}).String()
	fmt.Println(p.Name, "açılıyor…")
	return openBrowser(u, dir)
}

var readsInput = regexp.MustCompile(`input\(|Scanner|cin\s*>>|scanf|readLine|readln|gets|bufio\.NewReader|read_line|ReadLine|fgets|getline|STDIN|stdin|io\.read|Console\.Read`)

func runConsole(p *Payload) int {
	fmt.Printf("── %s · %s ─────────────\n", p.Name, p.LangName)
	stdin := p.Stdin
	if !isTerminal(os.Stdin) {
		b, _ := io.ReadAll(os.Stdin)
		if len(b) > 0 {
			stdin = string(b)
		}
	} else if stdin == "" && readsInput.MatchString(p.Code) {
		fmt.Println("Program girdi bekliyor. Girdiyi yazın; bitirmek için boş satırda Enter'a basın:")
		sc := bufio.NewScanner(os.Stdin)
		var lines []string
		for sc.Scan() {
			if sc.Text() == "" {
				break
			}
			lines = append(lines, sc.Text())
		}
		if len(lines) > 0 {
			stdin = strings.Join(lines, "\n") + "\n"
		}
	}
	fmt.Println("Çalıştırılıyor (çevrimiçi derleyici)…")
	r := run(p.Lang, p.Code, stdin)
	if r.Fail != "" {
		fmt.Fprintln(os.Stderr, "\nÇalıştırılamadı:", r.Fail)
		fmt.Fprintln(os.Stderr, "İnternet bağlantınızı kontrol edin.")
		pause()
		return 1
	}
	if strings.TrimSpace(r.Compile) != "" && r.Status != "0" {
		fmt.Fprintln(os.Stderr, strings.TrimSpace(r.Compile))
	}
	fmt.Println()
	fmt.Print(r.Out)
	if r.Err != "" {
		fmt.Fprint(os.Stderr, r.Err)
	}
	code := 0
	if r.Status != "0" {
		fmt.Fprintf(os.Stderr, "\n(çıkış: %s)\n", r.Status)
		code = 1
	}
	pause()
	return code
}
