package com.qpet.mobile;

import android.app.Application;

/** Exactly one care timeline per Android application process. */
public final class CompanionApp extends Application {
    PetSession session;

    @Override public void onCreate() {
        super.onCreate();
        session = new PetSession(this);
    }
}
