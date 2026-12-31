package standin;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Stands for an app with videos in button-tests.mjs. It has the buttons Share and Copy link, and writes into the log what was
 * pressed. "mode" says how it behaves:
 *   usual    Copy link copies its link
 *   silent   Copy link copies nothing
 *   empty    there is no button Share
 *   writing  somebody writes a post, and Share would post it
 */
public class StandIn extends Activity {
  private String mode = "usual";

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    open(getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    open(intent);
  }

  private void open(Intent intent) {
    String wanted = intent.getStringExtra("mode");
    mode = wanted == null ? "usual" : wanted;
    LinearLayout page = page("A video of the stand-in");
    if (mode.equals("writing")) page.addView(new EditText(this));
    // Never the right one.
    page.addView(button("Share now", () -> {}));
    if (!mode.equals("empty")) page.addView(button("Share", () -> openSheet(intent.getStringExtra("link"))));
    setContentView(page);
  }

  private void openSheet(String link) {
    LinearLayout sheet = page("Send to");
    sheet.addView(button("Share now", () -> {}));
    sheet.addView(button("Copy link", () -> {
      if (!mode.equals("silent")) {
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("link", "Look at this " + link));
      }
    }));
    setContentView(sheet);
  }

  private LinearLayout page(String title) {
    LinearLayout page = new LinearLayout(this);
    page.setOrientation(LinearLayout.VERTICAL);
    page.setPadding(60, 300, 60, 60);
    TextView words = new TextView(this);
    words.setText(title);
    page.addView(words);
    return page;
  }

  private View button(String name, Runnable press) {
    Button button = new Button(this);
    button.setText(name);
    button.setOnClickListener(view -> {
      Log.i("StandIn", "pressed " + name);
      press.run();
    });
    return button;
  }
}
