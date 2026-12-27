using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Text;
using System.Linq;

class UpdateTests {
    static void Expect(bool condition,string test) {
        if (!condition) throw new Exception(test);
        Console.WriteLine("OK  "+test);
    }
    static void Reject(Action action,string test) {
        bool rejected=false;
        try {action();} catch(Exception) {rejected=true;}
        Expect(rejected,test);
    }
    static int Main(string[] args) {
        try { Run(args); return 0; }
        catch(Exception error) {
            Console.WriteLine(error.GetType().Name+" "+error.HResult);
            try { Console.WriteLine(error.Message); } catch {}
            Console.WriteLine(error.StackTrace);
            return 1;
        }
    }
    static void Run(string[] args) {
        var v="{\"tag_name\":\"v0.3.2\",\"draft\":false,\"prerelease\":false,\"assets\":["+
            "{\"id\":1,\"name\":\"Velvet-Setup-0.3.2-x64.exe\",\"size\":15000000,\"state\":\"uploaded\"}]}";
        Expect(Updater.SetupVersion(Encoding.UTF8.GetBytes(v))==new Version(0,3,2),"manual installer notice");
        Expect(Updater.SetupVersion(Encoding.UTF8.GetBytes(v.Replace("Velvet-Setup-0.3.2-x64.exe",Updater.Header)))==null,"signed manifest takes priority");
        foreach(var damaged in new[]{v.Replace("false","true"),v.Replace("v0.3.2","v0.4.0"),v.Replace("uploaded","pending"),v.Replace("15000000","500000000")})
            Reject(()=>Updater.SetupVersion(Encoding.UTF8.GetBytes(damaged)),"ignore invalid installer release");
        const string tag="https://github.com/HeGuanhao/Velvet-Companion/releases/tag/v0.3.2";
        const string setup="https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Setup-0.3.2-x64.exe";
        Expect(Updater.SetupFromPage(tag,url=>url.AbsoluteUri==setup?14623674:0)==new Version(0,3,2),"fixed installer URL from latest release");
        Expect(Updater.SetupFromPage(new Uri(tag).AbsolutePath,url=>123)==new Version(0,3,2),"relative release redirect");
        foreach(var target in new[]{null,"",tag.Replace("https:", "http:"),tag.Replace("github.com","other.example"),
            tag.Replace("github.com","someone@github.com"),tag.Replace("github.com","github.com:444"),tag.Replace("HeGuanhao","Other"),
            tag+"?extra",tag+"#fragment",tag+"-beta",tag+"/more",tag.Replace("v0.","v00."),tag.Replace("0.3.2","0.3"),tag+".1"})
            Reject(()=>Updater.SetupFromPage(target,url=>123),"ignore non-canonical release redirect");
        foreach(long size in new long[]{-1,0,500000000})
            Reject(()=>Updater.SetupFromPage(tag,url=>size),"unknown or out-of-budget installer size");
        int requests=0,probes=0;
        Func<byte[]> rateLimited=()=>{requests++;throw new WebException("HTTP 403",WebExceptionStatus.ProtocolError);};
        Func<Version> page=()=>{probes++;return new Version(0,3,2);};
        byte[] header;
        var version=Updater.Discover(rateLimited,()=>null,page,out header);
        Expect(version==new Version(0,3,2)&&header==null&&probes==1&&requests==1,"rate limited + 404 uses website without retrying API");
        var badHeader=new byte[]{123,125};
        version=Updater.Discover(rateLimited,()=>badHeader,page,out header);
        Expect(version==null&&header==badHeader&&probes==1,"do not replace a signed feed with the manual path");
        Reject(()=>UpdateManifest.Parse(header),"reject invalid signed feed on fallback");
        Reject(()=>Updater.Discover(rateLimited,()=>{throw new WebException("offline");},page,out header),"unreachable is not 404");
        Reject(()=>Updater.Discover(()=>Encoding.UTF8.GetBytes(v.Replace("false","true")),()=>null,page,out header),"no fallback on invalid release data");
        Expect(probes==1,"invalid responses do not produce update notices");
        if(args.Contains("--installer")){
            if(args.Contains("--online")){
                version=Updater.Discover(rateLimited,Updater.DirectHeader,Updater.WebSetup,out header);
                Expect(header==null&&version!=null,"live installer-only fallback v"+version);
            }
            return;
        }
        bool online=args.Contains("--online");
        bool api=args.Contains("--api");
        string dir=Path.GetFullPath(args[0]);
        string temp=Path.GetFullPath(".work/update-fixtures/"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        var updater=new Updater(Path.Combine(temp,"Updates"),new Version("0.1.99"));
        byte[] json=api?Updater.FromApi(null):online?Updater.RemoteHeader():File.ReadAllBytes(Path.Combine(dir,Updater.Header));
        UpdateManifest manifest=UpdateManifest.Parse(json);
        byte[] package=api?Updater.FromApi(manifest):online?Updater.RemotePackage(manifest):File.ReadAllBytes(Path.Combine(dir,Updater.Package));
        Console.WriteLine("Velvet "+manifest.version+"  "+manifest.sha256);
        if(online) {
            Expect(File.ReadAllBytes(Path.Combine(dir,Updater.Header)).SequenceEqual(json),"remote signed header");
            Expect(File.ReadAllBytes(Path.Combine(dir,Updater.Package)).SequenceEqual(package),"remote Windows ZIP");
        }
        Expect(updater.Next()==null && updater.Automatic,"fresh profile");
        string metadata="{\"tag_name\":\"v"+manifest.version+"\",\"draft\":false,\"prerelease\":false,"+
            "\"assets\":[{\"id\":23,\"name\":\"velvet-update.json\",\"size\":735,\"state\":\"uploaded\"},"+
            "{\"id\":45,\"name\":\"Velvet-Windows-x64.zip\",\"size\":"+manifest.bytes+",\"state\":\"uploaded\"}]}";
        Expect(Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata),null)==23,"public API manifest asset");
        Expect(Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata),manifest)==45,"public API package asset");
        Reject(()=>Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata.Replace("false","true")),null),"unpublished API release");
        Reject(()=>Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata.Replace("uploaded","pending")),manifest),"pending API asset");
        Reject(()=>Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata.Replace(manifest.version,"98.7.6")),manifest),"wrong API tag");
        Reject(()=>Updater.SelectAsset(Encoding.UTF8.GetBytes(metadata.Replace("735","999999")),null),"oversize API header");
        updater.Automatic=false;
        Expect(!updater.Automatic,"opt out of network checks");
        updater.Automatic=true;
        Expect(!Updater.Trusted(new Uri("http://github.com/")) &&
            !Updater.Trusted(new Uri("https://github.com.invalid/")) &&
            !Updater.Trusted(new Uri("https://github.com:1234/")) &&
            !Updater.Trusted(new Uri("https://x@github.com/")) &&
            Updater.Trusted(new Uri(Updater.Feed)),"HTTPS release host allow-list");
        string source=Encoding.UTF8.GetString(json);
        Reject(()=>UpdateManifest.Parse(Encoding.UTF8.GetBytes(source.Replace(manifest.version,"9.9.9"))),"unsigned version");
        Reject(()=>UpdateManifest.Parse(Encoding.UTF8.GetBytes(source.Replace(manifest.sha256,new string('b',64)))),"modified digest");
        Reject(()=>UpdateManifest.Parse(new byte[8193]),"manifest size limit");
        var bad=(byte[])package.Clone();
        bad[bad.Length/2]^=1;
        Reject(()=>updater.Stage(json,bad),"damaged package");
        Reject(()=>updater.Stage(json,new byte[1]),"truncated package");
        Reject(()=>new Updater(updater.Root,manifest.Number).Stage(json,package),"already installed version");
        Reject(()=>new Updater(updater.Root,new Version("99.0.0")).Stage(json,package),"downgrade");
        using (var ms=new MemoryStream()) {
            using (var z=new ZipArchive(ms,ZipArchiveMode.Create,true)) {
                foreach(var name in Updater.Files) {
                    var e=z.CreateEntry(name=="Velvet.exe"?"Velvet/../../outside":"Velvet/"+name);
                    using(var s=e.Open())s.WriteByte(1);
                }
            }
            Reject(()=>Updater.CheckArchive(ms.ToArray(),Path.Combine(temp,"unsafe"),true),"unlisted ZIP entry");
            Expect(!File.Exists(Path.Combine(temp,"outside")),"no extraction beyond staging");
        }
        Expect(updater.Next()==null,"bad packages never activated");
        updater.Stage(json,package);
        string exe=updater.Next();
        Expect(exe!=null && File.Exists(exe),"verified update selected");
        Expect(updater.Next()==null,"failed first boot falls back");
        updater.Stage(json,package);
        exe=updater.Next();
        Expect(exe!=null,"fresh staging after failed launch");
        var current=new Updater(updater.Root,manifest.Number);
        if (args.Contains("--launch")) {
            string logs=Path.Combine(temp,"checks");
            Directory.CreateDirectory(logs);
            using (var p=Process.Start(new ProcessStartInfo(exe,"--check") {
                WorkingDirectory=logs,UseShellExecute=false,WindowStyle=ProcessWindowStyle.Hidden
            })) {
                Expect(p.WaitForExit(165000) && p.ExitCode==0 &&
                    File.ReadAllText(Path.Combine(logs,"check.log")).Contains("OK "),"staged EXE opened and exercised desktop mode");
            }
        }
        current.Ready(Path.GetDirectoryName(exe));
        Expect(updater.Next()==exe && current.Next()==null,"healthy install reused without relaunch loop");
        File.AppendAllText(Path.Combine(Path.GetDirectoryName(exe),"assets","Velvet.html"),"modified");
        Expect(updater.Next()==null,"changed installed files rejected");
        Console.WriteLine("All update checks passed.");
    }
}
