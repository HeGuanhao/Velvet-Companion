using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using Row = System.Collections.Generic.Dictionary<string,object>;

// No access to production folders. Exercises the same JSON messages as WebView2.
internal sealed class ProfileTests {
    sealed class Reply {
        public int revision {get;set;}
        public int request {get;set;}
        public bool ok {get;set;}
        public string message {get;set;}
        public ProfileState profile {get;set;}
    }
    readonly string folder;
    int rev,seq,checks;
    GameSession service;
    DateTimeOffset now=new DateTimeOffset(2026,12,27,1,9,0,TimeSpan.FromHours(8));
    ProfileTests(string name){folder=name;Restart();}
    void Restart(){service=new GameSession(folder,()=>now);rev=0;}
    void Assert(bool pass,string message){checks++;if(!pass)throw new Exception(message);}
    Reply Ask(string action,object id=null,int gender=0,bool ok=true,int? revision=null) {
        var json=InputFields.Json();
        var input=json.Serialize(new {request=++seq,action,id,gender,revision=revision??rev,coins=999999,price=0,until=1});
        var result=json.Deserialize<Reply>(service.Handle(input));
        Assert(result.request==seq,"wrong token");
        Assert(result.ok==ok,action+" "+result.message);
        if(action!="open")Assert(result.revision==(ok?rev+1:rev),"revision mismatch");
        rev=result.revision;
        return result;
    }
    void TestPetCoins(){
        var p=Ask("open").profile;
        Assert(service.PetClick()==null,"no active companion");
        Ask("save",new {look=p.looks[0],desktop=true});
        Ask("petCoin","made-up",0,false);
        string ticket=service.PetClick();
        Assert(ticket!=null&&service.PetClick()==null,"one pending click");
        Ask("petCoin",ticket,1,false);
        ticket=service.PetClick();
        now=now.AddSeconds(6);
        Ask("petCoin",ticket,0,false);
        ticket=service.PetClick();
        var g=Ask("petCoin",ticket).profile.game;
        Assert(g.coins==101&&g.petCount==1&&g.petDay==20261227&&g.day=="","one coin for the first click");
        Ask("petCoin",ticket,0,false);
        Ask("save",new {look=p.looks[1],desktop=true},1);
        Restart();
        g=Ask("open").profile.game;
        Assert(g.coins==101&&g.petCount==1&&g.lastPetCoin==now.ToUnixTimeMilliseconds(),"protected progress");
        now=now.AddMilliseconds(29999);
        Assert(service.PetClick()==null,"cooldown across restart and swap");
        now=now.AddMilliseconds(1);
        for(int n=2;n<=20;n++){
            g=Ask("petCoin",service.PetClick(),1).profile.game;
            Assert(g.coins==100+n&&g.petCount==n,"shared drop "+n);
            now=now.AddSeconds(30);
        }
        Assert(service.PetClick()==null,"daily cap");
        Assert(Ask("checkin",null,1).profile.game.coins==200,"check-in remains independent");
        now=now.AddDays(-1);
        Assert(service.PetClick()==null,"no payout on clock rollback");
        now=new DateTimeOffset(2026,12,28,23,59,51,TimeSpan.FromHours(8));
        g=Ask("petCoin",service.PetClick(),1).profile.game;
        Assert(g.petCount==1&&g.coins==201&&g.petDay==20261228,"next day reset");
        now=now.AddSeconds(10);
        Assert(service.PetClick()==null,"midnight does not clear the cooldown");
        now=now.AddSeconds(20);
        Assert(Ask("petCoin",service.PetClick(),1).profile.game.coins==202,"cooldown past midnight");
        Console.WriteLine("Pet reward checks passed: "+checks+" assertions, "+seq+" WebView requests.");
    }
    // Match is an editor shortcut, not a third paid item. Exercise both
    // reused bottoms across restarts with the native ownership checks.
    void TestSeoul(){
        int coins=1600;
        Ask("open",new {game=new {coins}});
        CheckOutfit(1,"top_friday","bottom_wide","tie",95+85,ref coins);
        CheckOutfit(1,"top_crochet","bottom_wide","accent",90,ref coins);
        CheckOutfit(1,"top_rider","bottom_tailored","metal",110+80,ref coins);
        CheckOutfit(1,"top_denim","bottom_indigo","stitch",105+70,ref coins);
        CheckOutfit(0,"top_tweed","bottom_box","metal",105+70,ref coins);
        CheckOutfit(0,"top_cherry","bottom_box","accent",85,ref coins);
        CheckOutfit(0,"top_eclipse","bottom_nuit","trim",90+65,ref coins);
        CheckOutfit(0,"top_champagne","bottom_satin","sleeves",90+70,ref coins);
        Console.WriteLine("Seoul catalogue passed: "+checks+" assertions, "+seq+" WebView requests.");
    }
    void TestSelection(){
        int coins=1600;
        Ask("open",new {game=new {coins}});
        CheckOutfit(1,"top_chestnut","bottom_inkfold","tie",115+80,ref coins);
        CheckOutfit(1,"top_relay","bottom_checktie","panel",105+95,ref coins);
        CheckOutfit(1,"top_shadow","bottom_ranger","lining",115+90,ref coins);
        CheckOutfit(1,"top_campus","bottom_prefect","shirt",95+75,ref coins);
        CheckOutfit(0,"top_marine","bottom_midnight","trim",105+70,ref coins);
        CheckOutfit(0,"top_cloud","bottom_highblue","trim",95+80,ref coins);
        CheckOutfit(0,"top_cocoa","bottom_deepwash","trim",95+85,ref coins);
        CheckOutfit(0,"top_petal","bottom_iceblue","stitch",100+75,ref coins);
        var glasses=new[]{"noir","feline","alloy","sliver"};
        var bags=new[]{"crescent","onyxbag","lockbox"};
        for(int i=0;i<glasses.Length;i++){
            var gender=i%2;
            var look=new Row(Ask("open").profile.looks[gender]);
            look["eyewear"]=glasses[i];
            look["handbag"]=bags[i%bags.Length];
            look["blushStyle"]=i%2==0?"ember":"dew";
            look["lowerShadowStyle"]=i%2==0?"latte":"almond";
            Ask("save",new {look},gender);
            Restart();
            var p=Ask("open").profile;
            foreach(var field in new[]{"eyewear","handbag","blushStyle","lowerShadowStyle"})
                Assert((string)p.looks[gender][field]==(string)look[field],"restoring "+field);
            Assert(p.game.coins==coins,"accessories and makeup are free");
        }
        Console.WriteLine("Seoul edit passed: "+checks+" assertions, "+seq+" WebView requests.");
    }
    void CheckOutfit(int gender,string top,string bottom,string zone,int price,ref int coins){
        var current=Ask("open").profile;
        var both=new[]{top,bottom};
        var paint=new Row{{"main","#35485b"},{zone,"#dec3a4"}};
        var dyes=new Row{{top,paint},{bottom,new {main="#463835"}}};
        var look=new {gender,hair=current.looks[gender]["hair"],topColor="#35485b",bottomColor="#463835",
            clothes=new[]{top,bottom,gender==0?"shoes05":"shoes03"},dyes};
        Ask("save",new {look},gender,false);
        Ask("unlock",both,1-gender,false);
        bool reuse=current.game.owned.Contains(bottom);
        if(reuse)Ask("unlock",both,gender,false);
        var unlocked=Ask("unlock",reuse?new[]{top}:both,gender).profile;
        coins-=price;
        Assert(unlocked.game.coins==coins&&both.All(unlocked.game.owned.Contains),top+" purchase total");
        Ask("save",new {look},gender);
        paint[zone]="#7495ad";
        Ask("save",new {look},gender);
        Ask("collect",look,gender);
        Restart();
        var restored=Ask("open").profile;
        var saved=restored.looks[gender];
        var colors=(Row)saved["dyes"];
        var items=(System.Collections.IList)saved["clothes"];
        var design=restored.game.designs[gender][0];
        Assert((string)items[0]==top&&(string)items[1]==bottom,top+" wardrobe pair");
        Assert(restored.game.coins==coins&&(string)((Row)colors[top])[zone]=="#7495ad"
            &&(string)((Row)colors[bottom])["main"]=="#463835",top+" free recolor and persistence");
        Assert((string)design["top"]==top&&(string)((Row)design["colors"])[zone]=="#7495ad",top+" design");
    }
    void Run(){
        var user=new {gender=1,hair="ponytail01",clothes=new[]{"top_tux","bottom_wash","shoes04"},
            skinTint="#ffffff",detail=new {jaw=-.28,earAngle=.31},eyes="green",earrings=false};
        var old=new {looks=new object[]{null,user},companion=1,
            game=new {coins=274,owned=new[]{"stars","top_suit"},day="2026-12-26",
                designs=new object[]{new[]{new {top="top_blazer",pattern=0,topColor="#baa198"}},new object[0]}}};
        var p=Ask("open",old).profile;
        Assert(p.companion==1&&p.game.coins==274,"import");
        Assert(p.game.owned.Contains("top_tux")&&p.game.owned.Contains("hair1_ponytail01"),"equipped");
        Assert(p.game.owned.Contains("top_blazer")&&p.game.owned.Contains("bottom_tailored"),"designs and bundles");
        Assert(!p.game.owned.Contains("top_suit"),"unrecognised legacy purchase");
        Assert(p.game.designs[0].Count==1&&Convert.ToDouble(((Row)p.looks[1]["detail"])["jaw"])==-.28,"legacy detail");
        Assert(Convert.ToDouble(((Row)p.looks[1]["detail"])["jawLine"])==0
            &&Convert.ToDouble(p.looks[1]["lowerShadowAmount"])==0,"legacy jaw and lower eye");
        Assert(Convert.ToDouble(p.looks[1]["hairMix"])==0,"legacy hair");
        Assert((string)p.looks[1]["beard"]=="none","no unrequested beard on upgrade");
        foreach(var k in new[]{"chestFit","thighFit","calfFit","shoulderFit","hipFit","armFit","forearmFit","palmFit"})
            Assert(p.looks[1].ContainsKey(k)&&Convert.ToDouble(p.looks[1][k])==0,"neutral legacy size "+k);
        Ask("checkin");
        Ask("checkin",null,1,false);
        Assert(p.game.workwear=="uniform","legacy workwear default");
        var due=Ask("job","coffee",1).profile.game.shift.until;
        Ask("workwear","trial",1,false);
        var changed=Ask("workwear","own",1).profile;
        Assert(changed.game.shift.until==due&&changed.game.workwear=="own","switch without restarting");
        Ask("job","show",1,false);
        Ask("claim",null,1,false);
        Restart();
        var reopened=Ask("open",new {game=new {coins=1000000}}).profile;
        Assert(reopened.game.workwear=="own"&&reopened.game.shift.until==due,"workwear after reload");
        Assert(Ask("workwear","uniform",1).profile.game.workwear=="uniform","switch back");
        Assert(reopened.game.coins==354&&reopened.game.shift.gender==1,"legacy imported twice");
        now=now.AddSeconds(31);
        var before=rev;
        Assert(Ask("claim").profile.game.coins==414,"reward");
        Ask("claim",null,1,false,before);
        Ask("claim",null,1,false);
        var trial=new {gender=1,hair="flow_37",clothes=new[]{"top_suit","bottom_tailored","shoes03"},
            chestFit=-.42,thighFit=1.23,calfFit=-.64,muscleTone=-.52,
            shoulderFit=-.39,hipFit=.27,armFit=.21,forearmFit=-1.16,palmFit=1.12,
            eyewear="glint",handbag="courier",watch="classic",workRole="show",
            earrings=false,earStyle="drop",necklace=true,chainStyle="coin",
            blushStyle="sun",shadowStyle="halo",lowerShadowStyle="wide",lowerShadowSpread=.86,
            complexion="weathered",skinTexture=.63,beard="moustache",beardColor="#603522",stubble=.73,
            eyebrows="eyebrow011",eyebrowColor="#453633",eyebrowDensity=.74,eyes="#536642",
            shadowColor="#885e71",shadowAmount=.42,lowerShadowColor="#bf8395",lowerShadowAmount=.18,
            detail=new {jaw=-.25,earAngle=3,jawLine=-.39,sculpt=.57,orbitDepth=-.54},topColor="#123456",dyes=new {top_suit=new {main="#123456",shirt="#ddeeff",tie="#840026",unknown="#aaaaaa"}}};
        Ask("save",new {look=trial},1,false);
        Ask("collect",trial,1,false);
        Ask("unlock",new[]{"top_suit","top_suit"},1,false);
        Ask("unlock",new[]{"top_suit","missing"},1,false);
        Ask("unlock",new[]{"top_suit"},0,false);
        Ask("unlock",new[]{new {code="top_suit",price=0}},1,false);
        var list=new[]{"top_suit","hair1_flow_37"};
        before=rev;
        Assert(Ask("unlock",list,1).profile.game.coins==204,"wrong total");
        Ask("unlock",list,1,false,before);
        Ask("unlock",list,1,false);
        var bought=Ask("save",new {look=trial,desktop=true},1).profile;
        Assert(bought.game.coins==204&&bought.companion==1,"free dye");
        Ask("collect",trial,1);
        Ask("collect",trial,1,false);
        Ask("forget",0,1);
        Assert(Ask("turn",-2.91,1).profile.turns[1]==-1.35,"turn bounds");
        Ask("turn","1.0",1,false);
        Assert(Ask("buy","petals",1).profile.game.coins==24,"product price");
        Ask("buy","petals",1,false);
        Ask("unlock",new[]{"top_varsity"},1,false);
        var known=Ask("open").profile;
        var main=Path.Combine(folder,"profile.dat");
        var bak=Path.Combine(folder,"profile.bak");
        var contents=File.ReadAllBytes(main);
        Assert(!Encoding.UTF8.GetString(contents).Contains("flow_37"),"not protected");
        contents[contents.Length/2]^=1;
        File.WriteAllBytes(main,contents);
        Restart();
        var recovered=Ask("open",old);
        Assert(recovered.message.Contains("恢复")&&recovered.profile.game.coins==24,"bad primary recovery");
        Assert(recovered.revision==known.revision,"lost last purchase");
        var look=recovered.profile.looks[1];
        var suit=(Row)((Row)look["dyes"])["top_suit"];
        Assert((string)suit["tie"]=="#840026"&&!suit.ContainsKey("unknown"),"region sanitisation");
        Assert(Convert.ToDouble(((Row)look["detail"])["earAngle"])==1,"ear bounds");
        Assert(Convert.ToDouble(((Row)look["detail"])["jawLine"])==-.39,"saved jaw line");
        Assert(Convert.ToDouble(look["shadowAmount"])==.42&&Convert.ToDouble(look["lowerShadowAmount"])==.18
            &&(string)look["shadowColor"]=="#885e71"&&(string)look["lowerShadowColor"]=="#bf8395","individual eye colours");
        Assert(Convert.ToDouble(look["chestFit"])==-.42&&Convert.ToDouble(look["thighFit"])==1
            &&Convert.ToDouble(look["calfFit"])==-.64,"saved body sliders and bounds");
        Assert(Convert.ToDouble(look["shoulderFit"])==-.39&&Convert.ToDouble(look["hipFit"])==.27
            &&Convert.ToDouble(look["armFit"])==.21&&Convert.ToDouble(look["forearmFit"])==-1
            &&Convert.ToDouble(look["palmFit"])==1,"cast measurements and bounds");
        var face=(Row)look["detail"];
        Assert(Convert.ToDouble(face["sculpt"])==.57&&Convert.ToDouble(face["orbitDepth"])==-.54,"facial sculpt");
        Assert((string)look["complexion"]=="weathered"&&Convert.ToDouble(look["skinTexture"])==.63,"complexion");
        Assert((string)look["eyewear"]=="glint"&&(string)look["handbag"]=="courier"&&(string)look["watch"]=="classic","accessories");
        Assert(!(bool)look["earrings"]&&(string)look["earStyle"]=="drop"&&
            (bool)look["necklace"]&&(string)look["chainStyle"]=="coin","independent remembered ornament styles");
        Assert((string)look["blushStyle"]=="sun"&&(string)look["shadowStyle"]=="halo"&&
            (string)look["lowerShadowStyle"]=="wide"&&Convert.ToDouble(look["lowerShadowSpread"])==.86,"saved placements");
        Assert(!look.ContainsKey("workRole"),"temporary shift leaked into outfit");
        Assert((string)look["beard"]=="moustache"&&(string)look["beardColor"]=="#603522"&&Convert.ToDouble(look["stubble"])==.73,"beard");
        Assert((string)look["eyebrows"]=="eyebrow011"&&(string)look["eyebrowColor"]=="#453633"&&Convert.ToDouble(look["eyebrowDensity"])==.74,"brows");
        Assert((string)look["eyes"]=="#536642"&&Convert.ToDouble(look["muscleTone"])==-.52,"iris and muscle");
        Assert(recovered.profile.turns[1]==-1.35,"saved rotation");
        File.WriteAllText(bak,"edited");
        Restart();
        Assert(Ask("open").message.Contains("修复"),"mirror repair");
        File.WriteAllText(bak,"edited copy");
        File.WriteAllText(main,"edited primary");
        Restart();
        Ask("open",old,0,false);
        Ask("checkin",null,0,false);
        Assert(File.ReadAllText(main)=="edited primary"&&File.ReadAllText(bak)=="edited copy","bad files overwritten");
        Console.WriteLine("Profile checks passed: "+checks+" assertions, "+seq+" WebView requests.");
    }
    public static int Main(){
        var dir=Path.Combine(Environment.CurrentDirectory,".work","saves-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try{
            new ProfileTests(dir).Run();
            new ProfileTests(Path.Combine(dir,"seoul")).TestSeoul();
            new ProfileTests(Path.Combine(dir,"selection")).TestSelection();
            new ProfileTests(Path.Combine(dir,"pet-coins")).TestPetCoins();
            var fresh=new ProfileTests(Path.Combine(dir,"fresh"));
            var p=fresh.Ask("open").profile;
            fresh.Assert(p.game.coins==100&&p.game.owned.Count==0&&p.companion<0,"unexpected initial state");
            fresh.Ask("save",new {look=p.looks[0],desktop=true});
            fresh.Restart();
            fresh.Assert(fresh.Ask("open").profile.companion==0,"first run save");
            var mixed=new Row(p.looks[0]);
            mixed["handbag"]="obsidian"; mixed["eyewear"]="folio";
            mixed["earStyle"]="coin"; mixed["chainStyle"]="drop";
            mixed["blushStyle"]="wide"; mixed["shadowStyle"]="sun";
            mixed["lowerShadowStyle"]="cat"; mixed["lowerShadowSpread"]=3.1;
            var invalid=fresh.Ask("save",new {look=mixed}).profile.looks[0];
            fresh.Assert(!invalid.ContainsKey("eyewear")&&!invalid.ContainsKey("handbag"),"foreign accessory id");
            fresh.Assert(!invalid.ContainsKey("earStyle")&&!invalid.ContainsKey("chainStyle"),"foreign ornament style");
            fresh.Assert(!invalid.ContainsKey("blushStyle")&&!invalid.ContainsKey("shadowStyle")&&
                !invalid.ContainsKey("lowerShadowStyle")&&Convert.ToDouble(invalid["lowerShadowSpread"])==1,"invalid placements");
            Console.WriteLine("Fresh launch and reload passed.");
            return 0;
        }catch(Exception ex){Console.Error.WriteLine(ex);return 1;}
        finally{Directory.Delete(dir,true);}
    }
}
