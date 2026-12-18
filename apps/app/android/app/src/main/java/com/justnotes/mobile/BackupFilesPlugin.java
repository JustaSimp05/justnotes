package com.justnotes.mobile;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Saves a backup to a file the user picks, and reads one the user picks. The file chooser of
 * Android does the picking, so the app asks for no permission to read or write storage: it only
 * gets the one file the user chose.
 *
 * The file goes through the bridge in pieces, so a backup with many pictures never has to be one
 * huge text.
 */
@CapacitorPlugin(name = "BackupFiles")
public class BackupFilesPlugin extends Plugin {

  // The most a piece may have, so the answer of the bridge stays small.
  private static final int MAX_PIECE = 1024 * 1024;

  private OutputStream saving;
  private InputStream reading;

  // ---- Saving ----

  @PluginMethod
  public void startSave(PluginCall call) {
    String name = call.getString("fileName");
    if (name == null || name.isEmpty() || name.contains("/") || name.contains("\\")) {
      call.reject("The name of the file is not valid", "BAD_NAME");
      return;
    }
    closeSaving();
    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    // A zip unless the app says another kind (a note exported as markdown).
    String mimeType = call.getString("mimeType");
    if (mimeType == null || !mimeType.matches("[a-z]+/[a-z0-9.+-]+")) {
      mimeType = "application/zip";
    }
    intent.setType(mimeType);
    intent.putExtra(Intent.EXTRA_TITLE, name);
    startActivityForResult(call, intent, "saveChosen");
  }

  @ActivityCallback
  private void saveChosen(PluginCall call, ActivityResult result) {
    if (call == null) return;
    Uri uri = chosenUri(result);
    if (uri == null) {
      call.reject("Nothing was chosen", "CANCELLED");
      return;
    }
    try {
      // "wt" replaces what the file had, so a shorter copy leaves no old bytes at the end.
      saving = getContext().getContentResolver().openOutputStream(uri, "wt");
      if (saving == null) throw new IOException("The file could not be opened");
      call.resolve();
    } catch (Exception e) {
      call.reject("Could not open the file: " + e.getMessage(), "OPEN_FAILED");
    }
  }

  @PluginMethod
  public void write(PluginCall call) {
    String data = call.getString("data");
    if (saving == null || data == null) {
      call.reject("There is no file open to write", "NOT_OPEN");
      return;
    }
    try {
      saving.write(Base64.decode(data, Base64.NO_WRAP));
      call.resolve();
    } catch (Exception e) {
      closeSaving();
      call.reject("Could not write the file: " + e.getMessage(), "WRITE_FAILED");
    }
  }

  @PluginMethod
  public void finishSave(PluginCall call) {
    OutputStream out = saving;
    saving = null;
    if (out == null) {
      call.reject("There is no file open to finish", "NOT_OPEN");
      return;
    }
    try {
      out.flush();
      out.close();
      call.resolve();
    } catch (IOException e) {
      call.reject("Could not finish the file: " + e.getMessage(), "WRITE_FAILED");
    }
  }

  @PluginMethod
  public void cancelSave(PluginCall call) {
    closeSaving();
    call.resolve();
  }

  // ---- Reading ----

  @PluginMethod
  public void startOpen(PluginCall call) {
    closeReading();
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("*/*");
    // Some file managers call a zip by other names.
    intent.putExtra(
      Intent.EXTRA_MIME_TYPES,
      new String[] { "application/zip", "application/x-zip-compressed", "application/octet-stream" }
    );
    startActivityForResult(call, intent, "openChosen");
  }

  @ActivityCallback
  private void openChosen(PluginCall call, ActivityResult result) {
    if (call == null) return;
    Uri uri = chosenUri(result);
    if (uri == null) {
      call.reject("Nothing was chosen", "CANCELLED");
      return;
    }
    try {
      reading = getContext().getContentResolver().openInputStream(uri);
      if (reading == null) throw new IOException("The file could not be opened");
      JSObject answer = new JSObject();
      answer.put("size", sizeOf(uri));
      call.resolve(answer);
    } catch (Exception e) {
      call.reject("Could not open the file: " + e.getMessage(), "OPEN_FAILED");
    }
  }

  @PluginMethod
  public void read(PluginCall call) {
    if (reading == null) {
      call.reject("There is no file open to read", "NOT_OPEN");
      return;
    }
    int wanted = Math.max(1, Math.min(call.getInt("length", MAX_PIECE), MAX_PIECE));
    try {
      byte[] buffer = new byte[wanted];
      int total = 0;
      // A read can return less than asked; fill the piece unless the file ends.
      while (total < wanted) {
        int count = reading.read(buffer, total, wanted - total);
        if (count == -1) break;
        total += count;
      }
      JSObject answer = new JSObject();
      answer.put("data", Base64.encodeToString(buffer, 0, total, Base64.NO_WRAP));
      answer.put("done", total < wanted);
      call.resolve(answer);
    } catch (IOException e) {
      closeReading();
      call.reject("Could not read the file: " + e.getMessage(), "READ_FAILED");
    }
  }

  @PluginMethod
  public void closeOpen(PluginCall call) {
    closeReading();
    call.resolve();
  }

  // ---- Helpers ----

  private Uri chosenUri(ActivityResult result) {
    if (result == null || result.getResultCode() != Activity.RESULT_OK) return null;
    Intent data = result.getData();
    return data == null ? null : data.getData();
  }

  // The size of the file, or -1 when the provider does not say.
  private long sizeOf(Uri uri) {
    try (
      Cursor cursor = getContext()
        .getContentResolver()
        .query(uri, new String[] { OpenableColumns.SIZE }, null, null, null)
    ) {
      if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) return cursor.getLong(0);
    } catch (Exception ignored) {
      // The size is only used to refuse a huge file early.
    }
    return -1;
  }

  private void closeSaving() {
    if (saving == null) return;
    try {
      saving.close();
    } catch (IOException ignored) {
      // Closing a file that is being dropped.
    }
    saving = null;
  }

  private void closeReading() {
    if (reading == null) return;
    try {
      reading.close();
    } catch (IOException ignored) {
      // Closing a file that is being dropped.
    }
    reading = null;
  }

  @Override
  protected void handleOnDestroy() {
    closeSaving();
    closeReading();
  }
}
