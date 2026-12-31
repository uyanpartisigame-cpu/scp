package com.scp.terminal;

import android.os.ParcelFileDescriptor;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Bir terminal sekmesi: PTY'ye bağlı kabuk. Ekran kapansa/yenilense de çalışmayı sürdürür. */
final class Session {
    interface Listener {
        void output(Session s, byte[] data);
        void exited(Session s, int code);
    }

    private static final int KEEP = 256 << 10, MAX_UNACKED = 512 << 10;
    private static int nextId = 1;

    final int id = nextId++;
    private final int pid;
    private final ParcelFileDescriptor pfd;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private ByteArrayOutputStream recent = new ByteArrayOutputStream();
    private Listener listener;
    private int unacked;
    private boolean closed;
    private Integer exit;

    Session(String[] argv, String[] env, String cwd) throws IOException {
        int[] p = new int[1];
        pfd = ParcelFileDescriptor.adoptFd(Pty.open(argv, env, cwd, 24, 80, p));
        pid = p[0];
        new Thread(this::readLoop, "term-" + id).start();
    }

    private void readLoop() {
        byte[] b = new byte[16384];
        try (FileInputStream in = new FileInputStream(pfd.getFileDescriptor())) {
            int n;
            while ((n = in.read(b)) > 0) {
                byte[] d = java.util.Arrays.copyOf(b, n);
                synchronized (this) {
                    keep(d);
                    if (listener != null) {
                        unacked += n;
                        listener.output(this, d);
                        // Ekran yetişemiyorsa programı beklet (cat büyük-dosya gibi durumlarda bellek şişmesin)
                        while (listener != null && unacked > MAX_UNACKED) wait();
                    }
                }
            }
        } catch (IOException | InterruptedException ignored) {
            // Kabuk kapanınca PTY okuması EIO verir; normal bitiş.
        }
        int code = Pty.waitFor(pid);
        synchronized (this) {
            closed = true;
            exit = code;
            try { pfd.close(); } catch (IOException ignored) {}
            if (listener != null) listener.exited(this, code);
        }
        writer.shutdown();
    }

    private void keep(byte[] d) {
        recent.write(d, 0, d.length);
        if (recent.size() > KEEP * 2) {
            byte[] all = recent.toByteArray();
            recent = new ByteArrayOutputStream();
            recent.write(all, all.length - KEEP, KEEP);
        }
    }

    /** Ekranı bağlar; o ana kadarki çıktıyı döndürür. */
    synchronized byte[] attach(Listener l) {
        listener = l;
        unacked = 0;
        notifyAll();
        return recent.toByteArray();
    }

    synchronized void detach(Listener l) {
        if (listener != l) return;
        listener = null;
        notifyAll();
    }

    synchronized void ack(int n) {
        unacked = Math.max(0, unacked - n);
        notifyAll();
    }

    synchronized Integer exitCode() { return exit; }

    synchronized void write(byte[] d) {
        if (closed) return;
        writer.execute(() -> {
            try {
                new FileOutputStream(pfd.getFileDescriptor()).write(d);
            } catch (IOException ignored) {}
        });
    }

    synchronized void resize(int rows, int cols) {
        if (!closed && rows > 0 && cols > 0) Pty.resize(pfd.getFd(), rows, cols);
    }

    synchronized void hangup() {
        if (!closed) Pty.hangup(pid);
    }
}
