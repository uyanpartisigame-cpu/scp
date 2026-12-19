package main

import (
	"errors"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// Compiler Explorer (godbolt.org) ile çalıştırma: Ada, COBOL, Fortran, F#, Dart ...

const gbAPI = "https://godbolt.org/api/"

var (
	gbBad = regexp.MustCompile(`assert|trunk|snapshot|nightly|dev$|ildasm|ilspy|crossgen2|arm|rc\d|b\d$|mono|static-analysis`)
	gbNum = regexp.MustCompile(`\d+`)
)

func gbVer(s string) []int {
	var v []int
	for _, m := range gbNum.FindAllString(s, -1) {
		n, err := strconv.Atoi(m)
		if err != nil {
			n = int(^uint(0) >> 1)
		}
		v = append(v, n)
	}
	return v
}

func gbLess(a, b []int) bool {
	for i := 0; i < len(a) && i < len(b); i++ {
		if a[i] != b[i] {
			return a[i] < b[i]
		}
	}
	return len(a) < len(b)
}

func gbCompilers(lang string) ([]string, error) {
	var list []struct {
		ID              string `json:"id"`
		Lang            string `json:"lang"`
		Semver          string `json:"semver"`
		SupportsExecute bool   `json:"supportsExecute"`
	}
	if err := httpJSON("GET", gbAPI+"compilers?fields=id,lang,supportsExecute,semver", nil, &list); err != nil {
		return nil, err
	}
	type c struct {
		id  string
		ver []int
	}
	var good, rest []c
	for _, x := range list {
		if x.Lang != lang || !x.SupportsExecute {
			continue
		}
		v := x.Semver
		if v == "" {
			v = x.ID
		}
		if gbBad.MatchString(x.ID) {
			rest = append(rest, c{x.ID, gbVer(v)})
		} else {
			good = append(good, c{x.ID, gbVer(v)})
		}
	}
	var ids []string
	for _, g := range [][]c{good, rest} {
		sort.SliceStable(g, func(i, j int) bool { return gbLess(g[j].ver, g[i].ver) })
		for _, x := range g {
			ids = append(ids, x.id)
		}
	}
	return ids, nil
}

type gbLines []struct {
	Text string `json:"text"`
}

func (l gbLines) String() string {
	var b strings.Builder
	for _, x := range l {
		b.WriteString(x.Text)
		b.WriteByte('\n')
	}
	return b.String()
}

func runGodbolt(lang, code, stdin string, r *Result) error {
	ids, err := gbCompilers(lang)
	if err != nil {
		return err
	}
	if len(ids) == 0 {
		return errors.New(lang + " için derleyici bulunamadı")
	}
	var last error
	for i := 0; i < len(ids) && i < 2; i++ {
		var j struct {
			Code        int     `json:"code"`
			DidExecute  bool    `json:"didExecute"`
			Stdout      gbLines `json:"stdout"`
			Stderr      gbLines `json:"stderr"`
			BuildResult struct {
				Stdout gbLines `json:"stdout"`
				Stderr gbLines `json:"stderr"`
			} `json:"buildResult"`
		}
		err := httpJSON("POST", gbAPI+"compiler/"+ids[i]+"/compile", map[string]any{
			"source": code, "lang": lang, "allowStoreCodeDebug": false,
			"options": map[string]any{
				"userArguments":     "",
				"executeParameters": map[string]any{"args": []string{}, "stdin": stdin},
				"compilerOptions":   map[string]any{"executorRequest": true, "skipAsm": true},
				"filters":           map[string]any{"execute": true},
				"tools":             []any{}, "libraries": []any{},
			},
		}, &j)
		if err != nil {
			last = err
			if strings.HasPrefix(err.Error(), "HTTP 5") {
				continue
			}
			return err
		}
		build := strings.TrimSpace(j.BuildResult.Stdout.String() + j.BuildResult.Stderr.String())
		r.Out, r.Err = j.Stdout.String(), j.Stderr.String()
		if !j.DidExecute {
			r.Status = "derleme hatası"
			r.Compile = ids[i] + "\n" + build
			if strings.TrimSpace(r.Err) == build {
				r.Err = ""
			}
		} else {
			r.Status = strconv.Itoa(j.Code)
			r.Compile = ids[i]
			if r.Status != "0" && build != "" {
				r.Compile += "\n" + build
			}
		}
		return nil
	}
	return last
}
