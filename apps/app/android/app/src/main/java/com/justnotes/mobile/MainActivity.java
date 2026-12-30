package com.justnotes.mobile;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(AppUpdaterPlugin.class);
    registerPlugin(BackupFilesPlugin.class);
    registerPlugin(PrintPagePlugin.class);
    registerPlugin(SharedContentPlugin.class);
    registerPlugin(TextReaderPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
