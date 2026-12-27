using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

// The real release test never runs a downloaded program. Only a fixture
// compiled with a disposable public key can exercise the NSIS handoff.
internal static class SetupUpdateTests {
    static void Check(bool passed,string name) {
        if(!passed)throw new Exception(name);
        Console.WriteLine("OK  "+name);
    }
    static void Reject(Action action,string name) {
        bool failed=false;
        try { action(); } catch(InvalidDataException) { failed=true; }
        Check(failed,name);
    }
    static byte[] Bytes(string str) { return Encoding.UTF8.GetBytes(str); }
    static void Verify(string root,string file,byte[] json,bool online,bool api) {
        var m=UpdateManifest.ParseSetup(json);
        Check(m.bytes==new FileInfo(file).Length && m.bytes<500000000,"signed installer size");
        using(var stream=File.OpenRead(file))
            Check(m.sha256==UpdateManifest.Hash(stream),"manifest matches the Windows setup bytes");
        Reject(()=>UpdateManifest.Parse(json),"cannot treat setup as a portable package");
        string manifest=Encoding.UTF8.GetString(json);
        string other=m.version=="0.1.1"?"0.1.2":"0.1.1";
        foreach(string data in new[]{manifest.Replace(m.version,other),
            manifest.Replace(m.sha256,new string('0',64)),manifest.Replace(m.format,"velvet-win-x64-v1"),
            manifest.Replace(m.signature,new string('A',m.signature.Length))}){
            Reject(()=>UpdateManifest.ParseSetup(Bytes(data)),"incorrect or unsigned manifest field");
        }
        foreach(string data in new[]{"", "<html>connection error</html>", "{", "{}",
            manifest.Replace(m.signature,new string('!',m.signature.Length))})
            Reject(()=>UpdateManifest.ParseSetup(Bytes(data)),"invalid update response reported as verification failure");
        var self=new Updater(root,m.Number);
        Reject(()=>self.StageSetup(json,null,null),"same version is never handed off");
        var newer=new Updater(root,new Version(m.Number.Major+1,0,0));
        Reject(()=>newer.StageSetup(json,null,null),"no rollback");
        var old=new Updater(root,new Version(0,1,0));
        string meta="{\"tag_name\":\"v"+m.version+"\",\"draft\":false,\"prerelease\":false,"+
            "\"assets\":[{\"name\":\""+Updater.SetupHeader+"\",\"state\":\"uploaded\",\"id\":12,\"size\":"+json.Length+"},"+
            "{\"name\":\"Velvet-Setup-"+m.version+"-x64.exe\",\"state\":\"uploaded\",\"id\":15,\"size\":"+m.bytes+"}]}";
        var got=Updater.SetupFromApi(Bytes(meta),url=>{
            Check(url=="https://api.github.com/repos/HeGuanhao/Velvet-Companion/releases/assets/12","official API fallback asset");
            return json;
        });
        Check(got.SequenceEqual(json),"release feed uses the verified header");
        foreach(string bad in new[]{meta.Replace(m.version,other),meta.Replace("false","true"),
            meta.Replace("uploaded","pending"),meta.Replace("x64.exe","arm64.exe"),meta.Replace("size\":"+m.bytes,"size\":1")})
            Reject(()=>Updater.SetupFromApi(Bytes(bad),url=>json),"mismatched release metadata");
        var duplicate=meta.Replace("\"assets\":[","\"assets\":[{\"name\":\""+Updater.SetupHeader+"\"},");
        foreach(string bad in new[]{duplicate, "{}", "<html>connection error</html>"})
            Reject(()=>Updater.SetupFromApi(Bytes(bad),url=>json),"missing, invalid or ambiguous release information");
        if(online) {
            byte[] data;
            var remote=Updater.SetupFeedData(api,out data);
            Check(remote!=null && json.SequenceEqual(remote),"published latest manifest matches release");
            old.StageOnline(remote,api,null);
            Check(old.Downloaded && old.Pending==m.Number,"signed online setup staged without execution");
            File.Delete(old.SetupPath);
            return;
        }
        Action<UpdateManifest,Action<Stream,long>> fetch=(info,write)=>{
            using(var src=File.OpenRead(file))write(src,src.Length);
        };
        var steps=new List<int>();
        Reject(()=>old.StageSetup(json,(info,write)=>{},null),"no response");
        Reject(()=>old.StageSetup(json,(info,write)=>write(Stream.Null,m.bytes+1),null),"invalid Content-Length");
        Reject(()=>old.StageSetup(json,(info,write)=>write(Stream.Null,-1),null),"interrupted stream");
        Check(old.Pending==null && !File.Exists(old.SetupPath+".part"),"no launchable update or partial after failure");
        old.StageSetup(json,fetch,x=>steps.Add(x));
        Check(old.Downloaded && old.Pending==m.Number && steps.Count>1 && steps.Last()==100 &&
              steps.SequenceEqual(steps.OrderBy(v=>v).Distinct()),"download progress and integrity");
        old.ForgetSetup();
        old.StageSetup(json,(info,write)=>{throw new Exception("unneeded re-download");},null);
        Check(old.Pending==m.Number,"revalidate and reuse a cached setup");
        using(var stream=File.Open(old.SetupPath,FileMode.Open,FileAccess.ReadWrite)){
            int first=stream.ReadByte();stream.Position=0;stream.WriteByte((byte)(first^1));
        }
        // Reject corrupt cache before it can replace a verified download.
        Reject(()=>old.StageSetup(json,(info,write)=>{
            using(var bad=File.OpenRead(old.SetupPath))write(bad,bad.Length);
        },null),"altered cached bytes cannot be staged");
        Check(!old.Downloaded && old.Pending==null,"no stale installation offer");
        old.StageSetup(json,fetch,null);
        using(var cached=File.OpenRead(old.SetupPath))
            Check(UpdateManifest.Hash(cached)==m.sha256,"retry replaces stale cache");
        File.WriteAllText(old.SetupPath+".part","interrupted");
        old.CleanSetup();
        Check(!File.Exists(old.SetupPath+".part") && File.Exists(old.SetupPath),"clean abandoned transfer only");
        File.Delete(old.SetupPath);
    }
#if SETUP_FIXTURE
    static void Handoff(string temp,string file,byte[] json,string folder,string from,bool reopen) {
        var old=new Updater(temp,new Version(from));
        var m=UpdateManifest.ParseSetup(json);
        Check(Updater.MatchesInstall(folder,folder,from,old.Current),"registration and installed marker agree");
        Check(!Updater.MatchesInstall(folder,folder,from,m.Number) &&
              !Updater.MatchesInstall(folder,temp,from,old.Current),"reject changed registration");
        old.StageSetup(json,(info,write)=>{using(var f=File.OpenRead(file))write(f,f.Length);},null);
        using(var corrupted=File.Open(old.SetupPath,FileMode.Open,FileAccess.Write))corrupted.SetLength(21);
        Reject(()=>old.StartHandoff(1,false),"rehash immediately before launch");
        old.StageSetup(json,(info,write)=>{using(var f=File.OpenRead(file))write(f,f.Length);},null);
        var infoHold=new ProcessStartInfo(System.Reflection.Assembly.GetExecutingAssembly().Location,"--hold"){
            UseShellExecute=false,CreateNoWindow=true
        };
        using(var hold=Process.Start(infoHold))
        using(var installer=old.StartHandoff(hold.Id,reopen)) {
            Check(!installer.WaitForExit(450),"installer waits without terminating the caller");
            Check(installer.WaitForExit(90000) && installer.ExitCode==0,"signed silent upgrade completed");
        }
        Check(Updater.MatchesInstall(folder,folder,m.version,m.Number),"installed version marker advanced");
        Check(File.Exists(Path.Combine(folder,"reopen.test"))==reopen,"honour reopen choice");
        new Updater(temp,m.Number).CleanSetup();
        Check(!File.Exists(old.SetupPath) && !File.Exists(Path.Combine(temp,"setup-v2.attempt")),"new version retires setup and attempt marker");
    }
#endif
    public static int Main(string[] args) {
        try {
#if SETUP_FIXTURE
            if(args.Length==1 && args[0]=="--hold"){System.Threading.Thread.Sleep(1850);return 0;}
#endif
            var dir=Path.GetFullPath(args[0]);
            var temp=Path.GetFullPath(".work/SetupCheck-"+Guid.NewGuid().ToString("N"));
            var json=File.ReadAllBytes(Path.Combine(dir,Updater.SetupHeader));
            var m=UpdateManifest.ParseSetup(json);
            string file=Path.Combine(dir,"Velvet-Setup-"+m.version+"-x64.exe");
#if SETUP_FIXTURE
            if(args[3]=="0")Verify(temp,file,json,false,false);
            Handoff(temp,file,json,args[1],args[2],args[3]=="1");
#else
            Verify(temp,file,json,args.Contains("--online"),args.Contains("--api"));
#endif
            if(Directory.Exists(temp))Directory.Delete(temp);
            return 0;
        } catch(Exception ex) {
            Console.Error.WriteLine(ex);
            return 1;
        }
    }
}
