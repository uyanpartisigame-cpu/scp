package com.scp.terminal;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/** Açık sekmeleri tutar; bildirim sayesinde uygulama arka plandayken uzun işler (apt install) yarıda kesilmez. */
public class TermService extends Service {
    static final List<Session> SESSIONS = new CopyOnWriteArrayList<>();
    private static final String CHANNEL = "term", ACTION_EXIT = "exit";

    static Session open(Context c, String[] argv) throws IOException {
        Env.prepare(c);
        Session s = new Session(argv, Env.vars(c), Env.home(c).getPath());
        SESSIONS.add(s);
        update(c);
        return s;
    }

    static Session find(int id) {
        for (Session s : SESSIONS) if (s.id == id) return s;
        return null;
    }

    static void close(Context c, Session s) {
        s.hangup();
        SESSIONS.remove(s);
        update(c);
    }

    private static void update(Context c) {
        Intent i = new Intent(c, TermService.class);
        if (SESSIONS.isEmpty()) c.stopService(i);
        else try { c.startForegroundService(i); } catch (RuntimeException ignored) {} // arka plandayken izin verilmeyebilir
    }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Çalışan terminal", NotificationManager.IMPORTANCE_LOW));
        int imm = PendingIntent.FLAG_IMMUTABLE;
        Notification n = new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_note)
                .setContentTitle("Terminal scp").setContentText(SESSIONS.size() + " sekme açık").setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), imm))
                .addAction(new Notification.Action.Builder(null, "Hepsini kapat",
                        PendingIntent.getService(this, 1, new Intent(this, TermService.class).setAction(ACTION_EXIT), imm)).build())
                .build();
        startForeground(1, n);
        if (i != null && ACTION_EXIT.equals(i.getAction())) for (Session s : SESSIONS) s.hangup();
        if (SESSIONS.isEmpty()) stopSelf();
        return START_NOT_STICKY;
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
