package app.grabmux.trial;

import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;

/** Runs in a process of its own without rights (android:isolatedProcess). */
public final class Room extends Service {
  @Override
  public IBinder onBind(Intent intent) {
    return new Binder() {
      @Override
      protected boolean onTransact(int code, Parcel data, Parcel reply, int flags) {
        Bundle answer = Work.handle(Room.this, data.readBundle(Room.class.getClassLoader()));
        reply.writeBundle(answer);
        return true;
      }
    };
  }
}
