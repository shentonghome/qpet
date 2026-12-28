package com.qpet.mobile;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.job.JobScheduler;
import android.content.Context;
import java.time.Instant;
import java.time.ZoneId;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import static com.qpet.mobile.CareSchedule.*;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,35})
public final class CareAlertsTest {
    private static JSONObject state(long now) throws Exception {
        return new JSONObject().put("version",1).put("config",new JSONObject().put("experience",
            new JSONObject().put("quietNight",false))).put("state",new JSONObject()
              .put("pet",new JSONObject().put("breed","siamese").put("name","图图"))
              .put("stats",new JSONObject().put("fullness",23).put("hydration",19))
              .put("lastTick",now).put("life",new JSONObject().put("met",12)));
    }
    @Test public void alertsUseTheSavedLanguageAndAnOpaqueName() throws Exception{
        String name="开心 $& 100%";
        JSONObject home=state(1712345678901L);
        home.getJSONObject("state").getJSONObject("pet").put("name",name);
        java.util.Set<String> titles=new java.util.HashSet<>();
        for(String code:new String[]{"zh-CN","en-US","ja-JP","ko-KR","es-ES","fr-FR"}){
            home.getJSONObject("config").getJSONObject("experience").put("language",code);
            CareSchedule data=new CareSchedule(home.toString());
            assertTrue(titles.add(data.words.title()));
            assertNotEquals(data.words.channel(true),data.words.channel(false));
            assertFalse(data.words.hidden().contains(name));
            for(String kind:new String[]{"water","feed","scoop","heal"}){
                assertTrue(data.message(kind,false).contains(name));
                assertTrue(data.message(kind,true).contains(name));
            }
        }
    }
    @Test public void localTimeQuietHoursAndNoPhantomCare() throws Exception{
        long now=Instant.parse("2026-12-25T15:35:00Z").toEpochMilli();
        JSONObject home=state(now);
        home.getJSONObject("config").getJSONObject("experience").put("quietNight",true);
        CareSchedule data=new CareSchedule(home.toString());
        assertEquals(Instant.parse("2026-12-26T00:00:00Z").toEpochMilli(),
            data.afterQuiet(now,ZoneId.of("Asia/Shanghai")));
        assertEquals(now,data.afterQuiet(now,ZoneId.of("UTC")));
        assertEquals(NONE,data.heal);
        assertEquals(NONE,data.scoop);
        JSONObject stats=home.getJSONObject("state").getJSONObject("stats");
        stats.put("fullness",35).put("hydration",38);
        CareSchedule fed=new CareSchedule(home.toString());
        assertEquals(now+2*HOUR,fed.water);
        assertEquals(now+2*HOUR,fed.feed);
        home.getJSONObject("state").put("sleeping",true);
        assertTrue(new CareSchedule(home.toString()).water>fed.water);
    }

    @Test public void consentMergeLimitAndForegroundCancellation() throws Exception {
        Context app=RuntimeEnvironment.getApplication();
        CareAlerts care=new CareAlerts(app);
        NotificationManager notes=app.getSystemService(NotificationManager.class);
        JobScheduler jobs=app.getSystemService(JobScheduler.class);
        // foreground() compares the snapshot with real time. Keep the simulated
        // workday in the past even when this test runs before 10 am.
        long now=Instant.now().atZone(ZoneId.systemDefault()).minusDays(2).withHour(10).toInstant().toEpochMilli();
        JSONObject room=state(now);
        care.background(room.toString(),false);
        assertNull(jobs.getPendingJob(CareAlerts.JOB));
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions("android.permission.POST_NOTIFICATIONS");
        String all="{\"water\":true,\"feed\":true,\"scoop\":true,\"heal\":true}";
        assertTrue(care.configure(all).getBoolean("water"));
        care.background(room.toString(),true);
        care.check(room.toString(),now,true);
        assertNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
        care.background(room.toString(),false);
        assertNotNull(jobs.getPendingJob(CareAlerts.JOB));
        care.check(room.toString(),now,true);
        Notification n=shadowOf(notes).getNotification(CareAlerts.NOTE);
        assertNotNull(n);
        assertTrue(n.extras.getString(Notification.EXTRA_TEXT).contains("吃点东西、喝点水"));
        assertFalse(n.publicVersion.extras.getString(Notification.EXTRA_TEXT).contains("图图"));
        care.foreground(room.toString());
        assertNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
        assertNull(jobs.getPendingJob(CareAlerts.JOB));
        care.check(room.toString(),now+4*HOUR,true);
        assertNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
        room.getJSONObject("state").put("sick",true);
        care.check(room.toString(),now+5*HOUR,true);
        assertTrue(shadowOf(notes).getNotification(CareAlerts.NOTE).extras.getString(Notification.EXTRA_TEXT).contains("不舒服"));
        care.foreground(room.toString());
        room.getJSONObject("state").put("poop",new JSONObject().put("has",true).put("at",now));
        care.check(room.toString(),now+9*HOUR,true);
        assertNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
        care.check(room.toString(),now+25*HOUR,true);
        assertNotNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
        care.configure("{\"water\":false,\"feed\":false,\"scoop\":false,\"heal\":false}");
        assertNull(shadowOf(notes).getNotification(CareAlerts.NOTE));
    }
}
