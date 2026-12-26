package com.justnotes.mobile;

import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/**
 * Receives the text and the pictures that other apps share with JustNotes. What arrives waits here
 * until the app asks for it, so nothing is lost while the app is still opening or is locked.
 *
 * Everything comes from another app, so it is not trusted: only "content" addresses that are not
 * of this app are read, and each thing has a size limit.
 */
@CapacitorPlugin(name = "SharedContent")
public class SharedContentPlugin extends Plugin {

  private static final int MAX_TEXT_BYTES = 2 * 1024 * 1024;
  private static final int MAX_IMAGE_BYTES = 15 * 1024 * 1024;
  private static final int MAX_IMAGES = 10;
  private static final String TAKEN = "com.justnotes.mobile.TAKEN";

  private final ArrayDeque<Intent> waiting = new ArrayDeque<>();

  @Override
  public void load() {
    keep(getActivity().getIntent());
  }

  @Override
  protected void handleOnNewIntent(Intent intent) {
    if (keep(intent)) notifyListeners("received", new JSObject());
  }

  private synchronized boolean keep(Intent intent) {
    if (intent == null) return false;
    String action = intent.getAction();
    if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
      return false;
    }
    // Opening the app again from the recent apps brings the old intent back: it was already used.
    if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
    if (intent.getBooleanExtra(TAKEN, false)) return false;
    waiting.add(new Intent(intent));
    intent.putExtra(TAKEN, true);
    return true;
  }

  private synchronized Intent next() {
    return waiting.poll();
  }

  /** Gives the oldest thing shared that is waiting, or "empty" when there is none. */
  @PluginMethod
  public void take(PluginCall call) {
    Intent intent = next();
    JSObject result = new JSObject();
    if (intent == null) {
      result.put("empty", true);
      call.resolve(result);
      return;
    }
    CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
    String text = shared == null ? "" : shared.toString();
    String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
    JSArray images = new JSArray();
    int failed = 0;
    int count = 0;
    for (Uri uri : streams(intent)) {
      String type = typeOf(uri);
      boolean image = type != null && type.startsWith("image/");
      // A shared text file has its text in the file and not in the message.
      boolean textFile = !image && text.isEmpty() && type != null && type.startsWith("text/");
      byte[] bytes = null;
      if (image && count < MAX_IMAGES) bytes = read(uri, MAX_IMAGE_BYTES);
      if (textFile) bytes = read(uri, MAX_TEXT_BYTES);
      if (bytes == null) {
        failed++;
      } else if (textFile) {
        text = new String(bytes, StandardCharsets.UTF_8);
      } else {
        JSObject picture = new JSObject();
        picture.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
        picture.put("type", type);
        images.put(picture);
        count++;
      }
    }
    result.put("empty", false);
    result.put("text", text);
    result.put("subject", subject == null ? "" : subject);
    result.put("images", images);
    result.put("failed", failed);
    call.resolve(result);
  }

  @SuppressWarnings("deprecation")
  private static List<Uri> streams(Intent intent) {
    List<Uri> uris = new ArrayList<>();
    if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
      ArrayList<Uri> many = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
      if (many != null) uris.addAll(many);
    } else {
      Uri one = intent.getParcelableExtra(Intent.EXTRA_STREAM);
      if (one != null) uris.add(one);
    }
    return uris;
  }

  // An address of a file, or of this app itself, could make the app read its own private files.
  private boolean allowed(Uri uri) {
    if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return false;
    String authority = uri.getAuthority();
    return authority != null && !authority.startsWith(getContext().getPackageName());
  }

  private String typeOf(Uri uri) {
    if (!allowed(uri)) return null;
    try {
      return getContext().getContentResolver().getType(uri);
    } catch (RuntimeException e) {
      return null;
    }
  }

  // Null when it cannot be read or is bigger than the limit.
  private byte[] read(Uri uri, int limit) {
    try (InputStream stream = getContext().getContentResolver().openInputStream(uri)) {
      if (stream == null) return null;
      ByteArrayOutputStream bytes = new ByteArrayOutputStream();
      byte[] piece = new byte[64 * 1024];
      int length;
      while ((length = stream.read(piece)) != -1) {
        if (bytes.size() + length > limit) return null;
        bytes.write(piece, 0, length);
      }
      return bytes.toByteArray();
    } catch (IOException | RuntimeException e) {
      return null;
    }
  }
}
