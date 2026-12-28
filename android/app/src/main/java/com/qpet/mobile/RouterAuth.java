package com.qpet.mobile;

import android.net.Uri;
import org.json.JSONObject;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.function.Consumer;

/** One browser approval, scoped to this process. Never put the verifier in a URL. */
final class RouterAuth {
    private static final String EXCHANGE="https://openrouter.ai/api/v1/auth/keys";
    private final SecureRandom random=new SecureRandom();
    private final String verifier=randomToken(), state=randomToken(), route="/qpet/"+randomToken();
    private volatile ServerSocket listener;
    private volatile boolean canceled;

    private static String encode(byte[] input) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(input);
    }
    private String randomToken() {
        byte[] value=new byte[32];
        random.nextBytes(value);
        return encode(value);
    }
    void cancel() {
        canceled=true;
        ServerSocket s=listener;
        if(s!=null)try{s.close();}catch(IOException ignored){}
    }

    Uri authUrl(int port) throws Exception {
        String challenge=encode(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        return Uri.parse("https://openrouter.ai/auth").buildUpon()
            .appendQueryParameter("callback_url","http://localhost:"+port+route)
            .appendQueryParameter("state",state).appendQueryParameter("key_label","QPet")
            .appendQueryParameter("code_challenge",challenge)
            .appendQueryParameter("code_challenge_method","S256").build();
    }
    String code(Uri url) {
        if(!route.equals(url.getPath())||!url.isRelative()||url.getAuthority()!=null)return null;
        String authCode=url.getQueryParameter("code");
        if(authCode==null&&url.getQueryParameter("error")!=null)return "";
        if(!state.equals(url.getQueryParameter("state"))||authCode==null||authCode.isEmpty()||authCode.length()>2048)
            return null;
        return authCode;
    }
    private String receive(Socket client,int port,String language) throws IOException {
        client.setSoTimeout(1500);
        BufferedInputStream stream=new BufferedInputStream(client.getInputStream());
        StringBuilder header=new StringBuilder();
        long deadline=System.nanoTime()+2000000000L;
        while(header.length()<12288 && System.nanoTime()<deadline){
            int ch=stream.read();
            if(ch<0)return null;
            header.append((char)ch);
            int n=header.length();
            if(n<4 || ch!='\n'||!header.substring(n-4).equals("\r\n\r\n"))continue;
            String[] rows=header.toString().split("\r\n");
            if(rows.length==0)return null;
            String[] first=rows[0].split(" ");
            boolean host=false;
            for(String row:rows)if(row.equalsIgnoreCase("Host: localhost:"+port))host=true;
            String authCode=host&&first.length==3&&"GET".equals(first[0])?code(Uri.parse(first[1])):null;
            String message="Return to QPet to check your connection.";
            switch(language){
                case "zh":message="请返回 QPet 查看连接结果。";break;
                case "ko":message="QPet으로 돌아가 연결 결과를 확인하세요.";break;
                case "ja":message="QPet に戻って接続結果を確認してください。";break;
                case "es":message="Vuelve a QPet para comprobar la conexión.";break;
                case "fr":message="Revenez dans QPet pour vérifier la connexion.";break;
            }
            String reply="HTTP/1.1 "+(authCode==null?"400 Bad Request":"200 OK")+
                "\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer"+
                "\r\nContent-Security-Policy: default-src 'none'\r\nConnection: close\r\n\r\n"+(authCode==null?"QPet":message);
            client.getOutputStream().write(reply.getBytes(StandardCharsets.UTF_8));
            return authCode;
        }
        return null;
    }

    String connect(Consumer<Uri> open,String language) {
        try{
            long until=System.nanoTime()+210000000000L;
            String authCode=null;
            try(ServerSocket server=new ServerSocket(0,4,InetAddress.getByName("127.0.0.1"))){
                listener=server;
                if(canceled)return null;
                server.setSoTimeout(1000);
                open.accept(authUrl(server.getLocalPort()));
                while(!canceled && authCode==null && System.nanoTime()<until){
                    try(Socket connection=server.accept()){
                        authCode=receive(connection,server.getLocalPort(),language);
                    }catch(SocketTimeoutException timeout){ /* check cancellation and deadline */ }
                    catch(IOException disconnected){if(server.isClosed())return null;}
                    catch(IllegalArgumentException|UnsupportedOperationException invalid){ /* ignore malformed callbacks */ }
                }
            }
            if(canceled||authCode==null||authCode.isEmpty())return null;
            JSONObject body=new JSONObject().put("code",authCode).put("code_verifier",verifier)
                .put("code_challenge_method","S256");
            JSONObject result=ModelGateway.post(new URI(EXCHANGE),"",body.toString().getBytes(StandardCharsets.UTF_8));
            String key=result.optString("key");
            return !canceled&&key.matches("[!-~]{8,4096}")?key:null;
        }catch(Exception ignored){return null;}
        finally{listener=null;}
    }
}
