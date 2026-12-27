package com.qpet.mobile;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONObject;

/** Metadata only. Never persist provider payloads, prompts or their replies. */
final class ModelUsage extends SQLiteOpenHelper {
    private static final long WEEK=7L*86400000;
    private boolean unsaved;

    ModelUsage(Context context){super(context,"mind-counts.db",null,1);}
    @Override public void onCreate(SQLiteDatabase db){
        db.execSQL("CREATE TABLE calls(stamp INTEGER, data TEXT)");
        db.execSQL("CREATE INDEX by_stamp ON calls(stamp)");
    }
    @Override public void onUpgrade(SQLiteDatabase db,int was,int to){}

    private static Long count(JSONObject value,String name) {
        if(value==null||!(value.opt(name) instanceof Number))return null;
        long n=value.optLong(name,-1);
        if(n<0||n>9007199254740991L||n!=value.optDouble(name))return null;
        return n;
    }
    private static Long first(Long one, Long two){return one==null?two:one;}
    // Records are occasional and both entry points run on worker threads.
    // Close the helper after each operation: an all-day overlay should not
    // keep the SQLite page cache or open file handles while the UI is idle.
    // SQLiteOpenHelper reopens on the next call, after releasing this lock.
    synchronized void record(long at,JSONObject cfg,String kind,JSONObject u) {
        try {
            JSONObject row=new JSONObject().put("at",at).put("model",cfg.getString("model")).put("kind",kind)
                    .put("limit",cfg.optInt("contextSize",8192));
            if(u!=null) {
                Long input=first(count(u,"prompt_tokens"),count(u,"input_tokens"));
                Long output=first(count(u,"completion_tokens"),count(u,"output_tokens"));
                Long total=count(u,"total_tokens");
                if(total==null&&input!=null&&output!=null)total=input+output;
                Long cached=first(count(u.optJSONObject("prompt_tokens_details"),"cached_tokens"),
                    first(count(u.optJSONObject("input_tokens_details"),"cached_tokens"),count(u,"prompt_cache_hit_tokens")));
                row.put("input",input).put("output",output).put("total",total);
                if(input!=null&&cached!=null&&cached<=input)row.put("cached",cached);
            }
            SQLiteDatabase db=getWritableDatabase();
            db.delete("calls","stamp<=?",new String[]{String.valueOf(at-WEEK)});
            db.execSQL("INSERT INTO calls VALUES(?,?)",new Object[]{at,row.toString()});
        }catch(Exception ignored){unsaved=true;}
        finally{close();}
    }

    synchronized JSONObject read(){
        JSONObject report=new JSONObject();
        JSONArray rows=new JSONArray();
        try {
            SQLiteDatabase db=getWritableDatabase();
            db.delete("calls","stamp<=?",new String[]{String.valueOf(System.currentTimeMillis()-WEEK)});
            try(Cursor c=db.rawQuery("SELECT data FROM calls ORDER BY stamp",null)){
                while(c.moveToNext())rows.put(new JSONObject(c.getString(0)));
            }
            return report.put("rows",rows).put("unsaved",unsaved);
        }catch(Exception ignored){return null;}
        finally{close();}
    }
}
