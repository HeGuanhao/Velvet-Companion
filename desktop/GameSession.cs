using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;

internal sealed class GameSession : InputFields {
    readonly GameRules rules=GameRules.Load();
    readonly ProfileStore store;
    readonly Func<DateTimeOffset> clock;
    ProfileState state;
    string pendingClick;
    long clickTime;
    internal GameSession(string folder,Func<DateTimeOffset> now=null) {
        store=new ProfileStore(folder);
        clock=now??(()=>DateTimeOffset.Now);
    }
    static int Day(DateTimeOffset date) { return date.Year*10000+date.Month*100+date.Day; }
    bool CanDrop(Wallet g,DateTimeOffset date) {
        int day=Day(date);
        return day>=g.petDay && (day>g.petDay || g.petCount<rules.petReward.limit)
            && date.ToUnixTimeMilliseconds()-g.lastPetCoin>=rules.petReward.seconds*1000L;
    }
    // Called by the desktop mouse handler only. The WebView cannot issue
    // a ticket or choose its value. Reactions still play during cooldown.
    internal string PetClick() {
        var date=clock();
        if(state==null||state.companion<0||!CanDrop(state.game,date))return null;
        long now=date.ToUnixTimeMilliseconds();
        if(pendingClick!=null&&now>=clickTime&&now-clickTime<5000)return null;
        clickTime=now;
        pendingClick=Guid.NewGuid().ToString("N");
        return pendingClick;
    }
    string Reply(int request,bool ok,string message) {
        return Json().Serialize(new {request,ok,message,revision=state==null?0:state.revision,profile=state});
    }
    internal string Handle(string json) {
        int token=-1;
        try{
            var data=Json().DeserializeObject(json);
            token=Int(Field(data,"request"),-1);
            var action=Text(data,"action");
            var id=Field(data,"id");
            var i=Int(Field(data,"gender"),-1);
            if(token<1||i<0||i>1)return Reply(token,false,"存档请求无效");
            var date=clock();
            long now=date.ToUnixTimeMilliseconds();
            string message="";
            if(action=="open") {
                if(state==null)state=store.Load(()=>rules.Migrate(id,now),out message);
                return Reply(token,true,message);
            }
            if(state==null||Int(Field(data,"revision"),-1)!=state.revision)
                return Reply(token,false,"记录已更新，请重新确认");
            var copy=Json().Deserialize<ProfileState>(Json().Serialize(state));
            if(!Apply(copy,action,id,i,date,now,out message))return Reply(token,false,message);
            copy.revision=checked(state.revision+1);
            string warning=store.Save(copy);
            state=copy;
            return Reply(token,true,warning.Length>0?warning:message);
        }catch(InvalidDataException){return Reply(token,false,"本机存档未通过验证");}
        catch(CryptographicException){return Reply(token,false,"无法使用此 Windows 帐户保护存档");}
        catch(IOException){return Reply(token,false,"读写存档失败，请检查磁盘空间");}
        catch(UnauthorizedAccessException){return Reply(token,false,"没有权限读写本机存档");}
        catch(Exception){return Reply(token,false,"无法处理这条存档请求");}
    }
    bool Apply(ProfileState p,string action,object id,int i,DateTimeOffset date,long now,out string message) {
        var g=p.game;
        message="无效的操作";
        if(action=="save") {
            var look=rules.Look(g,i,Field(id,"look"),false);
            if(look==null){message="请先解锁试穿的款式或动作";return false;}
            p.looks[i]=look;
            if(true.Equals(Field(id,"desktop")))p.companion=i;
            message="";
            return true;
        }
        if(action=="turn"){
            double angle=Number(id,Double.NaN,-rules.rotationLimit,rules.rotationLimit);
            if(Double.IsNaN(angle))return false;
            p.turns[i]=angle;
            message="";
            return true;
        }
        if(action=="petCoin"){
            if(pendingClick==null||pendingClick!=id as string)return false;
            pendingClick=null;
            if(i!=p.companion||now<clickTime||now-clickTime>=5000||!CanDrop(g,date))return false;
            int day=Day(date);
            g.petCount=day==g.petDay?g.petCount+1:1;
            g.petDay=day;
            g.lastPetCoin=now;
            g.coins=checked(g.coins+1);
            message="";
            return true;
        }
        if(action=="checkin"){
            string day=date.ToString("yyyy-M-d",CultureInfo.InvariantCulture);
            DateTime last;
            if(DateTime.TryParseExact(g.day,"yyyy-M-d",CultureInfo.InvariantCulture,DateTimeStyles.None,out last)&&date.Date<=last) {
                message="今天已经签过到了";
                return false;
            }
            g.day=day;
            g.coins=checked(g.coins+80);
            message="签到成功，获得 80 枚金币";
            return true;
        }
        if(action=="workwear"){
            var choice=id as string;
            if(choice!="uniform"&&choice!="own")return false;
            g.workwear=choice;
            message="";
            return true;
        }
        if(action=="job"){
            var job=rules.jobs.FirstOrDefault(q=>q.id==id as string);
            if(job==null||g.shift!=null){message="同一时间只能接一份工作";return false;}
            // Start the borrowed shift look on the correct desktop actor.
            // Keep the user's saved outfit and unlocks untouched.
            p.companion=i;
            g.shift=new JobTimer {id=job.id,gender=i,until=now+job.seconds*1000L};
            message="已接下「"+job.name+"」，离线也会计时";
            return true;
        }
        if(action=="claim"){
            if(g.shift==null||g.shift.until>now){message="暂时没有可领取的报酬";return false;}
            var job=rules.jobs.FirstOrDefault(q=>q.id==g.shift.id);
            if(job==null)return false;
            g.coins=checked(g.coins+job.pay);
            g.shift=null;
            message="完成工作，获得 "+job.pay+" 枚金币";
            return true;
        }
        if(action=="buy"){
            var product=rules.products.FirstOrDefault(q=>q.id==id as string);
            if(product==null||g.owned.Contains(product.id)){message="已拥有该商品或商品不可用";return false;}
            if(g.coins<product.price){message="金币不足，还差 "+(product.price-g.coins)+" 枚";return false;}
            g.coins-=product.price;
            product.Grant(g);
            message="「"+product.name+"」已解锁，两位角色都可以使用";
            return true;
        }
        if(action=="unlock"){
            var basket=Items(id);
            if(basket.Count<1||basket.Count>3)return false;
            var items=new List<GameRules.Piece>();
            foreach(var code in basket){
                var q=rules.pieces.FirstOrDefault(x=>x.gender==i&&x.code==code as string);
                if(q==null||q.Owned(g)||items.Any(x=>x.tab==q.tab)){message="款式已解锁或选择无效";return false;}
                items.Add(q);
            }
            int cost=items.Sum(q=>q.price);
            if(g.coins<cost){message="金币不足，还差 "+(cost-g.coins)+" 枚";return false;}
            g.coins-=cost;
            foreach(var q in items)g.Grant(q.code);
            message="已解锁 "+items.Count+" 款，可随时免费换色";
            return true;
        }
        if(action=="collect"){
            var design=rules.Design(g,i,id,false);
            if(design==null){message="请先解锁上衣和图案";return false;}
            var list=g.designs[i];
            if(list.Count>=24){message="已收藏 24 件，请先移除一件";return false;}
            var json=Json();
            var signature=json.Serialize(design);
            if(list.Any(d=>json.Serialize(d)==signature)){message="这件上衣已经收藏过了";return false;}
            list.Insert(0,design);
            message="已存入本机的自制上衣";
            return true;
        }
        if(action=="forget") {
            int k=Int(id,-1);
            if(k<0||k>=g.designs[i].Count)return false;
            g.designs[i].RemoveAt(k);
            message="已移除收藏，当前穿搭不变";
            return true;
        }
        return false;
    }
}
