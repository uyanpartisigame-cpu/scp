/* Uygulama için sahte terminal (PTY): kabuğu başlatır, pencere boyutunu ayarlar, bitişini bekler. */
#define _GNU_SOURCE
#include <jni.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/wait.h>
#include <termios.h>
#include <unistd.h>

static char **strings(JNIEnv *e, jobjectArray a) {
    jsize n = (*e)->GetArrayLength(e, a);
    char **r = calloc((size_t) n + 1, sizeof *r);
    if (!r) return NULL;
    for (jsize i = 0; i < n; i++) {
        jstring s = (jstring) (*e)->GetObjectArrayElement(e, a, i);
        const char *c = (*e)->GetStringUTFChars(e, s, NULL);
        r[i] = strdup(c ? c : "");
        (*e)->ReleaseStringUTFChars(e, s, c);
        (*e)->DeleteLocalRef(e, s);
    }
    return r;
}

static void release(char **a) {
    if (!a) return;
    for (char **p = a; *p; p++) free(*p);
    free(a);
}

static jint fail(JNIEnv *e, const char *what) {
    char m[256];
    snprintf(m, sizeof m, "%s: %s", what, strerror(errno));
    (*e)->ThrowNew(e, (*e)->FindClass(e, "java/io/IOException"), m);
    return -1;
}

/* fd döndürür; süreç numarasını pidOut[0]'a yazar. */
JNIEXPORT jint JNICALL Java_com_scp_terminal_Pty_open(JNIEnv *e, jclass c, jobjectArray jargv, jobjectArray jenv,
                                                      jstring jcwd, jint rows, jint cols, jintArray pidOut) {
    int m = open("/dev/ptmx", O_RDWR | O_CLOEXEC);
    if (m < 0) return fail(e, "ptmx");
    char slave[64];
    if (grantpt(m) || unlockpt(m) || ptsname_r(m, slave, sizeof slave)) { close(m); return fail(e, "pty"); }
    struct termios t;
    tcgetattr(m, &t);
    t.c_iflag |= IUTF8;
    t.c_iflag &= ~(tcflag_t) (IXON | IXOFF);
    tcsetattr(m, TCSANOW, &t);
    struct winsize w = {.ws_row = (unsigned short) rows, .ws_col = (unsigned short) cols};
    ioctl(m, TIOCSWINSZ, &w);

    char **argv = strings(e, jargv), **envp = strings(e, jenv);
    const char *cwd = (*e)->GetStringUTFChars(e, jcwd, NULL);
    pid_t pid = argv && envp && cwd ? fork() : -1;
    if (pid == 0) {
        sigset_t all;
        sigfillset(&all);
        sigprocmask(SIG_UNBLOCK, &all, NULL);
        signal(SIGPIPE, SIG_DFL);
        setsid();
        int s = open(slave, O_RDWR);
        if (s < 0) _exit(126);
        ioctl(s, TIOCSCTTY, 0);
        dup2(s, 0); dup2(s, 1); dup2(s, 2);
        /* Uygulamanın açık dosyaları kabuğa geçmesin */
        DIR *d = opendir("/proc/self/fd");
        if (d) {
            struct dirent *x;
            while ((x = readdir(d))) {
                int f = atoi(x->d_name);
                if (f > 2 && f != dirfd(d)) close(f);
            }
            closedir(d);
        }
        if (chdir(cwd)) { if (chdir("/")) {} }
        execve(argv[0], argv, envp);
        dprintf(2, "%s: %s\r\n", argv[0], strerror(errno));
        _exit(127);
    }
    int err = errno;
    if (cwd) (*e)->ReleaseStringUTFChars(e, jcwd, cwd);
    release(argv);
    release(envp);
    if (pid < 0) { close(m); errno = err; return fail(e, "fork"); }
    jint p = pid;
    (*e)->SetIntArrayRegion(e, pidOut, 0, 1, &p);
    return m;
}

JNIEXPORT void JNICALL Java_com_scp_terminal_Pty_resize(JNIEnv *e, jclass c, jint fd, jint rows, jint cols) {
    struct winsize w = {.ws_row = (unsigned short) rows, .ws_col = (unsigned short) cols};
    ioctl(fd, TIOCSWINSZ, &w);
}

JNIEXPORT jint JNICALL Java_com_scp_terminal_Pty_waitFor(JNIEnv *e, jclass c, jint pid) {
    int st;
    while (waitpid(pid, &st, 0) < 0) if (errno != EINTR) return -1;
    return WIFEXITED(st) ? WEXITSTATUS(st) : 128 + WTERMSIG(st);
}

JNIEXPORT void JNICALL Java_com_scp_terminal_Pty_hangup(JNIEnv *e, jclass c, jint pid) {
    if (pid > 1) { kill(-pid, SIGHUP); kill(pid, SIGHUP); }
}
