package app.grabmux.standin;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Log;
import android.widget.Button;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/** Takes files from the Share menu as Google Drive does: it reads all of them and shows a button to save them. */
public class Taker extends Activity {
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    int count = 0;
    for (Uri file : filesOf(getIntent())) {
      try {
        String name = nameOf(file);
        Log.i("STAND-IN", copy(file, name) + " " + name);
        count++;
      } catch (Exception error) {
        Log.i("STAND-IN", "failed " + file + " " + error);
      }
    }
    Button save = new Button(this);
    save.setAllCaps(false);
    save.setText("Save " + count + " here");
    save.setOnClickListener(view -> finish());
    setContentView(save);
  }

  @SuppressWarnings("deprecation")
  private static List<Uri> filesOf(Intent intent) {
    if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
      return intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
    }
    List<Uri> one = new ArrayList<>();
    one.add(intent.getParcelableExtra(Intent.EXTRA_STREAM));
    return one;
  }

  private String nameOf(Uri file) {
    String[] columns = {OpenableColumns.DISPLAY_NAME};
    try (Cursor row = getContentResolver().query(file, columns, null, null, null)) {
      row.moveToFirst();
      return row.getString(0);
    }
  }

  /** Into a folder where the tests can read it. */
  private long copy(Uri file, String name) throws IOException {
    long bytes = 0;
    try (InputStream from = getContentResolver().openInputStream(file);
        OutputStream to = new FileOutputStream(new File(getExternalFilesDir(null), name))) {
      byte[] part = new byte[65536];
      for (int size = from.read(part); size > 0; size = from.read(part)) {
        to.write(part, 0, size);
        bytes += size;
      }
    }
    return bytes;
  }
}
