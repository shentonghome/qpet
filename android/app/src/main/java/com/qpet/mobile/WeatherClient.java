package com.qpet.mobile;

import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Two fixed HTTPS origins. The local WebView cannot make network requests. */
final class WeatherClient {
    interface Transport {
        JSONObject get(String url) throws IOException, JSONException;
    }

    static JSONObject coarse(double lat, double lon) throws JSONException {
        if (!Double.isFinite(lat) || !Double.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180)
            throw new JSONException("Invalid point");
        return new JSONObject().put("lat", Math.round(lat*10)/10.0).put("lon", Math.round(lon*10)/10.0);
    }

    static JSONObject query(String query, Transport transport) throws IOException, JSONException {
        JSONObject opts = new JSONObject(query);
        JSONObject point;
        if (!opts.isNull("lat") || !opts.isNull("lon")) {
            point = coarse(opts.getDouble("lat"), opts.getDouble("lon"));
        } else {
            String city = opts.optString("city", "").trim();
            if (city.isEmpty() || city.length()>60) throw new JSONException("Missing city");
            JSONObject places = transport.get("https://geocoding-api.open-meteo.com/v1/search?count=1"
                    + "&language=zh&format=json&name=" + Uri.encode(city));
            JSONArray results = places.getJSONArray("results");
            JSONObject best = results.getJSONObject(0);
            point = coarse(best.getDouble("latitude"), best.getDouble("longitude"));
        }
        String url = "https://api.open-meteo.com/v1/forecast?latitude=" + point.getDouble("lat")
                + "&longitude=" + point.getDouble("lon")
                + "&current=temperature_2m,relative_humidity_2m,weather_code,is_day,cloud_cover,rain,showers,snowfall"
                + ",wind_speed_10m,wind_direction_10m,wind_gusts_10m"
                + "&timezone=auto&past_days=1&forecast_days=1"
                + "&daily=weather_code,temperature_2m_min,temperature_2m_max,"
                + "precipitation_probability_max,wind_speed_10m_max&hourly=precipitation_probability,snow_depth";
        JSONObject result = transport.get(url);
        JSONObject out = new JSONObject();
        for (String key : new String[] {"current","daily","hourly"}) {
            if (result.optJSONObject(key)!=null) out.put(key, result.getJSONObject(key));
        }
        if (result.has("utc_offset_seconds")) out.put("utc_offset_seconds",result.optInt("utc_offset_seconds"));
        if (!out.has("current")) throw new JSONException("Empty weather");
        return out;
    }

    static JSONObject get(String address) throws IOException, JSONException {
        HttpsURLConnection conn = (HttpsURLConnection)new URL(address).openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(6000);
            conn.setUseCaches(false);
            conn.setRequestProperty("Accept","application/json");
            if (conn.getResponseCode()!=200) throw new IOException("Weather unavailable");
            try (InputStream in = conn.getInputStream();
                    ByteArrayOutputStream body = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[4096];
                for (int n; (n=in.read(chunk))!=-1;) {
                    if (body.size()+n>131072) throw new IOException("Weather response too large");
                    body.write(chunk,0,n);
                }
                return new JSONObject(new String(body.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally { conn.disconnect(); }
    }
}
