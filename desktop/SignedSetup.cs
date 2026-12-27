using System;
using System.IO;
using System.Globalization;
using System.Diagnostics;
using System.Net;
using System.Linq;
using System.Text;
using Microsoft.Win32;

// The setup and portable feeds have distinct signatures and permissions.
// Only registered, current-user installations may hand off to NSIS.
internal sealed partial class Updater {
    internal const string SetupHeader="velvet-setup-v2.json";
    internal const string SetupFeed=Releases+"latest/download/"+SetupHeader;
    const string InstallKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\VelvetCompanion";
    internal Version Pending { get { return pending==null?null:pending.Number; } }
    UpdateManifest pending;
    internal void ForgetSetup() { pending=null; Downloaded=false; }
    internal string SetupPath { get { return Path.Combine(Root,"setup-v2.exe"); } }
    string Attempt { get { return Path.Combine(Root,"setup-v2.attempt"); } }

    static string ApiAsset(long id) {
        return ReleaseApi+"assets/"+id.ToString(CultureInfo.InvariantCulture);
    }
    internal static byte[] SetupFromApi(byte[] metadata,Func<string,byte[]> download) {
        var release=Release(metadata,null);
        if(!release.assets.Any(x=>x!=null && x.name==SetupHeader))return null;
        var data=download(ApiAsset(AssetId(release,SetupHeader,null)));
        var manifest=UpdateManifest.ParseSetup(data);
        if(release.tag_name!="v"+manifest.version)throw new InvalidDataException("版本与更新清单不符");
        AssetId(release,InstallerName(manifest.Number),manifest);
        return data;
    }
    // The web endpoint works even when GitHub limits anonymous API calls.
    // A malformed response is terminal. Only transport failures may fall back.
    internal static byte[] SetupFeedData(bool api,out byte[] metadata) {
        metadata=null;
        bool absent=false;
        if(!api) {
            try { return Get(SetupFeed,UpdateManifest.HeaderLimit); }
            catch(WebException ex) {
                var response=ex.Response as HttpWebResponse;
                absent=response!=null && response.StatusCode==HttpStatusCode.NotFound &&
                    response.ResponseUri.Host=="github.com";
                if(ex.Response!=null)ex.Response.Close();
            }
        }
        try { metadata=Get(ReleaseApi+"latest",256*1024,true); }
        catch(WebException ex) {
            if(!absent)throw;
            if(ex.Response!=null)ex.Response.Close();
            return null;
        }
        return SetupFromApi(metadata,address=>Get(address,UpdateManifest.HeaderLimit));
    }
    static void FetchSetup(UpdateManifest m,bool api,Action<Stream,long> consume) {
        string name=InstallerName(m.Number);
        if(!api) {
            try {
                Fetch(Releases+"download/v"+m.version+"/"+name,m.bytes,false,consume);
                return;
            } catch(WebException e) {
                if(e.Response!=null)e.Response.Close();
            }
        }
        var release=Release(Get(ReleaseApi+"tags/v"+m.version,256*1024,true),m);
        Fetch(ApiAsset(AssetId(release,name,m)),m.bytes,false,consume);
    }
    static void VerifySetup(FileStream file,UpdateManifest m) {
        if(file.Length!=m.bytes)throw new InvalidDataException("安装包长度不符");
        file.Position=0;
        if(UpdateManifest.Hash(file)!=m.sha256)throw new InvalidDataException("安装包校验失败");
    }
    static void CopySetup(Stream input,long length,FileStream file,UpdateManifest m,Action<int> report) {
        if(length>=0 && length!=m.bytes)throw new InvalidDataException("安装包长度不符");
        file.Position=0;
        file.SetLength(0);
        var buffer=new byte[65536];
        int n,progress=-1;
        while((n=input.Read(buffer,0,buffer.Length))>0) {
            if(file.Position+n>m.bytes)throw new InvalidDataException("安装包超出预期长度");
            file.Write(buffer,0,n);
            int percent=(int)(file.Position*100/m.bytes);
            if(report!=null && percent!=progress)report(progress=percent);
        }
        file.Flush(true);
        VerifySetup(file,m);
    }
    // Keep at most one installer and one in-progress download. Revalidate an
    // interrupted session against a fresh publisher signature before reuse.
    internal void StageSetup(byte[] json,Action<UpdateManifest,Action<Stream,long>> fetch,Action<int> report) {
        ForgetSetup();
        var m=UpdateManifest.ParseSetup(json);
        if(m.Number<=Current)throw new InvalidDataException("安装包版本过低");
        Directory.CreateDirectory(Root);
        Ordinary(Root);
        string path=SetupPath,part=path+".part";
        bool intact=false;
        if(File.Exists(path)){
            Ordinary(path);
            try { using(var f=File.OpenRead(path))VerifySetup(f,m); intact=true; }
            catch(InvalidDataException) { /* discard after successful replacement */ }
        }
        if(!intact){
            if(File.Exists(part)){Ordinary(part);File.Delete(part);}
            bool temporary=false;
            try {
                using(var file=new FileStream(part,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None)){
                    temporary=true;
                    bool received=false;
                    fetch(m,(stream,size)=>{CopySetup(stream,size,file,m,report);received=true;});
                    if(!received)throw new InvalidDataException("未收到安装包");
                }
                if(File.Exists(path))File.Replace(part,path,null);
                else File.Move(part,path);
                temporary=false;
            } finally {
                if(temporary && File.Exists(part)){Ordinary(part);File.Delete(part);}
            }
        }
        pending=m;
        Downloaded=true;
    }
    internal static bool MatchesInstall(string folder,string registered,string version,Version current) {
        if(version!=current.ToString(3) || String.IsNullOrWhiteSpace(registered))return false;
        folder=Path.GetFullPath(folder).TrimEnd('\\');
        if(!String.Equals(folder,registered.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))return false;
        string marker=Path.Combine(folder,"Velvet.install");
        if(!File.Exists(marker) || !File.Exists(Path.Combine(folder,"Uninstall.exe")) ||
            !File.Exists(Path.Combine(folder,"Velvet.exe")))return false;
        Ordinary(folder);
        Ordinary(marker);
        Ordinary(Path.Combine(folder,"Uninstall.exe"));
        Ordinary(Path.Combine(folder,"Velvet.exe"));
        if(new FileInfo(marker).Length>4096)return false;
        var lines=File.ReadAllLines(marker);
        return lines.Contains("[App]") && lines.Contains("Id=VelvetCompanion.Windows.v1") &&
               lines.Contains("Version="+version);
    }
    bool Registered() {
        using(var key=Registry.CurrentUser.OpenSubKey(InstallKey)){
            return key!=null && MatchesInstall(AppDomain.CurrentDomain.BaseDirectory,
                key.GetValue("InstallLocation") as string,key.GetValue("DisplayVersion") as string,Current);
        }
    }
    internal void CleanSetup() {
        if(!Directory.Exists(Root))return;
        Ordinary(Root);
        string incomplete=SetupPath+".part";
        if(File.Exists(incomplete)){Ordinary(incomplete);File.Delete(incomplete);}
        if(!File.Exists(Attempt))return;
        Version v;
        if(!Version.TryParse(Encoding.UTF8.GetString(ReadFile(Attempt,40)),out v) || v>Current)return;
        if(File.Exists(SetupPath)){Ordinary(SetupPath);File.Delete(SetupPath);}
        File.Delete(Attempt);
    }
    internal string Check(bool manual,Action<int> report) {
        ForgetSetup();
        ManualAvailable=false;
        byte[] metadata;
        var json=SetupFeedData(false,out metadata);
        if(json==null)return CheckLegacy(manual,metadata);
        var m=UpdateManifest.ParseSetup(json);
        if(m.Number<=Current)return "当前已是最新版本  "+Current;
        if(!Registered()){
            ManualAvailable=true;
            return "发现绮遇 "+m.version+"。当前程序不在已登记的安装目录，请先用正式安装包安装一次。";
        }
        if(!manual && File.Exists(Attempt) && Encoding.UTF8.GetString(ReadFile(Attempt,40))==m.version) {
            ManualAvailable=true;
            return "上次更新未完成，仍在使用 "+Current+"。请点击「检查更新」重试。";
        }
        StageOnline(json,false,report);
        return "绮遇 "+m.version+" 已下载并通过验证。";
    }
    internal void StageOnline(byte[] json,bool api,Action<int> report) {
        StageSetup(json,(info,write)=>FetchSetup(info,api,write),report);
    }
    // Rehash with sharing restricted to other readers through CreateProcess.
    // The installer obtains its path from the application's own registration.
    internal void LaunchSetup(bool reopen) {
        if(!Registered())throw new InvalidOperationException("安装目录已改变");
        using(var current=Process.GetCurrentProcess())
        using(var installer=StartHandoff(current.Id,reopen)){
            if(installer==null)throw new InvalidOperationException("无法启动安装程序");
        }
    }
    internal Process StartHandoff(int pid,bool reopen) {
        if(pending==null || pending.Number<=Current || pid<=0)throw new InvalidDataException();
        Ordinary(Root);
        Ordinary(SetupPath);
        using(var file=File.Open(SetupPath,FileMode.Open,FileAccess.Read,FileShare.Read)){
            VerifySetup(file,pending);
            string args="/S /VELVETUPDATE="+pid.ToString(CultureInfo.InvariantCulture)+
                " /FROM="+Current.ToString(3)+(reopen?" /REOPEN=1":"");
            if(File.Exists(Attempt)){Ordinary(Attempt);File.Delete(Attempt);}
            using(var flag=File.Open(Attempt,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                byte[] bytes=Encoding.UTF8.GetBytes(pending.version);
                flag.Write(bytes,0,bytes.Length);
            }
            return Process.Start(new ProcessStartInfo(SetupPath,args) {
                UseShellExecute=false,WorkingDirectory=Environment.SystemDirectory
            });
        }
    }
}
