package com.justnotes.mobile;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;

/**
 * Opens the print window of Android with a page, where it can be printed or saved as a PDF. The
 * WebView of the app cannot print by itself, so the page goes into a second WebView that nobody
 * sees, and the print service of the system reads it.
 *
 * The page comes through the bridge in pieces (it carries the pictures of the note inside), and
 * the styles and fonts it asks for are read from the files of the app, so it needs no network.
 */
@CapacitorPlugin(name = "PrintPage")
public class PrintPagePlugin extends Plugin {

  // The address that the page of the app has, so the paths of its styles and fonts are the same.
  private static final String BASE_URL = "https://localhost/";
  // Time for the fonts to load once the page has finished, before the print service lays it out.
  private static final long SETTLE_MS = 500;

  private final Handler handler = new Handler(Looper.getMainLooper());
  private StringBuilder page = new StringBuilder();
  // Kept so the page is not thrown away while the print service is still reading it.
  private WebView printing;

  @PluginMethod
  public void begin(PluginCall call) {
    page = new StringBuilder();
    call.resolve();
  }

  @PluginMethod
  public void append(PluginCall call) {
    String data = call.getString("data");
    if (data == null) {
      call.reject("There is nothing to add", "BAD_DATA");
      return;
    }
    page.append(data);
    call.resolve();
  }

  @PluginMethod
  public void print(PluginCall call) {
    final String html = page.toString();
    page = new StringBuilder();
    String title = call.getString("title");
    final String jobName = title == null || title.isEmpty() ? "JustNotes" : title;
    if (html.isEmpty()) {
      call.reject("There is no page to print", "NO_PAGE");
      return;
    }
    getActivity().runOnUiThread(() -> {
      try {
        startPrinting(html, jobName);
        call.resolve();
      } catch (Exception e) {
        call.reject("Could not print: " + e.getMessage(), "PRINT_FAILED");
      }
    });
  }

  private void startPrinting(String html, final String jobName) {
    destroyPrinting();
    final WebView view = new WebView(getActivity());
    WebSettings settings = view.getSettings();
    // The page has no script, and it cannot reach files or other content of the phone.
    settings.setJavaScriptEnabled(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    view.setWebViewClient(
      new WebViewClient() {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
          return fromAssets(request);
        }

        @Override
        public void onPageFinished(WebView v, String url) {
          handler.postDelayed(
            () -> {
              if (v != printing) return;
              PrintManager manager = (PrintManager) getActivity().getSystemService(
                Context.PRINT_SERVICE
              );
              manager.print(
                jobName,
                v.createPrintDocumentAdapter(jobName),
                new PrintAttributes.Builder().build()
              );
            },
            SETTLE_MS
          );
        }
      }
    );
    printing = view;
    view.loadDataWithBaseURL(BASE_URL, html, "text/html", "UTF-8", null);
  }

  // The styles and fonts of the app are in its files; anything else is not loaded (no network).
  private WebResourceResponse fromAssets(WebResourceRequest request) {
    String url = request.getUrl().toString();
    if (!url.startsWith(BASE_URL)) return blocked();
    String path = request.getUrl().getPath();
    if (path == null || path.contains("..")) return blocked();
    try {
      InputStream stream = getContext().getAssets().open("public" + path);
      return new WebResourceResponse(mimeType(path), null, stream);
    } catch (IOException e) {
      return blocked();
    }
  }

  private static WebResourceResponse blocked() {
    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
  }

  private static String mimeType(String path) {
    String lower = path.toLowerCase();
    if (lower.endsWith(".css")) return "text/css";
    if (lower.endsWith(".woff2")) return "font/woff2";
    if (lower.endsWith(".woff")) return "font/woff";
    if (lower.endsWith(".ttf")) return "font/ttf";
    if (lower.endsWith(".svg")) return "image/svg+xml";
    if (lower.endsWith(".png")) return "image/png";
    return "application/octet-stream";
  }

  private void destroyPrinting() {
    if (printing != null) {
      printing.destroy();
      printing = null;
    }
  }

  @Override
  protected void handleOnDestroy() {
    destroyPrinting();
  }
}
