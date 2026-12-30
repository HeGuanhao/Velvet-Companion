using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Row = System.Collections.Generic.Dictionary<string,object>;

// Native DTOs match the small save schema. Only IDs in the embedded catalogue
// can become purchases. Browser messages do not supply the price, pay or time.
internal sealed class ProfileState {
    public int format = 1;
    public int revision = 0;
    public int companion = -1;
    public double[] turns = new double[2];
    public Row[] looks = new Row[2];
    public Wallet game = new Wallet();
}
internal sealed class Wallet {
    public int version = 2;
    public int coins = 100;
    public List<string> owned = new List<string>();
    public JobTimer shift = null;
    public string workwear = "uniform";
    public string day = "";
    // Optional additions to v2. Existing protected saves start at zero.
    public int petDay = 0;
    public int petCount = 0;
    public long lastPetCoin = 0;
    public List<Row>[] designs = {new List<Row>(),new List<Row>()};
    internal void Grant(string id) { if(!owned.Contains(id))owned.Add(id); }
}
internal sealed class JobTimer {
    public string id;
    public int gender;
    public long until;
}

internal class InputFields {
    protected static object Field(object data,string key) {
        var row=data as Row;
        object value;
        return row!=null&&row.TryGetValue(key,out value)?value:null;
    }
    protected static string Text(object data,string key) {return Field(data,key) as string;}
    protected static IList Items(object value) {return value as IList??new object[0];}
    protected static object At(object value,int i) {
        var a=Items(value);
        return i>=0&&i<a.Count?a[i]:null;
    }
    protected static double Number(object value,double fallback,double lo,double hi) {
        if(!(value is int||value is long||value is double||value is decimal))return fallback;
        var n=Convert.ToDouble(value);
        return Double.IsNaN(n)||Double.IsInfinity(n)?fallback:Math.Min(hi,Math.Max(lo,n));
    }
    protected static int Int(object value,int fallback) {return value is int?(int)value:fallback;}
    protected static string Color(object value,string fallback) {
        var str=value as string;
        return str!=null&&Regex.IsMatch(str,@"\A#[0-9a-fA-F]{6}\z")?str.ToLowerInvariant():fallback;
    }
    internal static JavaScriptSerializer Json() {
        return new JavaScriptSerializer {RecursionLimit=24,MaxJsonLength=512*1024};
    }
}

internal sealed class GameRules : InputFields {
    public sealed class Piece {
        public string code {get;set;}
        public int gender {get;set;}
        public int tab {get;set;}
        public string key {get;set;}
        public int price {get;set;}
        public string[] regions {get;set;}
        internal bool Owned(Wallet g) {return price==0||g.owned.Contains(code);}
    }
    public sealed class Goods {
        public string id {get;set;}
        public string name {get;set;}
        public int price {get;set;}
        public int pattern {get;set;}
        public string[] grants {get;set;}
        internal void Grant(Wallet g) {
            g.Grant(id);
            foreach(var code in grants)g.Grant(code);
        }
    }
    public sealed class Job {
        public string id {get;set;}
        public string name {get;set;}
        public int pay {get;set;}
        public int seconds {get;set;}
    }
    public sealed class PetReward {
        public int seconds {get;set;}
        public int limit {get;set;}
    }
    public PetReward petReward {get;set;}
    public Piece[] pieces {get;set;}
    public Goods[] products {get;set;}
    public Job[] jobs {get;set;}
    public Row[] presets {get;set;}
    public Dictionary<string,string[]> accessories {get;set;}
    public Dictionary<string,string[]> makeupStyles {get;set;}
    public string[] beards {get;set;}
    public string[] complexions {get;set;}
    public string[] brows {get;set;}
    public double browMax {get;set;}
    public string[] eyes {get;set;}
    public double rotationLimit {get;set;}
    public Dictionary<string,double> detail {get;set;}
    public Dictionary<string,double> bodyMinimum {get;set;}
    public Dictionary<string,string> poses {get;set;}

