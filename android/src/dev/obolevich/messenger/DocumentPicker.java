// Modern Times MSN · Messenger Retro para Android — Hecho por Sergio Obolevich · https://sergio.obolevich.dev
package dev.obolevich.messenger;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.widget.Toast;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Los permisos que concede el selector son temporales y para un único documento. */
public final class DocumentPicker {
    private static final int OPEN = 44, CREATE = 45, LIMIT = 8 * 1024 * 1024;
    private static final Pattern UNSAFE = Pattern.compile(
        "[\\p{C}<>:\"/\\\\|?*%]|(^|\\.)[.\\s]|[.\\s]$|" +
        "\\.(exe|msi|com|bat|cmd|pif|dll|scr|ps1|js|vbs|jar|lnk|hta|html?|svg|php|apk|dmg|zip|rar|7z|pdf|docm|xlsm)\\b");
    private final Activity owner;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> picking;
    private byte[] pending;
    private String pendingType;
    private boolean writing, closed;

    public DocumentPicker(Activity owner) { this.owner = owner; }

    private boolean available() {
        return !closed && !owner.isFinishing() && !owner.isDestroyed();
    }

    private void message(String text) {
        if (available()) Toast.makeText(owner, text, Toast.LENGTH_SHORT).show();
    }

    // Algunos WebView convierten extensiones a MIME y otros pasan la lista con comas.
    private static Set<String> types(String[] accepts) {
        Set<String> types = new LinkedHashSet<>();
        if (accepts == null || accepts.length == 0) accepts = new String[]{"*/*"};
        for (String list : accepts) {
            if (list == null) continue;
            for (String raw : list.split(",")) {
                String t = raw.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
                switch (t) {
                    case "": case "*/*": types.add("image/*"); types.add("audio/*"); break;
                    case ".jpeg": case ".jpg": case "image/pjpeg": types.add("image/jpeg"); break;
                    case ".png": types.add("image/png"); break;
                    case ".webp": types.add("image/webp"); break;
                    case ".mp3": types.add("audio/mpeg"); break;
                    case ".wav": case "audio/wav": case "audio/x-wav":
                        types.add("audio/wav"); types.add("audio/x-wav"); break;
                    case ".opus": case ".ogg": case ".oga": case "application/ogg":
                        types.add("audio/ogg"); types.add("audio/opus"); break;
                    case ".m4a": types.add("audio/mp4"); types.add("audio/x-m4a"); break;
                    case ".webm": case "video/webm": types.add("audio/webm"); break;
                    default: if (t.startsWith("image/") || t.startsWith("audio/")) types.add(t);
                }
            }
        }
        return types;
    }

