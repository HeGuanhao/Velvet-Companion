using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;

// Protect the profile under this Windows user. A mirrored latest revision
// avoids losing the last purchase if the primary file is damaged. If both
// copies fail validation, leave them untouched and let the game preview only.
internal sealed class ProfileStore {
    static readonly byte[] Entropy=Encoding.UTF8.GetBytes("VelvetCompanion/profile/1");
    readonly string directory,file,mirror,anchor;
    internal ProfileStore(string folder) {
        directory=folder;
        file=Path.Combine(folder,"profile.dat");
        mirror=Path.Combine(folder,"profile.bak");
        anchor=Path.Combine(folder,"imported.v1");
    }
    static ProfileState ReadFile(string path) {
        try {
            var info=new FileInfo(path);
            if(!info.Exists||info.Length>1048576||info.Length<1)return null;
            var data=ProtectedData.Unprotect(File.ReadAllBytes(path),Entropy,DataProtectionScope.CurrentUser);
            var p=InputFields.Json().Deserialize<ProfileState>(Encoding.UTF8.GetString(data));
            if(p==null||p.format!=1||p.revision<1||p.game==null||p.looks==null||p.looks.Length!=2||
                p.turns==null||p.turns.Length!=2||p.game.coins<0||p.game.version!=2)return null;
            return p;
        }catch(CryptographicException){return null;}
        catch(IOException){return null;}
        catch(InvalidOperationException){return null;}
        catch(ArgumentException){return null;}
    }
    static void Replace(string path,byte[] bytes) {
        var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                f.Write(bytes,0,bytes.Length);
                f.Flush(true);
            }
            if(File.Exists(path))File.Replace(temp,path,null);
            else File.Move(temp,path);
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
    static byte[] Protect(ProfileState p) {
        byte[] data=Encoding.UTF8.GetBytes(InputFields.Json().Serialize(p));
        return ProtectedData.Protect(data,Entropy,DataProtectionScope.CurrentUser);
    }
    internal ProfileState Load(Func<ProfileState> first,out string message) {
        Directory.CreateDirectory(directory);
        message="";
        var a=ReadFile(file);
        var b=ReadFile(mirror);
        if(a==null&&b==null) {
            if(File.Exists(file)||File.Exists(mirror)||File.Exists(anchor))
                throw new InvalidDataException("无法验证本机存档和备份");
            var initial=first();
            initial.revision=1;
            message=Save(initial);
            return initial;
        }
        // Repair the failed side only. Never rotate a damaged file over
        // the last good copy. A previous write may have stopped between them.
        if(a==null||(b!=null&&b.revision>a.revision)) {
            Replace(file,Protect(b));
            message="已从备份恢复本机存档";
            return b;
        }
        if(b==null||a.revision>b.revision) {
            Replace(mirror,Protect(a));
            message="已修复本机存档备份";
        }
        return a;
    }
    internal string Save(ProfileState state) {
        var bytes=Protect(state);
        Replace(file,bytes);
        // The primary commit succeeded. Never retry a payout if the second
        // write fails (a full disk, unavailable backup or interrupted launch).
        try {
            Replace(mirror,bytes);
            if(!File.Exists(anchor))Replace(anchor,new byte[]{1});
        }catch(IOException){return "存档已保存，备份暂不可用";}
        catch(UnauthorizedAccessException){return "存档已保存，备份暂不可用";}
        return "";
    }
}
