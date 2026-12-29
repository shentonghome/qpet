package com.qpet.mobile;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.security.MessageDigest;

/** QPD1 only copies bytes from the installed APK and literal bytes in the patch.
 * The authenticated, complete APK digest is always the authority. */
final class UpdateDelta {
    private UpdateDelta(){}
    interface Check { void run() throws IOException; }
    static String hash(File file,Check check) throws Exception {
        MessageDigest sha=MessageDigest.getInstance("SHA-256");
        byte[] block=new byte[131072];
        try(FileInputStream in=new FileInputStream(file)){
            for(int n;(n=in.read(block))!=-1;){
                check.run();
                sha.update(block,0,n);
            }
        }
        return ReleaseClient.hex(sha.digest());
    }
    private static void require(boolean valid) throws IOException {
        if(!valid)throw new IOException("VERIFY");
    }
    static void apply(File source,File patch,File target,int size,String digest,Check check) throws Exception {
        try(DataInputStream in=new DataInputStream(new FileInputStream(patch));
            RandomAccessFile old=new RandomAccessFile(source,"r")){
            require(in.readInt()==0x51504431&&in.readInt()==size&&in.readInt()==old.length());
            byte[] id=new byte[32];
            in.readFully(id);
            require(ReleaseClient.hex(id).equals(hash(source,check)));
            in.readFully(id);
            require(ReleaseClient.hex(id).equals(digest));
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            byte[] block=new byte[131072];
            try(FileOutputStream out=new FileOutputStream(target)){
                int written=0,count=0;
                while(written<size){
                    check.run();
                    int start=in.readInt(),length=in.readInt();
                    require(++count<=65536&&length>0&&length<=size-written);
                    if(start!=-1){
                        require(start>=0&&start+(long)length<=old.length());
                        old.seek(start);
                    }
                    while(length>0){
                        check.run();
                        int n=Math.min(length,block.length);
                        if(start==-1)in.readFully(block,0,n);
                        else old.readFully(block,0,n);
                        out.write(block,0,n);
                        sha.update(block,0,n);
                        written+=n;
                        length-=n;
                    }
                }
                require(in.read()==-1&&digest.equals(ReleaseClient.hex(sha.digest())));
                out.getFD().sync();
            }
        }
    }
}
