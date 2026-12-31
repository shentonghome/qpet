package com.qpet.mobile;

import org.json.JSONObject;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

/** Meal and water times offer an optional check-in at the pet's usual pace.
 * Offline needs stay paused. Only a saved mess or illness can trigger those alerts. */
final class CareSchedule {
    static final long MINUTE=60000, HOUR=60*MINUTE, NONE=Long.MAX_VALUE;
    final String breed, name, family;
    final long feed,water,scoop,heal;
    final JSONObject prefs;
    final CareWords words;
    final long seenAt;

    CareSchedule(String snapshot) throws Exception{
        JSONObject room=new JSONObject(snapshot);
        if(room.getInt("version")!=1)throw new IllegalArgumentException();
        JSONObject s=room.getJSONObject("state"), stats=s.getJSONObject("stats");
        if(s.optInt("version",1)>2)throw new IllegalArgumentException();
        JSONObject pet=s.getJSONObject("pet"), life=s.getJSONObject("life");
        breed=pet.getString("breed");
        family=breed+"."+life.getLong("met")+".";
        JSONObject p=room.getJSONObject("config").optJSONObject("experience");
        prefs=p==null?new JSONObject():p;
        words=new CareWords(prefs.optString("language","zh-CN"));
        name=pet.optString("name",words.nickname());
        long tick=s.getLong("lastTick");
        boolean sleeping=s.optBoolean("sleeping");
        JSONObject reminders=s.optJSONObject("reminders");
        if(reminders==null)reminders=new JSONObject();
        seenAt=Math.max(s.optLong("needSpeakAt"),Math.max(reminders.optLong("lastMealAskAt"),reminders.optLong("lastDrinkAskAt")));
        feed=low(tick,stats.getDouble("fullness"),sleeping?1.65:3.0);
        water=low(tick,stats.getDouble("hydration"),sleeping?2.925:4.5);
        JSONObject poop=s.optJSONObject("poop");
        scoop=poop!=null&&poop.optBoolean("has")&&poop.optLong("at")>0?poop.optLong("at")+50*MINUTE:NONE;
        heal=s.optBoolean("sick")?tick:NONE;
    }
    private static long low(long tick,double amount,double rate){
        double hours=Math.max(0,(Math.min(100,Math.max(0,amount))-29)/rate);
        return hours>36?NONE:tick+(long)(hours*HOUR);
    }

    long when(String kind){
        switch(kind){
            case "water":return water;
            case "feed":return feed;
            case "heal":return heal;
            case "scoop":return scoop;
            default:return NONE;
        }
    }

    String message(String id,boolean both){
        return words.message(name,id,both);
    }

    long afterQuiet(long time,ZoneId zone){
        if(time==NONE||!prefs.optBoolean("quietNight",true))return time;
        LocalTime start,end;
        try{
            start=LocalTime.parse(prefs.optString("quietStart","22:00"));
            end=LocalTime.parse(prefs.optString("quietEnd","08:00"));
        }catch(Exception badTime){start=LocalTime.of(22,0);end=LocalTime.of(8,0);}
        if(start.equals(end))return NONE;
        ZonedDateTime day=Instant.ofEpochMilli(time).atZone(zone);
        LocalTime t=day.toLocalTime();
        boolean after=!t.isBefore(start),before=t.isBefore(end);
        if(start.isBefore(end)?after&&before:after||before){
            if(!before)day=day.plusDays(1);
            return day.with(end).toInstant().toEpochMilli();
        }
        return time;
    }
}