    public boolean select(ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (!available() || picking != null || pending != null ||
                params == null || params.getMode() == WebChromeClient.FileChooserParams.MODE_SAVE) {
            callback.onReceiveValue(null);
            return true;
        }
        Set<String> allowed = types(params.getAcceptTypes());
        if (allowed.isEmpty()) {
            callback.onReceiveValue(null);
            message("Elegí una imagen o un archivo de audio.");
            return true;
        }
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(allowed.size() == 1 ? allowed.iterator().next() : "*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
            .putExtra(Intent.EXTRA_MIME_TYPES, allowed.toArray(new String[0]));
        picking = callback;
        try {
            owner.startActivityForResult(intent, OPEN);
        } catch (RuntimeException e) {
            picking = null;
            callback.onReceiveValue(null);
            message("No se pudo abrir el selector de archivos.");
        }
        return true;
    }

    private static boolean safeName(String type, String name) {
        if (name == null || name.length() > 255 || name.isEmpty()) return false;
        String normalized = Normalizer.normalize(name, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        if (UNSAFE.matcher(normalized).find()) return false;
        switch (type) {
            case "image/png": return normalized.endsWith(".png");
            case "image/jpeg": return normalized.endsWith(".jpg") || normalized.endsWith(".jpeg");
            case "audio/wav": return normalized.endsWith(".wav");
            case "text/plain": return normalized.endsWith(".txt");
            default: return false;
        }
    }

    // El cliente solo exporta imágenes recodificadas, PCM en WAV y texto UTF-8.
    private static boolean matches(String type, byte[] data) {
        ByteBuffer b = ByteBuffer.wrap(data);
        int n = data.length;
        switch (type) {
            case "image/png":
                return n >= 45 && b.getLong() == 0x89504e470d0a1a0aL &&
                    b.getInt(12) == 0x49484452 && b.getLong(n - 8) == 0x49454e44ae426082L;
            case "image/jpeg":
                return n >= 10 && (b.getInt() >>> 8) == 0xffd8ff && b.getShort(n - 2) == (short)0xffd9;
            case "audio/wav":
                return n > 44 && b.getInt() == 0x52494646 && b.getInt(8) == 0x57415645 &&
                    b.getInt(12) == 0x666d7420 && b.getInt(36) == 0x64617461 &&
                    b.order(ByteOrder.LITTLE_ENDIAN).getInt(4) == n - 8 &&
                    b.getShort(20) == 1 && b.getInt(40) == n - 44;
            case "text/plain":
                for (byte c : data) if (c == 0) return false;
                try { StandardCharsets.UTF_8.newDecoder().decode(b); return true; }
                catch (java.nio.charset.CharacterCodingException invalid) { return false; }
            default: return false;
        }
    }

    public void save(String mime, String name, byte[] data) {
        String type = mime == null ? "" : mime.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        if (data == null || data.length == 0 || data.length > LIMIT || !safeName(type, name)) {
            owner.runOnUiThread(() -> message("Formato no permitido o archivo de más de 8 MB."));
            return;
        }
        byte[] bytes = data.clone();
        owner.runOnUiThread(() -> {
            if (!available() || picking != null || pending != null || writing) {
                Arrays.fill(bytes, (byte)0);
                message("Ya hay una operación de archivo en curso.");
                return;
            }
            pending = bytes;
            pendingType = type;
            // Revisar el contenido antes de que el proveedor cree un documento vacío.
            io.execute(() -> {
                boolean valid = matches(type, bytes);
                owner.runOnUiThread(() -> chooseDestination(type, name, bytes, valid));
            });
        });
    }

    private void chooseDestination(String type, String name, byte[] bytes, boolean valid) {
        if (pending != bytes) return;
        if (!available() || !valid) {
            clearPending();
            message("El contenido no coincide con el tipo de archivo.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type).putExtra(Intent.EXTRA_TITLE, name);
        try { owner.startActivityForResult(intent, CREATE); }
        catch (RuntimeException e) {
            clearPending();
            message("No se pudo elegir dónde guardar el archivo.");
        }
    }

    public void result(int requestCode, int resultCode, Intent intent) {
        if (requestCode != OPEN && requestCode != CREATE) return;
        Uri uri = available() && resultCode == Activity.RESULT_OK && intent != null ? intent.getData() : null;
        boolean valid = uri != null && ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) &&
            uri.getAuthority() != null && !uri.getAuthority().isEmpty() &&
            (intent.getClipData() == null || (intent.getClipData().getItemCount() == 1 &&
                uri.equals(intent.getClipData().getItemAt(0).getUri())));
        if (requestCode == OPEN && picking != null) {
            ValueCallback<Uri[]> callback = picking;
            picking = null;
            callback.onReceiveValue(valid ? new Uri[]{uri} : null);
        } else if (requestCode == CREATE && pending != null) {
            if (!valid) { clearPending(); return; }
            String type = pendingType;
            byte[] bytes = pending;
            pending = null;
            pendingType = null;
            writing = true;
            io.execute(() -> write(uri, type, bytes));
        }
    }

    private void write(Uri uri, String type, byte[] bytes) {
        boolean success = false;
        try {
            ContentResolver resolver = owner.getContentResolver();
            // El nombre de destino puede haber cambiado en el selector del sistema.
            try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (cursor == null || !cursor.moveToFirst() || !safeName(type, cursor.getString(0)))
                    throw new IOException();
            }
            try (OutputStream stream = resolver.openOutputStream(uri, "w")) {
                if (stream == null) throw new IOException();
                stream.write(bytes);
            }
            success = true;
        } catch (IOException | RuntimeException ignored) {
            // Un proveedor externo puede retirar el permiso o cancelar la escritura.
        } finally {
            Arrays.fill(bytes, (byte)0);
            final boolean saved = success;
            owner.runOnUiThread(() -> {
                writing = false;
                message(saved ? "Archivo guardado." : "No se pudo guardar. Conservá la extensión original.");
            });
        }
    }

    private void clearPending() {
        if (pending != null) Arrays.fill(pending, (byte)0);
        pending = null;
        pendingType = null;
    }

    public void close() {
        closed = true;
        clearPending();
        ValueCallback<Uri[]> callback = picking;
        picking = null;
        io.shutdown();
        if (callback != null) callback.onReceiveValue(null);
    }
}
