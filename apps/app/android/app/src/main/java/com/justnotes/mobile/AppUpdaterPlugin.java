package com.justnotes.mobile;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads a newer version of the app and hands it to the installer of Android. Android does not
 * let an app install itself without the user: the system asks for one tap on "Install", and the
 * first time it asks to allow this app to install apps.
 *
 * It only downloads from the releases of the project, and only installs a file that is a version
 * of this same app. Android itself refuses it if it is not signed with the same key.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

  private static final String RELEASES = "https://github.com/JustaSimp05/justnotes/releases/download/";

  private volatile boolean busy = false;

  @PluginMethod
  public void downloadAndInstall(final PluginCall call) {
    final String address = call.getString("url");
    if (address == null || !address.startsWith(RELEASES)) {
      call.reject("The address is not one of the releases of the app", "BAD_URL");
      return;
    }
    final Context context = getContext();
    if (!context.getPackageManager().canRequestPackageInstalls()) {
      // Takes the user to the screen where this app is allowed to install apps.
      Intent settings = new Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:" + context.getPackageName())
      );
      settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      context.startActivity(settings);
      call.reject("The app is not allowed to install apps yet", "NEEDS_PERMISSION");
      return;
    }
    if (busy) {
      call.reject("An update is already downloading", "BUSY");
      return;
    }
    busy = true;
    new Thread(
      () -> {
        try {
          File apk = download(context, address);
          install(context, apk);
          call.resolve();
        } catch (BadFile e) {
          call.reject(e.getMessage(), "BAD_FILE");
        } catch (Exception e) {
          call.reject("Could not download the update: " + e.getMessage(), "DOWNLOAD_FAILED");
        } finally {
          busy = false;
        }
      }
    ).start();
  }

  private File download(Context context, String address) throws IOException, BadFile {
    File folder = new File(context.getCacheDir(), "updates");
    if (!folder.exists() && !folder.mkdirs()) throw new IOException("No folder for the update");
    File part = new File(folder, "JustNotes-update.apk.part");
    File apk = new File(folder, "JustNotes-update.apk");

    HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
    connection.setConnectTimeout(15000);
    connection.setReadTimeout(30000);
    connection.setInstanceFollowRedirects(true);
    try {
      if (connection.getResponseCode() != 200) {
        throw new IOException("The server answered " + connection.getResponseCode());
      }
      long total = connection.getContentLengthLong();
      long received = 0;
      int lastPercent = -1;
      try (
        InputStream in = connection.getInputStream();
        OutputStream out = new FileOutputStream(part)
      ) {
        byte[] buffer = new byte[64 * 1024];
        int read;
        while ((read = in.read(buffer)) != -1) {
          out.write(buffer, 0, read);
          received += read;
          if (total > 0) {
            int percent = (int) Math.min(100, (received * 100) / total);
            if (percent != lastPercent) {
              lastPercent = percent;
              JSObject progress = new JSObject();
              progress.put("percent", percent);
              notifyListeners("progress", progress);
            }
          }
        }
      }
    } finally {
      connection.disconnect();
    }

    // It has to be a version of this app, not any file.
    PackageInfo info = context.getPackageManager().getPackageArchiveInfo(part.getAbsolutePath(), 0);
    if (info == null || !context.getPackageName().equals(info.packageName)) {
      part.delete();
      throw new BadFile("The downloaded file is not a version of this app");
    }
    if (apk.exists() && !apk.delete()) throw new IOException("Could not replace the old file");
    if (!part.renameTo(apk)) throw new IOException("Could not keep the downloaded file");
    return apk;
  }

  private void install(Context context, File apk) {
    Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apk);
    Intent intent = new Intent(Intent.ACTION_VIEW);
    intent.setDataAndType(uri, "application/vnd.android.package-archive");
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(intent);
  }

  private static class BadFile extends Exception {

    BadFile(String message) {
      super(message);
    }
  }
}
