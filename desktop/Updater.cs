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
    public static UpdateManifest Parse(byte[] json) {
        if (json == null || json.Length > HeaderLimit) throw new InvalidDataException();
        UpdateManifest m;
        using (var data = new MemoryStream(json,false)) {
            m = (UpdateManifest)new DataContractJsonSerializer(typeof(UpdateManifest)).ReadObject(data);
        }
        if (m == null || m.format != "velvet-win-x64-v1" || m.bytes <= 0 || m.bytes > Limit ||
            !Regex.IsMatch(m.version??"", @"\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
            m.Number.ToString(3) != m.version || !Regex.IsMatch(m.sha256??"", @"\A[a-f0-9]{64}\z") ||
            (m.signature??"").Length != 512) throw new InvalidDataException();
        byte[] payload = Encoding.UTF8.GetBytes(m.format+"\n"+m.version+"\n"+
            m.bytes.ToString(CultureInfo.InvariantCulture)+"\n"+m.sha256+"\n");
        using (var key = Assembly.GetExecutingAssembly().GetManifestResourceStream("Velvet.UpdateKey"))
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

internal sealed class Updater {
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
    static byte[] Get(string address,long limit,bool metadata=false) {
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        var url = new Uri(address);
        for (int hop=0;hop<6;hop++) {
            if (!Trusted(url)) throw new InvalidDataException("更新来源无效");
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = "Velvet-Companion";
            req.Method = "GET";
            req.Accept = metadata ? "application/vnd.github+json" : "application/octet-stream";
            req.AllowAutoRedirect = false;
            req.UseDefaultCredentials = false;
            req.Timeout = url.Host=="github.com" ? (limit<=UpdateManifest.HeaderLimit?7500:18000) : 45000;
            req.ReadWriteTimeout = 45000;
            req.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
            using (var response = (HttpWebResponse)req.GetResponse()) {
                int status = (int)response.StatusCode;
                if (status==301 || status==302 || status==303 || status==307 || status==308) {
                    url = new Uri(url,response.Headers["Location"]);
                    continue;
                }
                if (status!=200 || response.ContentLength>limit) throw new InvalidDataException();
                using (var input = response.GetResponseStream()) return ReadLimited(input,limit);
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
    internal static long SelectAsset(byte[] data,UpdateManifest m) {
        PublicRelease r;
        using (var s=new MemoryStream(data,false)) {
            r=(PublicRelease)new DataContractJsonSerializer(typeof(PublicRelease)).ReadObject(s);
        }
        if(r==null || r.assets==null || r.draft || r.prerelease ||
            !Regex.IsMatch(r.tag_name??"", @"\Av[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
            (m!=null && r.tag_name!="v"+m.version)) throw new InvalidDataException();
        string name=m==null?Header:Package;
        var item=r.assets.SingleOrDefault(a=>a!=null && a.name==name);
        if(item==null || item.id<=0 || item.state!="uploaded" || item.size<=0 ||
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
        catch(WebException) { return FromApi(null); }
    }
    internal static byte[] RemotePackage(UpdateManifest m) {
        try { return Get(Releases+"download/v"+m.version+"/"+Package,m.bytes); }
        catch(WebException) { return FromApi(m); }
    }
    // A setup-only release is a notification, never a program to fetch
    // or execute here. A signed package always takes the verification path.
    internal static Version SetupVersion(byte[] json) {
        PublicRelease r;
        using(var s=new MemoryStream(json,false))
            r=(PublicRelease)new DataContractJsonSerializer(typeof(PublicRelease)).ReadObject(s);
        if(r==null||r.assets==null||r.prerelease||r.draft||
            !Regex.IsMatch(r.tag_name??"", @"\Av[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z"))throw new InvalidDataException();
        if(r.assets.Any(x=>x!=null&&x.name==Header))return null;
        var version=Version.Parse(r.tag_name.Substring(1));
        var expected="Velvet-Setup-"+version+"-x64.exe";
        if(r.assets.Count(x=>x!=null&&x.name==expected&&x.id>0&&x.state=="uploaded"&&x.size>0&&x.size<500000000)!=1)
            throw new InvalidDataException();
        return version;
    }
    internal string Check(bool manual) {
        Downloaded=false;
        ManualAvailable=false;
        Version setup=null;
        try{setup=SetupVersion(Get(ReleaseApi+"latest",256*1024,true));}
        catch(WebException){ /* Old signed releases also have a direct URL. */ }
        if(setup!=null) {
            if(setup<=Current)return "当前已是最新版本  "+Current;
            ManualAvailable=true;
            return "绮遇 "+setup+" 提供 Windows 安装包，覆盖安装可保留本机存档。";
        }
        byte[] json=RemoteHeader();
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
