using System;
using System.IO;
using System.IO.Compression;
using System.Globalization;
using System.Reflection;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;

[DataContract]
internal sealed class UpdateManifest {
    [DataMember(IsRequired=true)] public string format { get; private set; }
    [DataMember(IsRequired=true)] public string version { get; private set; }
    [DataMember(IsRequired=true)] public long bytes { get; private set; }
    [DataMember(IsRequired=true)] public string sha256 { get; private set; }
    [DataMember(IsRequired=true)] public string signature { get; private set; }
    public Version Number { get { return Version.Parse(version); } }
    public const int Limit = 96 * 1024 * 1024;
    public const int HeaderLimit = 8192;
    public static string Hash(Stream stream) {
        using (var hash = SHA256.Create()) {
            return BitConverter.ToString(hash.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
        }
    }
    // Only the four canonical fields are signed. No server-provided URL,
    // file name or command is ever used to select an executable.
    public const int SetupLimit = 499999999;
    public static UpdateManifest Parse(byte[] json) {
        return Verify(json,"velvet-win-x64-v1","Velvet.UpdateKey",Limit);
    }
    public static UpdateManifest ParseSetup(byte[] json) {
        return Verify(json,"velvet-win-setup-x64-v2","Velvet.UpdateKeyV2",SetupLimit);
    }
    // A proxy can return an error page with HTTP 200. Treat invalid JSON and
    // missing required fields as verification errors in both transports.
    internal static T Decode<T>(byte[] json,int limit) {
        if (json == null || json.Length == 0 || json.Length > limit) throw new InvalidDataException();
        try {
            using (var data = new MemoryStream(json,false))
                return (T)new DataContractJsonSerializer(typeof(T)).ReadObject(data);
        } catch (SerializationException ex) {
            throw new InvalidDataException("更新信息格式无效",ex);
        }
    }
    static UpdateManifest Verify(byte[] json,string expected,string resource,int limit) {
        var m = Decode<UpdateManifest>(json,HeaderLimit);
        if (m == null || m.format != expected || m.bytes <= 0 || m.bytes > limit ||
            !Regex.IsMatch(m.version??"", @"\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
            m.Number.ToString(3) != m.version || !Regex.IsMatch(m.sha256??"", @"\A[a-f0-9]{64}\z") ||
            !Regex.IsMatch(m.signature??"", @"\A[A-Za-z0-9+/]{512}\z")) throw new InvalidDataException();
        byte[] payload = Encoding.UTF8.GetBytes(m.format+"\n"+m.version+"\n"+
            m.bytes.ToString(CultureInfo.InvariantCulture)+"\n"+m.sha256+"\n");
        using (var key = Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))
        using (var reader = new StreamReader(key))
        using (var rsa = new RSACryptoServiceProvider(new CspParameters(24))) {
            rsa.PersistKeyInCsp = false;
            rsa.FromXmlString(reader.ReadToEnd());
            if (!rsa.PublicOnly || rsa.KeySize != 3072 ||
                !rsa.VerifyData(payload,CryptoConfig.MapNameToOID("SHA256"),Convert.FromBase64String(m.signature))) {
                throw new InvalidDataException("发布签名无效");
            }
        }
        return m;
    }
}

[DataContract]
internal sealed class ReleaseAsset {
    [DataMember] public long id { get; private set; }
    [DataMember] public string name { get; private set; }
    [DataMember] public string state { get; private set; }
    [DataMember] public long size { get; private set; }
}

[DataContract]
internal sealed class PublicRelease {
    [DataMember(IsRequired=true)] public string tag_name { get; private set; }
    [DataMember(IsRequired=true)] public bool draft { get; private set; }
    [DataMember(IsRequired=true)] public bool prerelease { get; private set; }
    [DataMember(IsRequired=true)] public ReleaseAsset[] assets { get; private set; }
}

internal sealed partial class Updater {
    internal const string Package = "Velvet-Windows-x64.zip";
    internal const string Header = "velvet-update.json";
    const string Releases = "https://github.com/HeGuanhao/Velvet-Companion/releases/";
    const string ReleaseApi = "https://api.github.com/repos/HeGuanhao/Velvet-Companion/releases/";
    internal const string Feed = Releases + "latest/download/" + Header;
    internal static readonly string[] Files = {
        "Velvet.exe", "assets/Velvet.html", "README.txt", "THIRD-PARTY.txt",
        "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.Wpf.dll", "WebView2Loader.dll",
        "WebView2-LICENSE.txt", "WebView2-NOTICE.txt"
    };
    internal readonly string Root;
    internal readonly Version Current;
    internal bool Downloaded;
    internal bool ManualAvailable;
    internal const string ReleasePage=Releases+"latest";
    internal Updater(string root, Version current) {
        Root = Path.GetFullPath(root);
        Current = current;
    }
    internal static Updater Installed() {
        var version = Assembly.GetExecutingAssembly().GetName().Version;
        return new Updater(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "VelvetCompanion","Updates"),new Version(version.ToString(3)));
    }
    internal bool Automatic {
        get { return !File.Exists(Path.Combine(Root,"manual")); }
        set {
            Directory.CreateDirectory(Root);
            var flag = Path.Combine(Root,"manual");
            if (value) File.Delete(flag);
            else File.WriteAllText(flag,"");
        }
    }
    internal static bool Trusted(Uri url) {
        if (!url.IsAbsoluteUri || url.Scheme != "https" || !url.IsDefaultPort || url.UserInfo.Length != 0) return false;
        return url.Host == "github.com" || url.Host == "release-assets.githubusercontent.com" ||
            url.Host == "objects.githubusercontent.com" || url.Host == "api.github.com";
    }
    static byte[] ReadLimited(Stream input,long limit) {
        using (var output = new MemoryStream()) {
            byte[] buffer = new byte[65536];
            int n;
            while ((n=input.Read(buffer,0,buffer.Length))>0) {
                if (output.Length + n > limit) throw new InvalidDataException();
                output.Write(buffer,0,n);
            }
            return output.ToArray();
        }
    }
    static HttpWebRequest Request(Uri url,string method,string accept,int timeout) {
        if (!Trusted(url)) throw new InvalidDataException("更新来源无效");
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        var req = (HttpWebRequest)WebRequest.Create(url);
        req.UserAgent = "Velvet-Companion";
        req.Method = method;
        req.Accept = accept;
        req.AllowAutoRedirect = false;
        req.UseDefaultCredentials = false;
        req.Timeout = timeout;
        req.ReadWriteTimeout = 45000;
        req.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
        return req;
    }
    static bool Redirected(int status) {
        return status==301 || status==302 || status==303 || status==307 || status==308;
    }
    static Uri Destination(Uri url,string location) {
        Uri next;
        if (String.IsNullOrWhiteSpace(location) || !Uri.TryCreate(url,location,out next) || !Trusted(next))
            throw new InvalidDataException("更新跳转无效");
        return next;
    }
    static byte[] Get(string address,long limit,bool metadata=false) {
        byte[] result=null;
        Fetch(address,limit,metadata,(stream,length)=>result=ReadLimited(stream,limit));
        return result;
    }
    static void Fetch(string address,long limit,bool metadata,Action<Stream,long> consume) {
        var url = new Uri(address);
        for (int hop=0;hop<6;hop++) {
            int timeout=metadata?9000:limit<=UpdateManifest.HeaderLimit?7500:url.Host=="github.com"?18000:45000;
            var req=Request(url,"GET",metadata?"application/vnd.github+json":"application/octet-stream",timeout);
            using (var response = (HttpWebResponse)req.GetResponse()) {
                int status = (int)response.StatusCode;
                if (Redirected(status)) {
                    url = Destination(url,response.Headers["Location"]);
                    continue;
                }
                if (status!=200 || response.ContentLength>limit) throw new InvalidDataException();
                using (var input = response.GetResponseStream()) consume(input,response.ContentLength);
                return;
            }
        }
        throw new InvalidDataException();
    }
    static void Ordinary(string path) {
        if ((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0) throw new InvalidDataException();
    }
    static byte[] ReadFile(string path,long limit) {
        Ordinary(path);
        using (var s=File.OpenRead(path)) return ReadLimited(s,limit);
    }
    static void VerifyPayload(UpdateManifest m,byte[] data) {
        if (data.LongLength!=m.bytes) throw new InvalidDataException("文件长度不符");
        using (var s=new MemoryStream(data,false)) {
            if (UpdateManifest.Hash(s)!=m.sha256) throw new InvalidDataException("文件摘要不符");
        }
    }
    // Match only the nine exact names in the Windows distribution. Write to
    // known paths derived from the compiled list, never a name from a ZIP.
    internal static void CheckArchive(byte[] bytes,string dest,bool extract) {
        using (var stream = new MemoryStream(bytes,false))
        using (var zip = new ZipArchive(stream,ZipArchiveMode.Read,false)) {
            if (zip.Entries.Count!=Files.Length) throw new InvalidDataException();
            long total=0;
            foreach (string name in Files) {
                var entry = zip.Entries.SingleOrDefault(e=>e.FullName=="Velvet/"+name);
                if (entry==null || entry.Length<=0 || entry.Length>UpdateManifest.Limit) throw new InvalidDataException();
                total+=entry.Length;
                if (total>UpdateManifest.Limit*2) throw new InvalidDataException();
            }
            if (extract) Directory.CreateDirectory(Path.Combine(dest,"assets"));
            Ordinary(dest);
            Ordinary(Path.Combine(dest,"assets"));
            if (!extract && (Directory.GetFileSystemEntries(dest).Length!=Files.Length ||
                Directory.GetFileSystemEntries(Path.Combine(dest,"assets")).Length!=1)) throw new InvalidDataException();
            foreach (string name in Files) {
                var entry=zip.GetEntry("Velvet/"+name);
                string path=Path.Combine(dest,name);
                using (var data=entry.Open()) {
                    if (extract) {
                        using (var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                            byte[] buffer=new byte[65536];
                            int n;
                            while ((n=data.Read(buffer,0,buffer.Length))>0) {
                                if (output.Length+n>entry.Length) throw new InvalidDataException();
                                output.Write(buffer,0,n);
                            }
                            if (output.Length!=entry.Length) throw new InvalidDataException();
                        }
                    } else {
                        Ordinary(path);
                        using (var existing=File.OpenRead(path)) {
                            if (existing.Length!=entry.Length || UpdateManifest.Hash(data)!=UpdateManifest.Hash(existing))
                                throw new InvalidDataException("安装文件已改变");
                        }
                    }
                }
            }
        }
    }
    string Marker(Version version) { return Path.Combine(Root,"v"+version.ToString(3)); }
    string Slot(Version number) {
        string marker=Marker(number);
        if (!File.Exists(marker)) return null;
        var id=Encoding.ASCII.GetString(ReadFile(marker,32));
        if (!Regex.IsMatch(id,@"\A[a-f0-9]{32}\z")) throw new InvalidDataException();
        return Path.Combine(Root,"payload-"+id);
    }
    string Validate(string slot,Version number) {
        Ordinary(Root);
        Ordinary(slot);
        var m = UpdateManifest.Parse(ReadFile(Path.Combine(slot,Header),UpdateManifest.HeaderLimit));
        if (m.Number!=number || m.Number<=Current) throw new InvalidDataException();
        byte[] data=ReadFile(Path.Combine(slot,Package),m.bytes);
        VerifyPayload(m,data);
        string dest=Path.Combine(slot,"Velvet");
        CheckArchive(data,dest,false);
        return Path.Combine(dest,"Velvet.exe");
    }
    internal void Stage(byte[] json,byte[] payload) {
        var manifest=UpdateManifest.Parse(json);
        if (manifest.Number<=Current) throw new InvalidDataException("仅接受新版本");
        VerifyPayload(manifest,payload);
        Directory.CreateDirectory(Root);
        Ordinary(Root);
        // Publish only a tiny marker atomically. Windows may hold a handle
        // to a newly inspected EXE, preventing a directory rename.
        string id=Guid.NewGuid().ToString("N");
        string final=Marker(manifest.Number),flag=Path.Combine(Root,id+".tmp");
        string temp=Path.Combine(Root,"payload-"+id);
        bool committed=false;
        Directory.CreateDirectory(temp);
        try {
            File.WriteAllBytes(Path.Combine(temp,Header),json);
            File.WriteAllBytes(Path.Combine(temp,Package),payload);
            string dest=Path.Combine(temp,"Velvet");
            CheckArchive(payload,dest,true);
            if (AssemblyName.GetAssemblyName(Path.Combine(dest,"Velvet.exe")).Version.ToString(3)!=manifest.version)
                throw new InvalidDataException("程序版本不符");
            File.WriteAllText(flag,id,Encoding.ASCII);
            if (File.Exists(final)) {
                Ordinary(final);
                File.Replace(flag,final,null);
            } else File.Move(flag,final);
            committed=true;
        } finally {
            if (!committed) {
                if (File.Exists(flag)) File.Delete(flag);
                if (Directory.Exists(temp)) Directory.Delete(temp,true);
            }
        }
    }
    // The public API is a fallback transport, never a source of trust.
    // Construct a fixed-repository URL with a numeric asset ID only.
    static PublicRelease Release(byte[] data,UpdateManifest m) {
        var r=UpdateManifest.Decode<PublicRelease>(data,256*1024);
        if(r==null || r.assets==null || r.draft || r.prerelease ||
            !Regex.IsMatch(r.tag_name??"", @"\Av[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
            (m!=null && r.tag_name!="v"+m.version)) throw new InvalidDataException();
        if("v"+Version.Parse(r.tag_name.Substring(1))!=r.tag_name)throw new InvalidDataException();
        return r;
    }
    internal static long SelectAsset(byte[] data,UpdateManifest m) {
        return AssetId(Release(data,m),m==null?Header:Package,m);
    }
    static long AssetId(PublicRelease r,string name,UpdateManifest m) {
        var matches=r.assets.Where(a=>a!=null && a.name==name).Take(2).ToArray();
        if(matches.Length!=1)throw new InvalidDataException("更新文件缺失或重名");
        var item=matches[0];
        if(item.id<=0 || item.state!="uploaded" || item.size<=0 ||
            (m==null ? item.size>UpdateManifest.HeaderLimit : item.size!=m.bytes)) throw new InvalidDataException();
        return item.id;
    }
    internal static byte[] FromApi(UpdateManifest m) {
        string path=m==null?"latest":"tags/v"+m.version;
        long id=SelectAsset(Get(ReleaseApi+path,256*1024,true),m);
        return Get(ReleaseApi+"assets/"+id.ToString(CultureInfo.InvariantCulture),
            m==null ? UpdateManifest.HeaderLimit : m.bytes);
    }
    internal static byte[] RemoteHeader() {
        try { return Get(Feed,UpdateManifest.HeaderLimit); }
        catch(WebException e) { if(e.Response!=null)e.Response.Close(); return FromApi(null); }
    }
    internal static byte[] RemotePackage(UpdateManifest m) {
        try { return Get(Releases+"download/v"+m.version+"/"+Package,m.bytes); }
        catch(WebException e) { if(e.Response!=null)e.Response.Close(); return FromApi(m); }
    }
    // A setup-only release is a notification, never a program to fetch
    // or execute here. A signed package always takes the verification path.
    internal static Version SetupVersion(byte[] json) {
        var r=Release(json,null);
        if(r.assets.Any(x=>x!=null&&(x.name==Header||x.name==SetupHeader)))return null;
        var version=Version.Parse(r.tag_name.Substring(1));
        var expected=InstallerName(version);
        if(r.assets.Count(x=>x!=null&&x.name==expected&&x.id>0&&x.state=="uploaded"&&x.size>0&&x.size<500000000)!=1)
            throw new InvalidDataException();
        return version;
    }
    static string InstallerName(Version v) { return "Velvet-Setup-"+v+"-x64.exe"; }

    // GitHub's public /releases/latest redirects to the release tag even
    // when anonymous REST requests are rate limited. Only accept a stable
    // tag in this repository. Never use a server-provided installer URL.
    internal static Version SetupFromPage(string location,Func<Uri,long> size) {
        string tag=Destination(new Uri(ReleasePage),location).AbsoluteUri;
        const string prefix=Releases+"tag/v";
        if(!tag.StartsWith(prefix,StringComparison.Ordinal))throw new InvalidDataException();
        string number=tag.Substring(prefix.Length);
        Version version;
        if(!Regex.IsMatch(number,@"\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
            !Version.TryParse(number,out version) || version.ToString(3)!=number)
            throw new InvalidDataException();
        long bytes=size(new Uri(Releases+"download/v"+number+"/"+InstallerName(version)));
        if(bytes<=0 || bytes>=500000000)throw new InvalidDataException();
        return version;
    }
    static long InstallerSize(Uri url) {
        for(int hop=0;hop<6;hop++){
            using(var response=(HttpWebResponse)Request(url,"HEAD","*/*",8000).GetResponse()){
                if(Redirected((int)response.StatusCode)){
                    url=Destination(url,response.Headers["Location"]);
                    continue;
                }
                if(response.StatusCode!=HttpStatusCode.OK ||
                    (url.Host!="release-assets.githubusercontent.com" && url.Host!="objects.githubusercontent.com"))
                    throw new InvalidDataException();
                return response.ContentLength;
            }
        }
        throw new InvalidDataException();
    }
    internal static Version WebSetup() {
        string location;
        using(var response=(HttpWebResponse)Request(new Uri(ReleasePage),"HEAD","*/*",8000).GetResponse()){
            if(!Redirected((int)response.StatusCode))throw new InvalidDataException();
            location=response.Headers["Location"];
        }
        return SetupFromPage(location,InstallerSize);
    }
    internal static byte[] DirectHeader() {
        try { return Get(Feed,UpdateManifest.HeaderLimit); }
        catch(WebException e){
            var response=e.Response as HttpWebResponse;
            if(response==null || response.StatusCode!=HttpStatusCode.NotFound || response.ResponseUri.Host!="github.com")throw;
            response.Close();
            return null;
        }
    }
    internal static Version Discover(Func<byte[]> metadata,Func<byte[]> direct,Func<Version> installer,out byte[] json) {
        json=null;
        try {
            var data=metadata();
            if(data!=null)return SetupVersion(data);
        } catch(WebException e) {
            if(e.Response!=null)e.Response.Close();
        }
        // Avoid asking a rate-limited API twice. A signed manifest
        // always wins, including when it is present but malformed.
        json=direct();
        return json==null?installer():null;
    }
    string CheckLegacy(bool manual,byte[] metadata) {
        byte[] json;
        Version setup=Discover(()=>metadata,DirectHeader,WebSetup,out json);
        if(setup!=null) {
            if(setup<=Current)return "当前已是最新版本  "+Current;
            ManualAvailable=true;
            return "发现绮遇 "+setup+"，本次需手动安装。请从托盘退出后用官方安装包覆盖升级，存档会保留。";
        }
        if(json==null)json=RemoteHeader();
        var m=UpdateManifest.Parse(json);
        if (m.Number<=Current) return "当前已是最新版本  "+Current;
        string slot=null;
        try { slot=Slot(m.Number); } catch (Exception) { }
        if (Directory.Exists(slot)) {
            bool intact=false;
            try { Validate(slot,m.Number); intact=true; } catch (Exception) { }
            if (intact) {
                if (File.Exists(Path.Combine(slot,"trying")) && !File.Exists(Path.Combine(slot,"ready"))) {
                    if (!manual) return "新版上次未正常启动，暂时保留当前版本。";
                    File.Delete(Path.Combine(slot,"trying"));
                }
                return "已准备好 "+m.version+"，下次启动生效。";
            }
        }
        Stage(json,RemotePackage(m));
        Downloaded=true;
        return "已验证并下载 "+m.version+"，下次启动生效。";
    }
    // A new build is healthy only after the WebView actually produced a
    // frame. On a failed first launch, keep using the last working build.
    internal string Next() {
        if (!Directory.Exists(Root)) return null;
        var versions=new List<Version>();
        foreach (string p in Directory.GetFiles(Root,"v*")) {
            Version v;
            string name=Path.GetFileName(p);
            if (Version.TryParse(name.Substring(1),out v) && v.Build>=0 && v>Current && name=="v"+v.ToString(3)) versions.Add(v);
        }
        foreach (var version in versions.OrderByDescending(v=>v)) {
            try {
                string slot=Slot(version);
                if (slot==null) continue;
                bool good=File.Exists(Path.Combine(slot,"ready"));
                if (!good && File.Exists(Path.Combine(slot,"trying"))) continue;
                string app=Validate(slot,version);
                if (!good) File.WriteAllText(Path.Combine(slot,"trying"),"");
                return app;
            } catch (Exception) { /* Damaged cache. Fall back to the next build. */ }
        }
        return null;
    }
    internal bool Redirect() {
        try {
            string file=Next();
            if (file==null) return false;
            using (var process=Process.Start(new ProcessStartInfo(file,"--activated") {
                UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(file)
            })) return process!=null;
        } catch (Exception) { return false; }
    }
    internal void Ready(string basePath) {
        string slot=Slot(Current);
        if (slot==null) return;
        string expected=Path.Combine(slot,"Velvet");
        if (!String.Equals(Path.GetFullPath(basePath).TrimEnd('\\'),expected,StringComparison.OrdinalIgnoreCase)) return;
        File.WriteAllText(Path.Combine(slot,"ready"),"");
        File.Delete(Path.Combine(slot,"trying"));
    }
}
