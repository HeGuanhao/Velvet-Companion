using System;
using System.Collections;
using System.IO;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Row = System.Collections.Generic.Dictionary<string,object>;

// This executable lives in a unique test directory next to the test WebView.
// Populate v0.2 keys on the real origin without touching any player's profile.
internal static class LegacyMigration {
    static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
    static void Require(bool ok,string name) {
        if(!ok)throw new InvalidDataException("Migration failed: "+name);
    }
    static void Verify(bool second) {
        string message;
        var state=new ProfileStore(Path.Combine(Root,"test-saves")).Load(
            ()=>{throw new InvalidDataException("No protected save was created");},out message);
        Require(message=="","both save files");
        var game=state.game;
        // On the second run the real app gets two rapid desktop clicks.
        int drops=second?1:0;
        Require(game.coins==737+drops && game.day=="2026-1-5","wallet");
        Require(game.petCount==drops && (game.lastPetCoin>0)==second,"desktop coin and cooldown");
        Require(game.shift!=null && game.shift.id=="show" && game.shift.gender==1,"shift");
        foreach(var id in new[]{"stars","top_blazer","top_cami","bottom_pencil","top_suit",
                               "bottom_tailored","hair0_flow_glam","hair1_flow_37"})
            Require(game.owned.Contains(id),"entitlement "+id);
        Require(game.designs[0].Count==1 && (string)game.designs[0][0]["top"]=="top_cami" &&
            (string)game.designs[0][0]["topColor"]=="#a83b61" &&
            (int)game.designs[0][0]["pattern"]==4,"design");
        var female=state.looks[0];
        var male=state.looks[1];
        Require((string)female["hair"]=="flow_glam" && (string)male["hair"]=="flow_37","hair");
        Require((string)female["hairColor"]=="#753834" && Convert.ToDouble(female["hairMix"])==0,
            "original hair colour");
        Require((string)((IList)female["clothes"])[1]=="bottom_pencil" &&
            (string)((IList)male["clothes"])[0]=="top_suit","outfit");
        Require(Math.Abs(Convert.ToDouble(((Row)male["detail"])["jaw"])-.21)<.00001,"face");
        Require((bool)male["earrings"]==false,"accessories");
        // The desktop --check scenario explicitly swaps companions once.
        Require(state.companion==(second?0:1),"companion after swap");
        Console.WriteLine("Verified "+(second?"second launch":"v0.2 import")+", revision "+state.revision);
    }
    const string Seed=@"(()=>{
        const looks=[
            {gender:0,hair:'flow_glam',hairColor:'#753834',clothes:['top_blazer','bottom_pencil','shoes04']},
            {gender:1,hair:'flow_37',earrings:false,detail:{jaw:.21},clothes:['top_suit','bottom_tailored','shoes04']}
        ]
        const game={coins:737,day:'2026-1-5',owned:['stars'],shift:{id:'show',gender:1,until:Date.now()+300000},
            designs:[[{top:'top_cami',pattern:4,topColor:'#a83b61'}],[]]}
        localStorage.setItem('velvet-looks-v1',JSON.stringify(looks))
        localStorage.setItem('velvet-day-v1',JSON.stringify(game))
        localStorage.setItem('velvet-companion','0')
        return JSON.parse(localStorage.getItem('velvet-day-v1')).coins===737
    })()";
    const string Change=@"(()=>{
        if(JSON.parse(localStorage.getItem('velvet-day-v1')).coins!==737)return false
        localStorage.setItem('velvet-day-v1',JSON.stringify({coins:2,owned:[],designs:[[],[]]}))
        localStorage.setItem('velvet-looks-v1','[]')
        return true
    })()";
    [STAThread] static int Main(string[] args) {
        if(args.Length!=1 && !(args.Length==2 && args[1]=="--check-warp"))return 2;
        if(args[0]=="verify" || args[0]=="recheck") {
            try {Verify(args[0]=="recheck");return 0;}
            catch(Exception e){Console.Error.WriteLine(e);return 1;}
        }
        if(args[0]!="seed" && args[0]!="change")return 2;
        var check=new WebViewCheck(Root,args.Length==2);
        var app=new Application();
        var view=new WebView2();
        var window=new Window {Width=240,Height=160,ShowInTaskbar=false,ShowActivated=false,
            Opacity=0,Left=-6400,Top=-4400,Content=view};
        window.Loaded+=async delegate {
            try {
                await check.Attach(Path.Combine(Root,"test-profile"),env=>view.EnsureCoreWebView2Async(env));
                var core=view.CoreWebView2;
                var site=Directory.CreateDirectory(Path.Combine(Root,"site"));
                File.WriteAllText(Path.Combine(site.FullName,"Velvet.html"),"<!doctype html><title>Test</title>");
                core.SetVirtualHostNameToFolderMapping("velvet.local",site.FullName,CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationCompleted+=async (sender,e)=>{
                    try {
                        Require(e.IsSuccess,"fixture origin");
                        var ok=await check.Script(core,args[0],args[0]=="seed"?Seed:Change);
                        Require(ok=="true","WebView localStorage");
                        await check.ReleaseProfile(core,view.Dispose);
                        app.Shutdown(0);
                    }catch(Exception ex){Console.Error.WriteLine(ex);app.Shutdown(1);}
                };
                check.Log("navigate fixture");
                core.Navigate("https://velvet.local/Velvet.html");
            }catch(Exception ex){Console.Error.WriteLine(ex);app.Shutdown(1);}
        };
        return app.Run(window);
    }
}
