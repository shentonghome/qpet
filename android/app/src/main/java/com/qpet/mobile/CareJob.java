package com.qpet.mobile;

import android.app.job.JobParameters;
import android.app.job.JobService;

public final class CareJob extends JobService {
    @Override public boolean onStartJob(JobParameters params){
        // No network or WebView. Complete the check within the job lifetime.
        PetSession.get(this).checkCare(params.getJobId());
        return false;
    }
    @Override public boolean onStopJob(JobParameters params){return false;}
}
