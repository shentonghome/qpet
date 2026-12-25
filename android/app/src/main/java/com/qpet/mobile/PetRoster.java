package com.qpet.mobile;

import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The WebView can outlive its host. A stale write must never undo an adoption. */
final class PetRoster {
    final Set<String> pets = new HashSet<>();
    private final JSONArray slots;

    PetRoster(JSONObject room) throws JSONException {
        String first=room.getJSONObject("state").getJSONObject("pet").getString("breed");
        if(first.isEmpty())throw new JSONException("Empty pet");
        pets.add(first);
        if(room.has("companions")&&!room.isNull("companions")) {
            JSONObject others=room.getJSONObject("companions");
            for(Iterator<String> keys=others.keys();keys.hasNext();) {
                String id=keys.next();
                if(id.isEmpty()||!pets.add(id)||!id.equals(others.getJSONObject(id)
                    .getJSONObject("petState").getJSONObject("pet").getString("breed")))
                    throw new JSONException("Invalid companion");
            }
        }
        // Before version 0.6 homes had no slot ledger. Keep every partner.
        slots=room.has("keeper") ? room.getJSONObject("keeper").getJSONArray("slots") : null;
        if(slots!=null) {
            Set<String> bound=new HashSet<>();
            for(int i=0;i<slots.length();i++)if(!slots.isNull(i)&&!bound.add(slots.getString(i)))
                throw new JSONException("Duplicate slot");
            if(!bound.equals(pets))throw new JSONException("Incomplete roster");
        }
    }

    boolean keeps(PetRoster old) {
        if(!pets.containsAll(old.pets))return false;
        if(old.slots==null)return true;
        if(slots==null)return false;
        for(int i=0;i<old.slots.length();i++)if(!old.slots.isNull(i)&&
                !old.slots.optString(i).equals(slots.optString(i)))return false;
        return true;
    }
}