    internal static GameRules Load() {
        using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Velvet.Rules"))
        using(var reader=new StreamReader(stream))return Json().Deserialize<GameRules>(reader.ReadToEnd());
    }
    internal Piece Find(int gender,int tab,string key) {
        return pieces.FirstOrDefault(q=>q.gender==gender&&q.tab==tab&&q.key==key);
    }
    bool Pattern(Wallet g,int p) {
        return (p>=0&&p<4)||(p>=4&&products.Any(q=>q.pattern==p&&g.owned.Contains(q.id)));
    }
    Row Dyes(Piece q,object source,string main) {
        var row=new Row();
        row["main"]=main;
        foreach(var k in q.regions) {
            var value=Color(Field(source,k),null);
            if(value!=null)row[k]=value;
        }
        return row;
    }
    internal Row Design(Wallet g,int i,object data,bool migrating) {
        var top=migrating?Text(data,"top"):At(Field(data,"clothes"),0) as string;
        var q=Find(i,2,top);
        if(q==null)return null;
        if(migrating&&q.price>0)g.Grant(q.code);
        var pattern=Int(Field(data,"pattern"),0);
        if(!q.Owned(g)||!Pattern(g,pattern))return null;
        var col=Color(Field(data,"topColor"),"#888888");
        var zones=migrating?Field(data,"colors"):Field(Field(data,"dyes"),top);
        return new Row {{"top",top},{"topColor",col},{"pattern",pattern},{"colors",Dyes(q,zones,col)}};
    }
    internal Row Look(Wallet g,int i,object data,bool migrating) {
        if(Int(Field(data,"gender"),-1)!=i){
            if(!migrating)return null;
            data=presets[i];
        }
        var basis=presets[i];
        var result=new Row(basis);
        var clothes=new string[3];
        for(int tab=1;tab<=4;tab++){
            var key=tab==1?Text(data,"hair"):At(Field(data,"clothes"),tab-2) as string;
            var piece=Find(i,tab,key);
            if(piece==null){
                if(!migrating)return null;
                key=tab==1?Text(basis,"hair"):At(Field(basis,"clothes"),tab-2) as string;
                piece=Find(i,tab,key);
            }
            if(migrating&&piece.price>0)g.Grant(piece.code);
            if(!piece.Owned(g))return null;
            if(tab==1)result["hair"]=key;
            else clothes[tab-2]=key;
        }
        result["clothes"]=clothes;
        var pattern=Int(Field(data,"pattern"),0);
        if(!Pattern(g,pattern)&&!migrating)return null;
        if(Pattern(g,pattern)&&Field(data,"pattern")!=null)result["pattern"]=pattern;
        var pose=Text(data,"pose")??"idle";
        string product;
        if(!poses.TryGetValue(pose,out product)||(product!=""&&!g.owned.Contains(product))){
            if(!migrating)return null;
            pose="idle";
        }
        result["pose"]=pose;
        foreach(var pair in basis) {
            var k=pair.Key;
            if(k=="gender"||k=="detail"||k=="clothes")continue;
            var s=pair.Value as string;
            if(s!=null) {
                if(s.StartsWith("#"))result[k]=Color(Field(data,k),s);
            }else if(pair.Value is ValueType) {
                if(k=="hairMode")result[k]=Math.Max(0,Math.Min(2,Int(Field(data,k),1)));
                else {
                    double min;
                    bodyMinimum.TryGetValue(k,out min);
                    result[k]=Number(Field(data,k),k=="hairMix"||k=="lowerShadowAmount"?0:Convert.ToDouble(pair.Value),min,k=="eyebrowDensity"?browMax:1);
                }
            }
        }
        if(eyes.Contains(Text(data,"eyes")))result["eyes"]=Text(data,"eyes");
        if(complexions.Contains(Text(data,"complexion")))result["complexion"]=Text(data,"complexion");
        if(i==1)result["beard"]=beards.Contains(Text(data,"beard"))?Text(data,"beard"):"none";
        if(brows.Contains(Text(data,"eyebrows")))result["eyebrows"]=Text(data,"eyebrows");
        if(makeupStyles!=null)foreach(var style in makeupStyles) {
            var choice=Text(data,style.Key);
            if(choice!="classic"&&style.Value.Contains(choice))result[style.Key]=choice;
        }
        if(accessories!=null)foreach(var slot in accessories) {
            var choice=Text(data,slot.Key);
            if(slot.Value.Contains(choice))result[slot.Key]=choice;
        }
        foreach(var k in new[]{"earrings","necklace"})if(Field(data,k) is bool)result[k]=Field(data,k);
        var face=new Row((Row)basis["detail"]);
        if(Field(Field(data,"detail"),"jawLine")==null)face["jawLine"]=0.0;
        foreach(var entry in detail) {
            var v=Field(Field(data,"detail"),entry.Key);
            if(v!=null)face[entry.Key]=Number(v,0,-entry.Value,entry.Value);
        }
        result["detail"]=face;
        var dyes=new Row();
        foreach(var q in pieces.Where(q=>q.gender==i&&(q.tab==2||q.tab==3))){
            var d=Field(Field(data,"dyes"),q.key);
            var main=Color(Field(d,"main"),null);
            if(main!=null)dyes[q.key]=Dyes(q,d,main);
        }
        if(dyes.Count>0)result["dyes"]=dyes;
        return result;
    }

    // Only used before the first protected save. An old balance cannot be
    // re-imported at every startup. Keep equipped and collected v0.2 styles.
    internal ProfileState Migrate(object legacy,long now) {
        var p=new ProfileState();
        var g=p.game;
        var old=Field(legacy,"game");
        int coins=Int(Field(old,"coins"),100);
        if(coins>=0&&coins<=100000000)g.coins=coins;
        var day=Text(old,"day")??"";
        if(Regex.IsMatch(day,@"\A\d{4}-\d{1,2}-\d{1,2}\z"))g.day=day;
        var owned=Items(Field(old,"owned"));
        foreach(var q in products)if(owned.Contains(q.id))q.Grant(g);
        if(Text(old,"workwear")=="own")g.workwear="own";
        var work=Field(old,"shift");
        var order=jobs.FirstOrDefault(q=>q.id==Text(work,"id"));
        int who=Int(Field(work,"gender"),-1);
        if(order!=null&&(who==0||who==1)) {
            var until=Number(Field(work,"until"),-1,0,now+order.seconds*1000L);
            if(until>=0)g.shift=new JobTimer {id=order.id,gender=who,until=(long)until};
        }
        p.companion=Int(Field(legacy,"companion"),-1);
        if(p.companion<0||p.companion>1)p.companion=-1;
        for(int i=0;i<2;i++){
            p.looks[i]=Look(g,i,At(Field(legacy,"looks"),i),true);
            foreach(var item in Items(At(Field(old,"designs"),i)).Cast<object>().Take(24)){
                var d=Design(g,i,item,true);
                if(d!=null)g.designs[i].Add(d);
            }
        }
        return p;
    }
}
