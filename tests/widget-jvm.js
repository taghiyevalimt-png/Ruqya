// 19.12 (c10): the Android widgets' drawing code (AgendaDraw, MonthWidget) compiled on the desktop JVM against minimal
// stubs of android.* and of Android's org.json (same opt* conversions), so a test can feed it the very data the web app
// hands over and read back what would be drawn (texts, chips, colours, bitmap size). Needs javac/java; build() returns
// null without them. Canvas records: TEXT text x y #rrggbb alpha size width align · RECT l t r b #rrggbb alpha · BITMAP w h.
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const STUBS = {
"android/graphics/Bitmap.java":`package android.graphics;
public class Bitmap{public enum Config{ARGB_8888}public final int w,h;Bitmap(int w,int h){this.w=w;this.h=h;}
public static Bitmap createBitmap(int w,int h,Config c){if(w<=0||h<=0)throw new IllegalArgumentException("size");Canvas.LOG.add("BITMAP\\t"+w+"\\t"+h);return new Bitmap(w,h);}
public int getWidth(){return w;}public int getHeight(){return h;}}`,
"android/graphics/Canvas.java":`package android.graphics;
public class Canvas{public static final java.util.List<String> LOG=new java.util.ArrayList<>();public Canvas(Bitmap b){}
static String c(Paint p){return String.format("#%06x",p.color&0xFFFFFF)+"\\t"+p.alpha;}
public void drawText(String s,float x,float y,Paint p){LOG.add("TEXT\\t"+s.replace("\\t"," ")+"\\t"+x+"\\t"+y+"\\t"+c(p)+"\\t"+p.size+"\\t"+p.measureText(s)+"\\t"+p.align);}
public void drawRoundRect(RectF r,float a,float b,Paint p){LOG.add("RECT\\t"+r.left+"\\t"+r.top+"\\t"+r.right+"\\t"+r.bottom+"\\t"+c(p));}
public void drawLine(float a,float b,float c2,float d,Paint p){}
public void drawCircle(float a,float b,float r,Paint p){LOG.add("CIRCLE\\t"+a+"\\t"+b);}}`,
"android/graphics/Color.java":`package android.graphics;
public class Color{public static final int WHITE=0xFFFFFFFF;public static int parseColor(String s){if(!s.matches("#[0-9a-fA-F]{6}"))throw new IllegalArgumentException("Unknown color");return 0xFF000000|Integer.parseInt(s.substring(1),16);}}`,
"android/graphics/Paint.java":`package android.graphics;
public class Paint{public static final int ANTI_ALIAS_FLAG=1;public enum Align{LEFT,CENTER,RIGHT}
int color=0xFF000000,alpha=255;float size=12;Align align=Align.LEFT;public Paint(int f){}
public void setColor(int c){color=c;alpha=(c>>>24)&0xFF;}public void setAlpha(int a){alpha=a;}public void setTextSize(float s){size=s;}public float getTextSize(){return size;}
public void setTextAlign(Align a){align=a;}public void setTypeface(Typeface t){}public void setStrokeWidth(float w){}
public float measureText(String s){return s.length()*size*0.55f;}
public int breakText(String s,boolean f,float max,float[] m){int n=(int)Math.floor(max/(size*0.55f));return Math.max(0,Math.min(n,s.length()));}}`,
"android/graphics/RectF.java":`package android.graphics;
public class RectF{public float left,top,right,bottom;public RectF(float l,float t,float r,float b){left=l;top=t;right=r;bottom=b;}public float width(){return right-left;}}`,
"android/graphics/Typeface.java":`package android.graphics;
public class Typeface{public static final int BOLD=1;public static final Typeface DEFAULT=new Typeface();public static Typeface create(Typeface t,int s){return t;}}`,
"android/content/Context.java":`package android.content;
public abstract class Context{public abstract SharedPreferences getSharedPreferences(String n,int m);public abstract java.io.File getFilesDir();public abstract android.content.res.Resources getResources();public abstract String getPackageName();}`,
"android/content/res/Resources.java":`package android.content.res;
public class Resources{public android.util.DisplayMetrics getDisplayMetrics(){return new android.util.DisplayMetrics();}public int getIdentifier(String a,String b,String c){return 0;}}`,
"android/util/DisplayMetrics.java":`package android.util;public class DisplayMetrics{public float density=1;public int widthPixels,heightPixels;}`,
"android/util/Base64.java":`package android.util;public class Base64{public static final int DEFAULT=0;public static byte[] decode(String s,int f){return java.util.Base64.getMimeDecoder().decode(s);}}`,
"android/content/SharedPreferences.java":`package android.content;
public interface SharedPreferences{String getString(String k,String d);int getInt(String k,int d);Editor edit();
interface Editor{Editor putString(String k,String v);Editor putInt(String k,int v);Editor remove(String k);void apply();boolean commit();}}`,
"android/content/Intent.java":`package android.content;
public class Intent{public static final int FLAG_ACTIVITY_NEW_TASK=1,FLAG_ACTIVITY_CLEAR_TOP=2;public Intent(){}public Intent(String a){}public Intent(Context c,Class<?> k){}
public Intent setAction(String a){return this;}public String getAction(){return null;}public Intent setData(android.net.Uri u){return this;}public Intent putExtra(String k,String v){return this;}public Intent putExtra(String k,int v){return this;}
public String getStringExtra(String k){return null;}public int getIntExtra(String k,int d){return d;}public Intent addFlags(int f){return this;}}`,
"android/content/ComponentName.java":`package android.content;public class ComponentName{public ComponentName(Context c,Class<?> k){}}`,
"android/content/BroadcastReceiver.java":`package android.content;
public abstract class BroadcastReceiver{public static class PendingResult{public void finish(){}}public final PendingResult goAsync(){return null;}public abstract void onReceive(Context c,Intent i);}`,
"android/net/Uri.java":`package android.net;public class Uri{public static Uri parse(String s){return new Uri();}}`,
"android/os/Build.java":`package android.os;public class Build{public static class VERSION{public static final int SDK_INT=21;}}`,
"android/os/Bundle.java":`package android.os;public class Bundle{public void putInt(String k,int v){}public int getInt(String k){return 0;}}`,
"android/widget/RemoteViews.java":`package android.widget;public class RemoteViews{public RemoteViews(String p,int l){}public void setImageViewBitmap(int id,android.graphics.Bitmap b){}public void setOnClickPendingIntent(int id,android.app.PendingIntent p){}}`,
"android/app/PendingIntent.java":`package android.app;
public class PendingIntent{public static final int FLAG_UPDATE_CURRENT=1,FLAG_IMMUTABLE=2;public static PendingIntent getActivity(android.content.Context c,int r,android.content.Intent i,int f){return new PendingIntent();}public static PendingIntent getBroadcast(android.content.Context c,int r,android.content.Intent i,int f){return new PendingIntent();}}`,
"android/appwidget/AppWidgetProvider.java":`package android.appwidget;
public class AppWidgetProvider extends android.content.BroadcastReceiver{public void onReceive(android.content.Context c,android.content.Intent i){}
public void onUpdate(android.content.Context c,AppWidgetManager m,int[] ids){}public void onAppWidgetOptionsChanged(android.content.Context c,AppWidgetManager m,int id,android.os.Bundle o){}public void onDeleted(android.content.Context c,int[] ids){}}`,
"android/appwidget/AppWidgetManager.java":`package android.appwidget;
public class AppWidgetManager{public static final String OPTION_APPWIDGET_MIN_WIDTH="a",OPTION_APPWIDGET_MAX_WIDTH="b",OPTION_APPWIDGET_MIN_HEIGHT="c",OPTION_APPWIDGET_MAX_HEIGHT="d",EXTRA_APPWIDGET_ID="e";
public static AppWidgetManager getInstance(android.content.Context c){return new AppWidgetManager();}public boolean bindAppWidgetIdIfAllowed(int i,android.content.ComponentName c){return true;}
public void updateAppWidgetOptions(int i,android.os.Bundle b){}public android.os.Bundle getAppWidgetOptions(int i){return null;}public int[] getAppWidgetIds(android.content.ComponentName c){return new int[0];}public void updateAppWidget(int i,android.widget.RemoteViews r){}}`,
"android/appwidget/AppWidgetHost.java":`package android.appwidget;public class AppWidgetHost{public AppWidgetHost(android.content.Context c,int i){}public int allocateAppWidgetId(){return 1;}public void deleteAppWidgetId(int i){}}`,
"az/ruqya/zapis/R.java":`package az.ruqya.zapis;public final class R{public static final class layout{public static final int widget_month=1,widget_day=2,widget_week=3;}public static final class id{public static final int img=1,title=2,wk=3,add=4,prev=5,next=6,body=7;}}`,
"az/ruqya/zapis/MainActivity.java":`package az.ruqya.zapis;public class MainActivity{}`,
"az/ruqya/zapis/AgendaWidget.java":`package az.ruqya.zapis;public abstract class AgendaWidget{static void updateAll(android.content.Context c,Class<?> k){}}`,
"az/ruqya/zapis/DayWidget.java":`package az.ruqya.zapis;public class DayWidget extends AgendaWidget{}`,
"az/ruqya/zapis/WeekWidget.java":`package az.ruqya.zapis;public class WeekWidget extends AgendaWidget{}`,
};
const JSON_STUBS = {
"org/json/JSONException.java":`package org.json;public class JSONException extends Exception{public JSONException(String s){super(s);}}`,
"org/json/JSONObject.java":`package org.json;
import java.util.*;
public class JSONObject{public static final Object NULL=new Object(){public String toString(){return "null";}};
final LinkedHashMap<String,Object> m=new LinkedHashMap<>();
public JSONObject(){}
public JSONObject(String s) throws JSONException{P p=new P(s);Object o=p.val();p.ws();if(!(o instanceof JSONObject)||p.i<s.length())throw new JSONException("not an object");m.putAll(((JSONObject)o).m);}
public Object opt(String k){return k==null?null:m.get(k);}
public JSONObject put(String k,Object v) throws JSONException{if(k==null)throw new JSONException("null key");if(v==null)m.remove(k);else m.put(k,v);return this;}
public JSONObject put(String k,int v) throws JSONException{return put(k,(Object)Integer.valueOf(v));}
static String str(Object o){return o instanceof String?(String)o:o==null?null:String.valueOf(o);}
static Integer toInt(Object o){if(o instanceof Integer)return (Integer)o;if(o instanceof Number)return ((Number)o).intValue();if(o instanceof String){try{return (int)Double.parseDouble((String)o);}catch(NumberFormatException e){}}return null;}
static Long toLong(Object o){if(o instanceof Long)return (Long)o;if(o instanceof Number)return ((Number)o).longValue();if(o instanceof String){try{return (long)Double.parseDouble((String)o);}catch(NumberFormatException e){}}return null;}
public String optString(String k,String f){String r=str(opt(k));return r!=null?r:f;}
public String optString(String k){return optString(k,"");}
public int optInt(String k,int f){Integer r=toInt(opt(k));return r!=null?r:f;}
public int optInt(String k){return optInt(k,0);}
public long optLong(String k,long f){Long r=toLong(opt(k));return r!=null?r:f;}
public long optLong(String k){return optLong(k,0L);}
public JSONArray optJSONArray(String k){Object o=opt(k);return o instanceof JSONArray?(JSONArray)o:null;}
public JSONObject optJSONObject(String k){Object o=opt(k);return o instanceof JSONObject?(JSONObject)o:null;}
public int length(){return m.size();}
public Iterator<String> keys(){return m.keySet().iterator();}
static String q(String s){StringBuilder b=new StringBuilder("\\"");for(char c:s.toCharArray()){if(c=='"'||c=='\\\\')b.append('\\\\').append(c);else if(c<0x20)b.append(String.format("\\\\u%04x",(int)c));else b.append(c);}return b.append('"').toString();}
static String ser(Object o){return o instanceof String?q((String)o):String.valueOf(o);}
public String toString(){StringBuilder b=new StringBuilder("{");boolean f=true;for(Map.Entry<String,Object> e:m.entrySet()){if(!f)b.append(',');f=false;b.append(q(e.getKey())).append(':').append(ser(e.getValue()));}return b.append('}').toString();}
static final class P{final String s;int i;P(String s){this.s=s;}
void ws(){while(i<s.length()&&Character.isWhitespace(s.charAt(i)))i++;}
Object val() throws JSONException{ws();if(i>=s.length())throw new JSONException("end");char c=s.charAt(i);
if(c=='{'){i++;JSONObject o=new JSONObject();ws();if(s.charAt(i)=='}'){i++;return o;}for(;;){ws();Object k=val();if(!(k instanceof String))throw new JSONException("key");ws();if(s.charAt(i++)!=':')throw new JSONException(":");o.m.put((String)k,val());ws();char d=s.charAt(i++);if(d=='}')return o;if(d!=',')throw new JSONException(",");}}
if(c=='['){i++;JSONArray a=new JSONArray();ws();if(s.charAt(i)==']'){i++;return a;}for(;;){a.l.add(val());ws();char d=s.charAt(i++);if(d==']')return a;if(d!=',')throw new JSONException(",");}}
if(c=='"'){i++;StringBuilder b=new StringBuilder();for(;;){char d=s.charAt(i++);if(d=='"')return b.toString();if(d=='\\\\'){char e=s.charAt(i++);switch(e){case 'n':b.append('\\n');break;case 't':b.append('\\t');break;case 'r':b.append('\\r');break;case 'b':b.append('\\b');break;case 'f':b.append('\\f');break;case 'u':b.append((char)Integer.parseInt(s.substring(i,i+4),16));i+=4;break;default:b.append(e);}}else b.append(d);}}
int st=i;while(i<s.length()&&",]} \\n\\r\\t:".indexOf(s.charAt(i))<0)i++;String t=s.substring(st,i);
if(t.equals("true"))return Boolean.TRUE;if(t.equals("false"))return Boolean.FALSE;if(t.equals("null"))return NULL;
if(t.indexOf('.')<0&&t.indexOf('e')<0&&t.indexOf('E')<0){try{long v=Long.parseLong(t);return v<=Integer.MAX_VALUE&&v>=Integer.MIN_VALUE?(Object)Integer.valueOf((int)v):(Object)Long.valueOf(v);}catch(NumberFormatException e){}}
try{return Double.valueOf(t);}catch(NumberFormatException e){throw new JSONException("bad "+t);}}}}`,
"org/json/JSONArray.java":`package org.json;
import java.util.*;
public class JSONArray{final ArrayList<Object> l=new ArrayList<>();public JSONArray(){}
public int length(){return l.size();}
public Object opt(int i){return i<0||i>=l.size()?null:l.get(i);}
public String optString(int i,String f){String r=JSONObject.str(opt(i));return r!=null?r:f;}
public String optString(int i){return optString(i,"");}
public int optInt(int i,int f){Integer r=JSONObject.toInt(opt(i));return r!=null?r:f;}
public int optInt(int i){return optInt(i,0);}
public long optLong(int i,long f){Long r=JSONObject.toLong(opt(i));return r!=null?r:f;}
public long optLong(int i){return optLong(i,0L);}
public JSONArray optJSONArray(int i){Object o=opt(i);return o instanceof JSONArray?(JSONArray)o:null;}
public String toString(){StringBuilder b=new StringBuilder("[");for(int i=0;i<l.size();i++){if(i>0)b.append(',');b.append(JSONObject.ser(l.get(i)));}return b.append(']').toString();}}`,
};
const HARNESS = `package az.ruqya.zapis;
import org.json.JSONObject;
import java.nio.file.*;
/** One job per line of the file given: payloadFile kind(day|week|month|fresh) off wDp hDp density maxPixels testToday(-) — prints each drawing log after «=== n» */
public class Harness{public static void main(String[] a) throws Exception{
 int n=0;
 for(String line:Files.readAllLines(Paths.get(a[0]))){if(line.trim().isEmpty())continue;String[] x=line.split(" ");
  System.out.println("=== "+(n++));android.graphics.Canvas.LOG.clear();
  try{
   String s=new String(Files.readAllBytes(Paths.get(x[0])),"UTF-8");
   JSONObject d=null;try{if(!s.trim().isEmpty())d=new JSONObject(s);}catch(Exception e){}   // as MonthWidget.data(): broken data = none
   AgendaDraw.testToday=x.length>7&&!x[7].equals("-")?x[7]:null;
   if(x[1].equals("fresh")){System.out.println("FRESH\\t"+MonthWidget.fresh(d,Long.parseLong(x[2])));continue;}
   int off=Integer.parseInt(x[2]),w=Integer.parseInt(x[3]),h=Integer.parseInt(x[4]);float den=Float.parseFloat(x[5]);long mx=Long.parseLong(x[6]);
   if(x[1].equals("day"))AgendaDraw.renderDay(d,off,w,h,den,mx,MonthWidget.dark(null,d));
   else if(x[1].equals("week"))AgendaDraw.renderWeek(d,off,w,h,den,mx,MonthWidget.dark(null,d));
   else MonthWidget.render(null,d,off,w,h,den,mx);
  }catch(Throwable t){System.out.println("ERROR\\t"+t);}
  for(String l:android.graphics.Canvas.LOG)System.out.println(l);}}}
`;
function build(repo) {
  try { cp.execFileSync("javac", ["-version"], { stdio: "ignore" }); } catch (e) { return null; }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "wjvm-")), src = path.join(out, "src"), files = [];
  const put = (k, v) => { const f = path.join(src, k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v); files.push(f); };
  for (const k of Object.keys(STUBS)) put(k, STUBS[k]);
  for (const k of Object.keys(JSON_STUBS)) put(k, JSON_STUBS[k]);
  put("az/ruqya/zapis/Harness.java", HARNESS);
  const jd = path.join(repo, "android/app/src/main/java/az/ruqya/zapis");
  for (const n of ["AgendaDraw", "MonthWidget", "WidgetBg"]) files.push(path.join(jd, n + ".java"));
  cp.execFileSync("javac", ["-nowarn", "-encoding", "UTF-8", "-d", path.join(out, "cls"), ...files], { stdio: ["ignore", "ignore", "pipe"] });
  return out;
}
// jobs: [{data (object|string|null), kind: day|week|month|fresh, off, w, h, density, max, today, tz}] -> one parsed log per job
function run(dir, jobs, tz) {
  const lines = jobs.map((j, i) => { const f = path.join(dir, "p" + i + ".json"); fs.writeFileSync(f, j.data == null ? "" : typeof j.data === "string" ? j.data : JSON.stringify(j.data));
    return [f, j.kind, j.off || 0, j.w || 320, j.h || 250, j.density || 2, j.max || 1500000, j.today || "-"].join(" "); });
  const jf = path.join(dir, "jobs.txt"); fs.writeFileSync(jf, lines.join("\n"));
  const o = cp.execFileSync("java", ["-Duser.timezone=" + (tz || "Asia/Baku"), "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Dsun.stdout.encoding=UTF-8", "-cp", path.join(dir, "cls"), "az.ruqya.zapis.Harness", jf], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64e6 });
  const res = []; let cur = null;
  for (const l of o.split("\n")) {
    if (l.startsWith("=== ")) { cur = { texts: [], rects: [], bitmap: null, error: null, fresh: null }; res.push(cur); continue; }
    if (!cur || !l) continue; const x = l.split("\t");
    if (x[0] === "TEXT") cur.texts.push({ s: x[1], x: +x[2], y: +x[3], color: x[4], alpha: +x[5], size: +x[6], width: +x[7], align: x[8] });
    else if (x[0] === "RECT") cur.rects.push({ l: +x[1], t: +x[2], r: +x[3], b: +x[4], color: x[5], alpha: +x[6] });
    else if (x[0] === "BITMAP") cur.bitmap = { w: +x[1], h: +x[2] };
    else if (x[0] === "ERROR") cur.error = x[1];
    else if (x[0] === "FRESH") cur.fresh = JSON.parse(x[1]);
  }
  return res;
}
module.exports = { build, run };
