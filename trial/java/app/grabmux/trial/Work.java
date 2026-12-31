package app.grabmux.trial;

import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Debug;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;

/** One piece of work. It is the same code in the app and in the room, so that both can be compared. */
final class Work {
  static {
    System.loadLibrary("trial");
  }

  static native byte[] run(String[] args, String[] env, int[] kept, int input, int limitMs, long[] said);

  static native String tryInside(String[] args);

  static Bundle handle(Context context, Bundle order) {
    Bundle answer = new Bundle();
    try {
      switch (order.getString("what")) {
        case "run":
          program(context, order, answer);
          break;
        case "inside":
          answer.putString("text", tryInside(order.getStringArray("args")));
          break;
        case "java":
          answer.putString("text", withJava(context, order));
          break;
        case "memory":
          answer.putString("text", Debug.getPss() + " KB, user " + android.os.Process.myUid());
          break;
        default:
          throw new IllegalArgumentException();
      }
    } catch (Throwable error) {
      answer.putString("text", "threw " + error);
      answer.putLong("code", -2);
    }
    return answer;
  }

  /** "{0}" stands for the number of the first file that was handed over. */
  private static void program(Context context, Bundle order, Bundle answer) throws Exception {
    ArrayList<ParcelFileDescriptor> files = order.getParcelableArrayList("files");
    ParcelFileDescriptor input = order.getParcelable("input");
    String folder = context.getApplicationInfo().nativeLibraryDir;
    int[] kept = files.stream().mapToInt(ParcelFileDescriptor::getFd).toArray();
    String[] args = order.getStringArray("args").clone();
    args[0] = args[0].startsWith("/") ? args[0] : folder + "/lib" + args[0] + ".so";
    for (int i = 0; i < args.length; i++)
      for (int n = 0; n < kept.length; n++) args[i] = args[i].replace("{" + n + "}", "" + kept[n]);
    String[] env = {"LD_LIBRARY_PATH=" + folder, "LANG=C.UTF-8", "HOME=/", "TMPDIR=/"};
    long[] said = new long[3];
    byte[] text = run(args, env, kept, input == null ? -1 : input.getFd(), order.getInt("limit", 60000), said);
    for (ParcelFileDescriptor file : files) file.close();
    if (input != null) input.close();
    answer.putString("text", new String(text));
    answer.putLong("code", said[0]);
    answer.putLong("error", said[1]);
    answer.putLong("nanos", said[2]);
  }

  /** What Android's own functions allow. */
  private static String withJava(Context context, Bundle order) {
    StringBuilder text = new StringBuilder();
    String folder = context.getApplicationInfo().nativeLibraryDir;
    attempt(text, "ProcessBuilder as in the app", () -> {
      ProcessBuilder builder = new ProcessBuilder(folder + "/libgrabmux_run.so", folder + "/libgrabmux_ffprobe.so", "-version");
      builder.environment().clear();
      builder.environment().put("LD_LIBRARY_PATH", folder);
      Process process = builder.redirectErrorStream(true).start();
      byte[] said = new byte[120];
      int length = 0;
      for (int n; length < said.length && (n = process.getInputStream().read(said, length, said.length - length)) > 0;) length += n;
      process.getInputStream().close();
      return new String(said, 0, length).replace('\n', ' ');
    });
    attempt(text, "files of the app", () -> Arrays.toString(new File(order.getString("folder")).list()));
    attempt(text, "file of MediaStore by its address", () -> {
      try (ParcelFileDescriptor file = context.getContentResolver().openFileDescriptor(Uri.parse(order.getString("uri")), "r")) {
        return "opened";
      }
    });
    attempt(text, "connection with Java", () -> {
      try (java.net.Socket socket = new java.net.Socket()) {
        socket.connect(new java.net.InetSocketAddress("10.0.2.2", 8765), 5000);
        return "connected";
      }
    });
    attempt(text, "clipboard", () -> "" + (context.getSystemService(android.content.ClipboardManager.class).hasPrimaryClip()));
    attempt(text, "list of encoders", () -> new android.media.MediaCodecList(0).getCodecInfos().length + " codecs");
    return text.toString();
  }

  private interface Attempt {
    String get() throws Exception;
  }

  private static void attempt(StringBuilder text, String what, Attempt attempt) {
    String said;
    try {
      said = attempt.get();
    } catch (Throwable error) {
      said = "FAILS: " + error;
    }
    text.append(String.format("%-34s %s%n", what, said));
  }
}
