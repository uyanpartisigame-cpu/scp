package com.scp.terminal;

import java.io.IOException;

/** Yerel (C) sahte terminal işlevleri: native/pty.c */
final class Pty {
    private Pty() {}
    static { System.loadLibrary("scpterm"); }

    static native int open(String[] argv, String[] env, String cwd, int rows, int cols, int[] pid) throws IOException;
    static native void resize(int fd, int rows, int cols);
    static native int waitFor(int pid);
    static native void hangup(int pid);
}
