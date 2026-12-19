package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"time"
)

type Result struct {
	Compile, Out, Err, Status, Fail string
}

var client = &http.Client{Timeout: 150 * time.Second}

func httpJSON(method, u string, body any, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, u, rd)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "scp-desktop")
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json; charset=utf-8")
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 32<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode >= 400 {
		return fmt.Errorf("HTTP %d %s", resp.StatusCode, strings.TrimSpace(string(data)))
	}
	return json.Unmarshal(data, out)
}

func run(lang, code, stdin string) (r Result) {
	defer func() {
		if e := recover(); e != nil {
			r.Fail = fmt.Sprint(e)
		}
	}()
	var err error
	switch {
	case lang == "kotlin":
		err = runKotlin(code, &r)
	case strings.HasPrefix(lang, "gb:"):
		err = runGodbolt(strings.TrimPrefix(lang, "gb:"), code, stdin, &r)
	default:
		err = runWandbox(lang, code, stdin, &r)
	}
	if err != nil {
		r.Fail = err.Error()
	}
	return
}

// ---------------- Wandbox

type wbCompiler struct {
	Name     string `json:"name"`
	Language string `json:"language"`
}

var javaPublic = regexp.MustCompile(`(?m)^(\s*)public\s+((?:final\s+|abstract\s+|sealed\s+)?(?:class|interface|enum|record)\b)`)

var gbFallback = map[string]string{"Swift": "swift", "Crystal": "crystal", "D": "d", "Pascal": "pascal", "OCaml": "ocaml",
	"Zig": "zig", "Haskell": "haskell", "Nim": "nim", "Julia": "julia", "Scala": "scala", "Python": "python", "Ruby": "ruby",
	"Rust": "rust", "Go": "go", "C": "c", "C++": "c++", "Java": "java", "C#": "csharp", "TypeScript": "typescript",
	"Lua": "lua", "Perl": "perl"}

// Sunucunun kendi arızası mı (kodun hatası değil)?
func infraFailure(r *Result, err error) bool {
	if err != nil {
		m := err.Error()
		return strings.Contains(m, "HTTP 5") || strings.Contains(m, "HTTP 429") || strings.Contains(m, "Timeout") || strings.Contains(m, "timeout")
	}
	if r.Status == "127" && r.Out == "" {
		return true
	}
	all := r.Err + r.Compile
	for _, s := range []string{"OCI runtime error", "catatonit", "Resource temporarily unavailable", "error while loading shared libraries", "File size limit"} {
		if strings.Contains(all, s) {
			return true
		}
	}
	return false
}

func runWandbox(lang, code, stdin string, r *Result) error {
	err := runWandbox0(lang, code, stdin, r)
	if gb, ok := gbFallback[lang]; ok && infraFailure(r, err) {
		var g Result
		if runGodbolt(gb, code, stdin, &g) == nil {
			*r = g
			r.Compile = "(wandbox.org yanıt vermedi, godbolt.org kullanıldı)\n" + g.Compile
			return nil
		}
	}
	return err
}

func runWandbox0(lang, code, stdin string, r *Result) error {
	var list []wbCompiler
	if err := httpJSON("GET", "https://wandbox.org/api/list.json", nil, &list); err != nil {
		return err
	}
	var stable, head []string
	for _, c := range list {
		if c.Language != lang {
			continue
		}
		if strings.Contains(c.Name, "head") {
			head = append(head, c.Name)
		} else {
			stable = append(stable, c.Name)
		}
	}
	cands := append(stable, head...)
	if len(cands) == 0 {
		return errors.New(lang + " için derleyici bulunamadı")
	}
	if lang == "Java" {
		code = javaPublic.ReplaceAllString(code, "$1$2")
	}
	var last error
	for i := 0; i < len(cands) && i < 3; i++ {
		var j struct {
			Status, Signal, CompilerMessage, ProgramOutput, ProgramError string
		}
		var raw map[string]any
		err := httpJSON("POST", "https://wandbox.org/api/compile.json", map[string]any{
			"compiler": cands[i], "code": code, "stdin": stdin, "save": false,
		}, &raw)
		if err != nil {
			last = err
			if strings.HasPrefix(err.Error(), "HTTP 5") {
				continue
			}
			return err
		}
		get := func(k string) string { s, _ := raw[k].(string); return s }
		j.Status, j.Signal = get("status"), get("signal")
		j.CompilerMessage, j.ProgramOutput, j.ProgramError = get("compiler_message"), get("program_output"), get("program_error")
		r.Compile = cands[i] + "\n" + j.CompilerMessage
		r.Out, r.Err = j.ProgramOutput, j.ProgramError
		r.Status = j.Status
		if j.Signal != "" {
			r.Status += " (" + j.Signal + ")"
		}
		if strings.Contains(r.Err+r.Compile, "failed to exec pid1") || strings.Contains(r.Err+r.Compile, "OCI runtime error") ||
			(j.Status == "126" && r.Out == "") {
			continue
		}
		return nil
	}
	return last
}

