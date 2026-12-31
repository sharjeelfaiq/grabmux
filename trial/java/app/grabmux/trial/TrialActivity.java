package app.grabmux.trial;

import android.app.Activity;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.system.Os;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public final class TrialActivity extends Activity {
  private static final int READ = ParcelFileDescriptor.MODE_READ_ONLY;
  private static final int WRITE = ParcelFileDescriptor.MODE_READ_WRITE | ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE;
  private static final String FFPROBE = "grabmux_ffprobe", FFMPEG = "grabmux_ffmpeg";
  private static final String FORMATS = "mov,matroska,mpegts,mp3,aac,wav,concat";
  private static final String[] SHORT = {"-v", "error", "-show_entries", "format=format_name,duration:stream=codec_name", "-of", "compact"};
  private File files;
  private int turn;

  private interface Place {
    Bundle send(Bundle order) throws Exception;
  }

  /** The room, open as long as somebody is bound to it. */
  private final class Visit implements ServiceConnection, Place, AutoCloseable {
    final CompletableFuture<IBinder> door = new CompletableFuture<>();

    Visit(String name) {
      Intent intent = new Intent(TrialActivity.this, Room.class);
      if (!bindIsolatedService(intent, Context.BIND_AUTO_CREATE, name, Executors.newSingleThreadExecutor(), this))
        throw new IllegalStateException("The room does not open");
    }

    @Override
    public void onServiceConnected(ComponentName name, IBinder binder) {
      door.complete(binder);
    }

    @Override
    public void onServiceDisconnected(ComponentName name) {
      say("room", "The room has ended");
    }

    @Override
    public Bundle send(Bundle order) throws Exception {
      Parcel data = Parcel.obtain(), reply = Parcel.obtain();
      try {
        data.writeBundle(order);
        door.get(30, TimeUnit.SECONDS).transact(1, data, reply, 0);
        return reply.readBundle(getClassLoader());
      } finally {
        data.recycle();
        reply.recycle();
      }
    }

    @Override
    public void close() {
      unbindService(this);
    }
  }

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (state != null) return;
    new Thread(() -> {
      try {
        everything();
      } catch (Throwable error) {
        Log.i("TRIAL", "The trial broke off", error);
      }
      Log.i("TRIAL", "TRIAL END");
    }).start();
  }

  private void say(String where, String text) {
    for (String line : text.split("\n")) if (!line.trim().isEmpty()) Log.i("TRIAL", String.format("[%-4s] %s", where, line));
  }

  private ParcelFileDescriptor open(String name, int mode) throws Exception {
    return ParcelFileDescriptor.open(new File(files, name), mode);
  }

  private static Bundle order(String[] args, ParcelFileDescriptor... given) {
    Bundle order = new Bundle();
    order.putString("what", "run");
    order.putStringArray("args", args);
    order.putParcelableArrayList("files", new ArrayList<>(Arrays.asList(given)));
    return order;
  }

  private static String[] args(Object... parts) {
    ArrayList<String> all = new ArrayList<>();
    for (Object part : parts) {
      if (part instanceof String[]) all.addAll(Arrays.asList((String[]) part));
      else all.addAll(Arrays.asList(part.toString().split(" ")));
    }
    return all.toArray(new String[0]);
  }

  private static String[] probe(String input) {
    return args(FFPROBE, SHORT, "-protocol_whitelist file,fd,pipe,http,tcp -format_whitelist " + FORMATS, input);
  }

  private static String[] convert(String input, String output) {
    return args(FFMPEG, "-nostdin -hide_banner -v warning -y", input, output);
  }

  private String show(Bundle answer) {
    String text = answer.getString("text", "").trim();
    long error = answer.getLong("error");
    return "exit " + answer.getLong("code") + (error == 0 ? "" : ", NOT STARTED: " + Os.strerror((int) error))
      + String.format(", %.0f ms", answer.getLong("nanos") / 1e6) + (text.isEmpty() ? "" : "\n    " + text.substring(0, Math.min(text.length(), 3500)).replace("\n", "\n    "));
  }

  private boolean test(String where, Place place, String what, Bundle order) {
    try {
      Bundle answer = place.send(order);
      say(where, what + ": " + show(answer));
      return answer.getLong("code") == 0;
    } catch (Throwable error) {
      say(where, what + ": threw " + error);
      return false;
    }
  }

  /** The result is always looked at outside, by its name. */
  private void make(String where, Place place, String what, String ending, Bundle order) throws Exception {
    test(where, place, what, order);
    File file = new File(files, "made." + ending);
    Bundle look = Work.handle(this, order(args(FFPROBE, SHORT, "-count_packets -show_entries stream=nb_read_packets -i", file.getPath())));
    say(where, "  the file has " + file.length() + " bytes, first parts: " + firstParts(file) + ", " + show(look));
  }

  /** The order of the parts of an MP4 says whether a player can begin early. */
  private static String firstParts(File file) throws Exception {
    StringBuilder names = new StringBuilder();
    try (java.io.RandomAccessFile in = new java.io.RandomAccessFile(file, "r")) {
      for (long at = 0; at + 8 <= in.length() && names.length() < 60;) {
        in.seek(at);
        long size = in.readInt() & 0xffffffffL;
        byte[] name = new byte[4];
        in.readFully(name);
        if (!new String(name).matches("[a-z]{4}")) break;
        names.append(new String(name)).append(' ');
        if (size < 8) break;
        at += size;
      }
    }
    return names.toString().trim();
  }

  private static void copy(InputStream in, OutputStream out) throws Exception {
    byte[] part = new byte[65536];
    for (int n; (n = in.read(part)) > 0;) out.write(part, 0, n);
  }

  private void everything() throws Exception {
    files = getFilesDir();
    for (String name : getAssets().list("clips"))
      try (InputStream in = getAssets().open("clips/" + name); OutputStream out = new FileOutputStream(new File(files, name))) {
        copy(in, out);
      }
    try (OutputStream out = new FileOutputStream(new File(files, "secret.txt"))) {
      out.write("only for the app\n".getBytes());
    }
    say("app", "Android " + Build.VERSION.RELEASE + ", API " + Build.VERSION.SDK_INT + ", " + Build.FINGERPRINT);
    ContentValues values = new ContentValues();
    values.put(MediaStore.MediaColumns.DISPLAY_NAME, "trial.mp4");
    values.put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4");
    Uri saved = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
    try (InputStream in = new FileInputStream(new File(files, "end.mp4")); OutputStream out = getContentResolver().openOutputStream(saved)) {
      copy(in, out);
    }

    Place app = order -> Work.handle(this, order);
    try (Visit room = new Visit("first")) {
      for (int i = 0; i < 2; i++) {
        String where = i == 0 ? "app" : "room";
        Place place = i == 0 ? app : room;
        say(where, "======== the programs");
        reads(where, place, saved);
        writes(where, place);
        streams(where, place);
        say(where, "======== the limits");
        limits(where, place, saved);
        say(where, "======== the same with a filter of system calls before the start");
        strict(where, place);
      }
      times(app, room);
    }
    ending();
  }

  private void reads(String where, Place place, Uri saved) throws Exception {
    test(where, place, "FFprobe starts", order(args(FFPROBE, "-hide_banner -v error -show_entries program_version=version")));
    test(where, place, "QuickJS starts", order(new String[] {"grabmux_qjs", "-e", "print('sum', 1 + 1)"}));
    test(where, place, "Python starts", order(args("grabmux_python --version")));
    String own = new File(files, "end.mp4").getPath();
    test(where, place, "read by its name", order(probe("-i " + own)));
    for (String name : new String[] {"end.mp4", "front.mp4", "clip.webm"}) {
      test(where, place, name + " with fd:", order(probe("-fd {0} -i fd:"), open(name, READ)));
      test(where, place, name + " with pipe:N", order(probe("-i pipe:{0}"), open(name, READ)));
      test(where, place, name + " with /proc/self/fd/N", order(probe("-i /proc/self/fd/{0}"), open(name, READ)));
    }
    test(where, place, "a file of MediaStore with fd:", order(probe("-fd {0} -i fd:"), getContentResolver().openFileDescriptor(saved, "r")));
    test(where, place, "FFprobe asks the network", order(probe("-i http://10.0.2.2:8765/front.mp4")));
  }

  private void writes(String where, Place place) throws Exception {
    String two = "-fd {0} -i fd: -fd {1} -i fd: -map 0:v -map 1:a -c copy";
    make(where, place, "join into MP4 with fd:", "mp4", order(convert(two, "-f mp4 -fd {2} fd:"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE)));
    make(where, place, "join into MP4 with fd: and faststart", "mp4", order(convert(two, "-movflags +faststart -f mp4 -fd {2} fd:"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE)));
    Bundle order = order(convert(two, "-movflags +faststart -f mp4 -fd {2} fd:"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE));
    // For faststart FFmpeg opens its result a second time, as "fd:" without a number, which is the standard input.
    order.putParcelable("input", open("made.mp4", READ));
    make(where, place, "the same with the result also as standard input", "mp4", order);
    make(where, place, "join into MP4 with pipe:N", "mp4", order(convert(two, "-f mp4 pipe:{2}"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE)));
    make(where, place, "join into MP4 with /proc/self/fd/N", "mp4", order(convert(two, "-f mp4 /proc/self/fd/{2}"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE)));
    make(where, place, "join into MKV with fd:", "mkv", order(convert(two, "-f matroska -fd {2} fd:"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mkv", WRITE)));
    make(where, place, "sound into MP3", "mp3", order(convert("-fd {0} -i fd:", "-c:a libmp3lame -f mp3 -fd {1} fd:"), open("sound.m4a", READ), open("made.mp3", WRITE)));
    make(where, place, "picture made again with Android's encoder", "mp4", order(convert("-fd {0} -i fd:", "-an -frames:v 60 -c:v h264_mediacodec -ndk_async 1 -pix_fmt nv12 -b:v 2M -f mp4 -fd {1} fd:"), open("video.mp4", READ), open("made.mp4", WRITE)));
    try (OutputStream list = new FileOutputStream(new File(files, "list.txt"))) {
      // The numbers of the files are known only in the room, so this list counts on low ones that are the same in both.
      list.write("ffconcat version 1.0\nfile 'fd:'\noption fd 0\noutpoint 5\n".getBytes());
    }
    order = order(convert("-f concat -safe 0 -protocol_whitelist fd,pipe -fd {0} -i fd:", "-c copy -f mp4 -fd {1} fd:"), open("list.txt", READ), open("made.mp4", WRITE));
    order.putParcelable("input", open("end.mp4", READ));
    make(where, place, "a list of pieces, each an open file", "mp4", order);
  }

  /** What comes from the internet, fetched by the app and handed to the program while it arrives. */
  private void streams(String where, Place place) throws Exception {
    ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
    new Thread(() -> {
      try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1]);
          InputStream in = new java.net.URL("http://10.0.2.2:8765/clip.ts").openStream()) {
        copy(in, out);
      } catch (Exception error) {
        say("app", "feeding ended: " + error);
      }
    }).start();
    make(where, place, "MPEG-TS from the app through a pipe", "mp4", order(convert("-f mpegts -i pipe:{0}", "-c copy -f mp4 -fd {1} fd:"), pipe[0], open("made.mp4", WRITE)));
    java.net.Socket socket = new java.net.Socket("10.0.2.2", 8765);
    socket.getOutputStream().write("GET /clip.ts HTTP/1.0\r\n\r\n".getBytes());
    for (String end = ""; !end.endsWith("\r\n\r\n");) end += (char) socket.getInputStream().read();
    make(where, place, "MPEG-TS from a connection that the app opened", "mp4", order(convert("-f mpegts -i pipe:{0}", "-c copy -f mp4 -fd {1} fd:"), ParcelFileDescriptor.fromSocket(socket), open("made.mp4", WRITE)));
    socket.close();
  }

  private void limits(String where, Place place, Uri saved) throws Exception {
    String[] tries = {"probe", new File(files, "secret.txt").getPath(), files.getPath(), getCacheDir().getPath(), "" + getExternalFilesDir(null),
      getApplicationInfo().nativeLibraryDir, "" + android.os.Process.myPid(), "8765"};
    say(where, "-------- by a program that was started there");
    test(where, place, "the tries", order(tries));
    say(where, "-------- by code in the process");
    Bundle order = new Bundle();
    order.putString("what", "inside");
    order.putStringArray("args", tries);
    say(where, place.send(order).getString("text"));
    say(where, "-------- with Java");
    order.putString("what", "java");
    order.putString("folder", files.getPath());
    order.putString("uri", saved.toString());
    say(where, place.send(order).getString("text"));
    order.putString("what", "memory");
    say(where, "memory: " + place.send(order).getString("text"));
  }

  private static Bundle strict(Bundle order) {
    order.putBoolean("strict", true);
    return order;
  }

  private void strict(String where, Place place) throws Exception {
    test(where, place, "FFprobe reads", strict(order(probe("-fd {0} -i fd:"), open("end.mp4", READ))));
    String two = "-fd {0} -i fd: -fd {1} -i fd: -map 0:v -map 1:a -c copy";
    Bundle order = strict(order(convert(two, "-movflags +faststart -f mp4 -fd {2} fd:"), open("video.mp4", READ), open("sound.m4a", READ), open("made.mp4", WRITE)));
    order.putParcelable("input", open("made.mp4", READ));
    make(where, place, "join into MP4 with faststart", "mp4", order);
    make(where, place, "sound into MP3", "mp3", strict(order(convert("-fd {0} -i fd:", "-c:a libmp3lame -f mp3 -fd {1} fd:"), open("sound.m4a", READ), open("made.mp3", WRITE))));
    test(where, place, "the tries", strict(order(new String[] {"probe", new File(files, "secret.txt").getPath(), files.getPath(), getCacheDir().getPath(),
      "" + getExternalFilesDir(null), getApplicationInfo().nativeLibraryDir, "" + android.os.Process.myPid(), "8765", "become"})));
  }

  private interface Timed {
    void run() throws Exception;
  }

  private double[] ten(String what, Timed timed) throws Exception {
    double[] all = new double[10];
    timed.run();
    for (int i = 0; i < all.length; i++) {
      long began = System.nanoTime();
      timed.run();
      all[i] = (System.nanoTime() - began) / 1e6;
    }
    StringBuilder text = new StringBuilder();
    for (double one : all) text.append(String.format("%.0f ", one));
    Arrays.sort(all);
    say("time", String.format("%-52s median %.1f, least %.1f, most %.1f ms: %s", what, (all[4] + all[5]) / 2, all[0], all[9], text));
    return all;
  }

  private void check(Bundle answer) {
    if (answer.getLong("code") != 0) throw new IllegalStateException(show(answer));
  }

  private void times(Place app, Place room) throws Exception {
    say("time", "======== ten starts of FFprobe that read end.mp4, after one that does not count");
    String[] look = probe("-fd {0} -i fd:");
    for (int round = 1; round <= 2; round++) {
      ten(round + ". in the app, by its name", () -> check(app.send(order(probe("-i " + new File(files, "end.mp4").getPath())))));
      ten(round + ". in the app, open file", () -> check(app.send(order(look, open("end.mp4", READ)))));
      ten(round + ". in a room that is open", () -> check(room.send(order(look, open("end.mp4", READ)))));
      ten(round + ". in a new room each time", () -> {
        try (Visit visit = new Visit("new" + turn++)) {
          check(visit.send(order(look, open("end.mp4", READ))));
        }
      });
      ten(round + ". only opening a new room", () -> {
        try (Visit visit = new Visit("new" + turn++)) {
          visit.door.get(30, TimeUnit.SECONDS);
        }
      });
    }
  }

  /** Whether a program that still runs ends together with its room. */
  private void ending() throws Exception {
    say("room", "======== closing the room while a program waits");
    ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
    Visit visit = new Visit("last");
    visit.door.get(30, TimeUnit.SECONDS);
    Bundle order = order(probe("-f mpegts -i pipe:{0}"), pipe[0]);
    new Thread(() -> {
      try {
        say("room", "the waiting program: " + show(visit.send(order)));
      } catch (Exception error) {
        say("room", "the waiting program: " + error);
      }
    }).start();
    Thread.sleep(3000);
    pipe[0].close();
    try {
      Os.write(pipe[1].getFileDescriptor(), new byte[188], 0, 188);
      say("room", "before closing: the program listens");
    } catch (Exception error) {
      say("room", "before closing: " + error);
    }
    visit.close();
    long began = System.nanoTime();
    while (System.nanoTime() - began < 20e9) {
      Thread.sleep(50);
      try {
        Os.write(pipe[1].getFileDescriptor(), new byte[1], 0, 1);
      } catch (android.system.ErrnoException error) {
        say("room", String.format("the program was gone %.0f ms after closing: %s", (System.nanoTime() - began) / 1e6, error));
        return;
      }
    }
    say("room", "the program still listens 20 seconds after closing");
  }
}
