package com.qpet.mobile;

/** Local notifications can run without a WebView. Keep the six app locales
 * available offline and treat the player's nickname as literal text. */
final class CareWords {
    private static final String[][] COPY = {
        {"小伙伴","伙伴照顾","小窝清洁","小窝来信","小窝里有件事需要你看看。",
            "有空给{0}添点粮、换碗水吧。","要给{0}换一碗清水吗？",
            "要陪{0}吃点东西吗？","{0}的小窝该打扫一下啦。","{0}有点不舒服，回小窝看看吧。"},
        {"Your pet","Pet care","Cleaning","A note from home","Something at home needs your attention.",
            "Time for a snack and fresh water with {0}?","Fresh water for {0}?",
            "How about a snack with {0}?","Time to tidy up for {0}.","{0} isn’t feeling well. Come and check in."},
        {"うちの子","お世話","お掃除","おうち便り","おうちをのぞいてみてね。",
            "{0}にごはんと新しいお水を用意しようか。","{0}のお水を替えてあげようか。",
            "{0}と一緒にごはんにしようか。","{0}のおうちをお掃除しよう。","{0}の具合がよくないみたい。様子を見にきてね。"},
        {"반려동물","반려동물 돌봄","청소","보금자리 소식","보금자리를 확인해 주세요.",
            "{0}에게 밥과 신선한 물을 챙겨 줄까요?","{0}에게 깨끗한 물을 줄까요?",
            "{0}에게 간식을 줄까요?","{0}, 보금자리를 청소할 시간이에요.","{0}, 몸이 안 좋은가 봐요. 상태를 살펴 주세요."},
        {"Tu mascota","Cuidados","Limpieza","Noticias de casa","Hay algo en casa que necesita tu atención.",
            "¿Le sirves comida y agua fresca a {0}?","¿Le cambias el agua a {0}?",
            "¿Te apetece darle algo de comer a {0}?","Es hora de limpiar la casa de {0}.","{0} no se encuentra bien. Ve a ver cómo está."},
        {"Ton compagnon","Soins","Ménage","Nouvelles de la maison","Il y a quelque chose à vérifier à la maison.",
            "Un peu à manger et de l’eau fraîche pour {0} ?","Un peu d’eau fraîche pour {0} ?",
            "Une petite pause gourmande avec {0} ?","Il est temps de nettoyer le coin de {0}.","{0} ne se sent pas bien. Viens voir comment ça va."}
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