// ---------------- Kotlin

var streamRe = regexp.MustCompile(`(?s)<(outStream|errStream)>(.*?)</(?:outStream|errStream)>`)

func runKotlin(code string, r *Result) error {
	ver := "2.1.21"
	var vers []struct {
		Version      string `json:"version"`
		LatestStable bool   `json:"latestStable"`
	}
	if httpJSON("GET", "https://api.kotlinlang.org/versions", nil, &vers) == nil {
		for _, v := range vers {
			if v.LatestStable {
				ver = v.Version
			}
		}
	}
	var j struct {
		Errors map[string][]struct {
			Message  string `json:"message"`
			Severity string `json:"severity"`
			Interval struct {
				Start struct{ Line, Ch int } `json:"start"`
			} `json:"interval"`
		} `json:"errors"`
		Exception *struct {
			FullName   string `json:"fullName"`
			Message    string `json:"message"`
			StackTrace []struct {
				ClassName, MethodName, FileName string
				LineNumber                      int
			} `json:"stackTrace"`
		} `json:"exception"`
		Text string `json:"text"`
	}
	err := httpJSON("POST", "https://api.kotlinlang.org/api/"+ver+"/compiler/run", map[string]any{
		"args": "", "confType": "java",
		"files": []map[string]string{{"name": "File.kt", "text": code, "publicId": ""}},
	}, &j)
	if err != nil {
		return err
	}
	var comp strings.Builder
	hasErr := false
	files := make([]string, 0, len(j.Errors))
	for f := range j.Errors {
		files = append(files, f)
	}
	sort.Strings(files)
	for _, f := range files {
		for _, e := range j.Errors[f] {
			if e.Severity == "ERROR" {
				hasErr = true
			}
			fmt.Fprintf(&comp, "%s:%d:%d: %s: %s\n", f, e.Interval.Start.Line+1, e.Interval.Start.Ch+1, e.Severity, e.Message)
		}
	}
	r.Compile = "Kotlin " + ver + "\n" + comp.String()
	var out, errb strings.Builder
	for _, m := range streamRe.FindAllStringSubmatch(j.Text, -1) {
		if m[1] == "outStream" {
			out.WriteString(html.UnescapeString(m[2]))
		} else {
			errb.WriteString(html.UnescapeString(m[2]))
		}
	}
	if ex := j.Exception; ex != nil {
		fmt.Fprintf(&errb, "Exception: %s: %s\n", ex.FullName, ex.Message)
		for _, s := range ex.StackTrace {
			if strings.HasPrefix(s.ClassName, "jdk.") || strings.HasPrefix(s.ClassName, "java.lang.reflect") || strings.HasPrefix(s.ClassName, "sun.") {
				continue
			}
			fmt.Fprintf(&errb, "    at %s.%s(%s:%d)\n", s.ClassName, s.MethodName, s.FileName, s.LineNumber)
		}
	}
	r.Out, r.Err = out.String(), errb.String()
	switch {
	case hasErr:
		r.Status = "derleme hatası"
	case j.Exception != nil:
		r.Status = "1"
	default:
		r.Status = "0"
	}
	return nil
}
