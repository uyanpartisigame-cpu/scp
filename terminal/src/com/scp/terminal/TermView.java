package com.scp.terminal;

import android.content.Context;
import android.text.Editable;
import android.text.InputType;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.inputmethod.BaseInputConnection;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.webkit.WebView;

/**
 * Terminal ekranı. Klavye girdisi WebView'ın metin kutusundan değil doğrudan buradan alınır:
 * otomatik düzeltme/öneri terminale karışmaz, silme tuşu ve Türkçe harfler her klavyede doğru çalışır.
 */
final class TermView extends WebView {
    interface Keys {
        void text(String s);
        void key(String name, boolean ctrl, boolean alt, boolean shift);
    }

    Keys keys;

    TermView(Context c) {
        super(c);
        setFocusable(true);
        setFocusableInTouchMode(true);
    }

    @Override public boolean onCheckIsTextEditor() { return true; }

    @Override public InputConnection onCreateInputConnection(EditorInfo e) {
        e.inputType = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS;
        e.imeOptions = EditorInfo.IME_FLAG_NO_FULLSCREEN | EditorInfo.IME_FLAG_NO_EXTRACT_UI | EditorInfo.IME_ACTION_NONE;
        return new BaseInputConnection(this, true) {
            private void flush() {
                Editable d = getEditable();
                if (d == null || d.length() == 0) return;
                String s = d.toString();
                d.clear();
                keys.text(s);
            }

            @Override public boolean commitText(CharSequence t, int pos) {
                super.commitText(t, pos);
                flush();
                return true;
            }

            @Override public boolean finishComposingText() {
                super.finishComposingText();
                flush();
                return true;
            }

            @Override public boolean deleteSurroundingText(int before, int after) {
                Editable d = getEditable();
                if (d != null && d.length() > 0) return super.deleteSurroundingText(before, after);
                for (int i = 0; i < Math.min(before, 200); i++) keys.key("Backspace", false, false, false);
                return true;
            }

            @Override public boolean performEditorAction(int a) {
                keys.key("Enter", false, false, false);
                return true;
            }
        };
    }

    private static String name(int k) {
        switch (k) {
            case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: return "Enter";
            case KeyEvent.KEYCODE_DEL: return "Backspace";
            case KeyEvent.KEYCODE_FORWARD_DEL: return "Delete";
            case KeyEvent.KEYCODE_TAB: return "Tab";
            case KeyEvent.KEYCODE_ESCAPE: return "Escape";
            case KeyEvent.KEYCODE_DPAD_UP: return "Up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "Down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "Left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "Right";
            case KeyEvent.KEYCODE_MOVE_HOME: return "Home";
            case KeyEvent.KEYCODE_MOVE_END: return "End";
            case KeyEvent.KEYCODE_PAGE_UP: return "PageUp";
            case KeyEvent.KEYCODE_PAGE_DOWN: return "PageDown";
            case KeyEvent.KEYCODE_INSERT: return "Insert";
            default: return k >= KeyEvent.KEYCODE_F1 && k <= KeyEvent.KEYCODE_F12 ? "F" + (k - KeyEvent.KEYCODE_F1 + 1) : null;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (keys == null || e.isSystem()) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_MULTIPLE && e.getKeyCode() == KeyEvent.KEYCODE_UNKNOWN) {
            if (e.getCharacters() != null) keys.text(e.getCharacters());
            return true;
        }
        String n = name(e.getKeyCode());
        // AltGr (sağ Alt) Türkçe klavyede @ # { gibi harfler yazar; yalnızca sol Alt "Alt" sayılır.
        int m = e.getMetaState();
        boolean altGr = (m & KeyEvent.META_ALT_RIGHT_ON) != 0;
        boolean alt = !altGr && e.isAltPressed(), ctrl = e.isCtrlPressed() && !altGr;
        int strip = KeyEvent.META_CTRL_MASK | (altGr ? 0 : KeyEvent.META_ALT_MASK);
        int u = n == null ? e.getUnicodeChar(m & ~strip) : 0;
        if (n == null && u == 0) return super.dispatchKeyEvent(e);
        if (e.getAction() != KeyEvent.ACTION_DOWN) return true;
        if (n != null) keys.key(n, ctrl, alt, e.isShiftPressed());
        else if ((u & KeyCharacterMap.COMBINING_ACCENT) == 0) {
            String s = new String(Character.toChars(u));
            if (ctrl || alt) keys.key(s, ctrl, alt, e.isShiftPressed());
            else keys.text(s);
        }
        return true;
    }
}
