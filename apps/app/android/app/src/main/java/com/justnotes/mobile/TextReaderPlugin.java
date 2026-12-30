package com.justnotes.mobile;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallClient;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/**
 * Reads the text of a photo with ML Kit, on the phone: the photo is not sent anywhere. The reader
 * itself is kept by Google Play services and is downloaded once, the first time it is wanted.
 */
@CapacitorPlugin(name = "TextReader")
public class TextReaderPlugin extends Plugin {

  /** Takes the picture as base64 and gives its "text", or "downloading" while the reader comes. */
  @PluginMethod
  public void read(PluginCall call) {
    String data = call.getString("data");
    Bitmap bitmap = null;
    if (data != null) {
      try {
        byte[] bytes = Base64.decode(data, Base64.DEFAULT);
        bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
      } catch (IllegalArgumentException e) {
        bitmap = null;
      }
    }
    if (bitmap == null) {
      call.reject("The picture could not be opened");
      return;
    }
    Bitmap picture = bitmap;
    TextRecognizer reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
    ModuleInstallClient modules = ModuleInstall.getClient(getContext());
    modules
        .areModulesAvailable(reader)
        .addOnSuccessListener(
            availability -> {
              if (availability.areModulesAvailable()) {
                recognize(call, reader, picture);
                return;
              }
              modules.installModules(ModuleInstallRequest.newBuilder().addApi(reader).build());
              reader.close();
              JSObject result = new JSObject();
              result.put("downloading", true);
              call.resolve(result);
            })
        .addOnFailureListener(
            error -> {
              reader.close();
              call.reject("Google Play services cannot give the reader", error);
            });
  }

  private void recognize(PluginCall call, TextRecognizer reader, Bitmap picture) {
    reader
        .process(InputImage.fromBitmap(picture, 0))
        .addOnSuccessListener(
            text -> {
              JSObject result = new JSObject();
              result.put("text", text.getText());
              call.resolve(result);
            })
        .addOnFailureListener(error -> call.reject("The text could not be read", error))
        .addOnCompleteListener(task -> reader.close());
  }
}
