import com.scp.app.Keys; import java.io.*; import java.nio.file.*;
public class K { public static void main(String[] a) throws Exception {
  File d=new File("build/ktest"); 
  Keys k=Keys.load(d); System.out.println("fp="+k.fingerprint()+" id="+k.shortId());
  Keys k2=Keys.load(d); System.out.println("same after reload: "+k2.fingerprint().equals(k.fingerprint()));
  byte[] enc=k.exportEncrypted("gizli123".toCharArray());
  try { Keys.importEncrypted(new File("build/ktest2"), new ByteArrayInputStream(enc), "yanlis".toCharArray()); System.out.println("BAD: wrong pw accepted"); }
  catch(IOException e){ System.out.println("wrong pw -> "+e.getMessage()); }
  Keys k3=Keys.importEncrypted(new File("build/ktest2"), new ByteArrayInputStream(enc), "gizli123".toCharArray());
  System.out.println("restored same: "+k3.fingerprint().equals(k.fingerprint()));
}}
