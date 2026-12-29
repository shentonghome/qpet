package com.qpet.mobile;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

/** Only reachable by the explicit, app-private PackageInstaller callback. */
public final class UpdateResult extends BroadcastReceiver {
    @Override public void onReceive(Context app,Intent intent){
        if(!(app.getPackageName()+".UPDATE_RESULT").equals(intent.getAction()))return;
        int code=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        if(code==PackageInstaller.STATUS_SUCCESS)return;
        if(code==PackageInstaller.STATUS_PENDING_USER_ACTION){
            Intent confirm=intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if(confirm!=null){
                try{
                    app.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    return;
                }catch(RuntimeException ignored){ /* let the user retry */ }
            }
        }
        String reason=code==PackageInstaller.STATUS_FAILURE_ABORTED?"CANCELLED_INSTALL":
            code==PackageInstaller.STATUS_FAILURE_STORAGE?"SPACE":
            code==PackageInstaller.STATUS_FAILURE_BLOCKED?"DENIED":"INSTALL";
        PetSession.get(app).transfer.installResult(reason);
        android.util.Log.i("QPet","Update installer status "+code);
        Toast.makeText(app,R.string.update_not_installed,Toast.LENGTH_SHORT).show();
    }
}
