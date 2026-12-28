package com.qpet.mobile;

/** Local notifications can run without a WebView. Keep the six app locales
 * available offline and treat the player's nickname as literal text. */
final class CareWords {
    private static final String[][] COPY = {
        {"小伙伴","伙伴照顾","小窝清洁","小窝来信","小窝里有件事需要你看看。",
            "{0}守在小碗旁边，想吃点东西、喝点水了。","{0}看了看水碗，想喝点水了。",
            "{0}饿啦，想等你一起开饭。","{0}的小窝该打扫一下啦。","{0}有点不舒服，回小窝看看吧。"},
        {"Your pet","Pet care","Cleaning","A note from home","Something at home needs your attention.",
            "{0} is by the bowls, ready for food and water.","{0} is getting thirsty. Time for fresh water!",
            "{0} is hungry and waiting for mealtime.","Time to tidy up for {0}.","{0} isn’t feeling well. Come and check in."},
        {"うちの子","お世話","お掃除","おうち便り","おうちをのぞいてみてね。",
            "{0}が器のそばでごはんとお水を待ってるよ。","{0}がのどを渇かせたみたい。お水をあげよう。",
            "{0}がおなかをすかせて待ってるよ。","{0}のおうちをお掃除しよう。","{0}の具合がよくないみたい。様子を見にきてね。"},
        {"반려동물","반려동물 돌봄","청소","보금자리 소식","보금자리를 확인해 주세요.",
            "{0}, 밥그릇 앞에서 밥과 물을 기다리고 있어요.","{0}, 목이 마른가 봐요. 물을 채워 주세요.",
            "{0}, 배가 고파서 밥을 기다리고 있어요.","{0}, 보금자리를 청소할 시간이에요.","{0}, 몸이 안 좋은가 봐요. 상태를 살펴 주세요."},
        {"Tu mascota","Cuidados","Limpieza","Noticias de casa","Hay algo en casa que necesita tu atención.",
            "{0} te espera junto a los cuencos. Tiene hambre y sed.","{0} tiene sed. ¿Le pones agua fresca?",
            "{0} tiene hambre y te espera para comer.","Es hora de limpiar la casa de {0}.","{0} no se encuentra bien. Ve a ver cómo está."},
        {"Ton compagnon","Soins","Ménage","Nouvelles de la maison","Il y a quelque chose à vérifier à la maison.",
            "{0} a faim et soif et t’attend près des gamelles.","{0} a soif. Un peu d’eau fraîche ?",
            "{0} a faim et t’attend pour manger.","Il est temps de nettoyer le coin de {0}.","{0} ne se sent pas bien. Viens voir comment ça va."}
    };
    private final String[] row;
    CareWords(String language) {
        switch(language) {
            case "en-US": row=COPY[1];break;
            case "ja-JP": row=COPY[2];break;
            case "ko-KR": row=COPY[3];break;
            case "es-ES": row=COPY[4];break;
            case "fr-FR": row=COPY[5];break;
            default: row=COPY[0];
        }
    }
    String nickname(){return row[0];}
    String channel(boolean cleaning){return row[cleaning?2:1];}
    String title(){return "QPet · "+row[3];}
    String hidden(){return row[4];}
    String message(String name,String kind,boolean both){
        int slot=both?5:"water".equals(kind)?6:"feed".equals(kind)?7:"scoop".equals(kind)?8:9;
        return row[slot].replace("{0}",name);
    }
}
