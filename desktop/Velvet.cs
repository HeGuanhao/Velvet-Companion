using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Forms = System.Windows.Forms;
using Drawing = System.Drawing;

class Velvet : Window {
    readonly WebView2CompositionControl view = new WebView2CompositionControl();
    readonly DockPanel panel = new DockPanel();
    readonly Grid bar = new Grid { Height = 34 };
    readonly Forms.NotifyIcon tray = new Forms.NotifyIcon();
    readonly ContextMenu menu = new ContextMenu();
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly bool check,smallCheck;
    readonly WebViewCheck probe;
    readonly string profile, logs;
    bool isPet, placed, moving, pressed, rightPressed, turning;
    Point turnOrigin;
    double lastTurn;
    double heightPet=430, px,py;
    Point mouse;
    const string url="https://velvet.local/Velvet.html";

    [STAThread] public static int Main(string[] args) {
        var test=Array.IndexOf(args,"--check")>=0;
        bool original=Array.IndexOf(args,"--base")>=0;
        bool activated=Array.IndexOf(args,"--activated")>=0;
        using(var mutex=new System.Threading.Mutex(false,test?"Local\\Velvet-Check":"Local\\Velvet-Studio-v1")) {
            bool acquired;
            try { acquired=mutex.WaitOne(activated?12000:0); }
            catch(System.Threading.AbandonedMutexException) { acquired=true; }
            if(!acquired){
                if(!test)MessageBox.Show("绮遇已运行。右击桌宠或托盘图标可返回试衣间。");
                return test?2:0;
            }
            try {
                var updates=Updater.Installed();
                if(!test&&!original&&!activated&&updates.Redirect())return 0;
                var app=new Application();
                return app.Run(new Velvet(test,updates,original));
            } finally {mutex.ReleaseMutex();}
        }
    }
    readonly Updater updater;
    readonly bool originalOnly;
    readonly Button updateButton=new Button();
    readonly MenuItem automatic=new MenuItem {Header="自动下载更新，退出时安装",IsCheckable=true};
    readonly MenuItem updateMenu=new MenuItem();
    bool installOnExit,ending;
    bool checking,closed;
    GameSession session;
    public Velvet(bool testing,Updater releases,bool original) {
        check=testing;
        updater=releases;
        originalOnly=original;
        logs=check?Environment.CurrentDirectory:root;
        smallCheck=check && Array.IndexOf(Environment.GetCommandLineArgs(),"--check-small")>=0;
        if(check)probe=new WebViewCheck(logs,smallCheck && Array.IndexOf(Environment.GetCommandLineArgs(),"--check-warp")>=0);
        profile=check?Path.Combine(logs,"test-profile"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VelvetCompanion","WebView");
        Title="绮遇 Velvet";
        AllowsTransparency=true;
        WindowStyle=WindowStyle.None;
        Background=Brushes.Transparent;
        ResizeMode=ResizeMode.NoResize;
        WindowStartupLocation=WindowStartupLocation.Manual;
        Opacity=0;
        ShowActivated=!check;
        bar.Background=new SolidColorBrush(Color.FromRgb(253,246,240));
        var caption=new TextBlock{Text="  ✦    绮遇  ·  角色试衣间",VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(9,0,0,0),Foreground=Brushes.Maroon};
        bar.Children.Add(caption);
        var controls=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right};
        bar.Children.Add(controls);
        updateButton.Content="v"+updater.Current+"   检查更新";
        updateButton.Background=Brushes.Transparent;
        updateButton.Foreground=Brushes.Maroon;
        updateButton.BorderThickness=new Thickness(0);
        updateButton.Padding=new Thickness(12,6,12,6);
        updateButton.Cursor=Cursors.Hand;
        updateButton.Click+=async (s,e)=>await Updates(true);
        controls.Children.Add(updateButton);
        foreach(string name in new[]{"—","×"}){
            var b=new Button{Content=name,FontSize=16,Width=44,Height=33,Background=Brushes.Transparent,BorderThickness=new Thickness(0)};
            b.Click+=delegate{if(name=="×")Close();else WindowState=WindowState.Minimized;};
            controls.Children.Add(b);
        }
        bar.MouseLeftButtonDown+=delegate{if(Mouse.LeftButton==MouseButtonState.Pressed)DragMove();};
        DockPanel.SetDock(bar,Dock.Top);
        panel.Children.Add(bar);
        panel.Children.Add(view);
        Content=panel;
        view.DefaultBackgroundColor=Drawing.Color.Transparent;
        Mode(false);
        tray.Text="绮遇 · 右击打开菜单，按住右键横拖旋转";
        tray.Icon=Drawing.Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location);
        tray.Visible=!check;
        tray.MouseClick+=(s,e)=>Dispatcher.BeginInvoke(new Action(()=>{if(isPet)ShowMenu();else{WindowState=WindowState.Normal;Activate();}}));
        Add("打开试衣间",()=>Tell("edit"));
        Add("签到、打工和商城",()=>Tell("daily"));
        Add("切换搭档",()=>Tell("swap"));
        Add("下个姿势",()=>Tell("cycle"));
        Add("席地小憩",()=>Tell("pose:sit"));
        Add("自在站立",()=>Tell("pose:idle"));
        Add("角度复位     右键横拖旋转",()=>Tell("facing:reset"));
        Add("放大",()=>ResizePet(1.15));
        Add("缩小",()=>ResizePet(1/1.15));
        menu.Items.Add(new Separator());
        updateMenu.Header="检查更新   v"+updater.Current;
        updateMenu.Click+=async (s,e)=>await Updates(true);
        menu.Items.Add(updateMenu);
        automatic.IsChecked=updater.Automatic;
        automatic.Click+=delegate {
            try {
                updater.Automatic=automatic.IsChecked;
                if(updater.Pending!=null)installOnExit=automatic.IsChecked;
            }
            catch(Exception) {
                automatic.IsChecked=updater.Automatic;
                MessageBox.Show("无法保存更新设置。");
            }
        };
        menu.Items.Add(automatic);
        Add("退出绮遇",Close);
        PreviewMouseRightButtonDown+=(s,e)=>{
            if(!isPet||pressed)return;
            e.Handled=true;
            BeginTurn(e.GetPosition(this));
            CaptureMouse();
        };
        PreviewMouseRightButtonUp+=(s,e)=>{
            if(!isPet||!rightPressed)return;
            e.Handled=true;
            TrackTurn(e.GetPosition(this));
            bool click=EndTurn();
            ReleaseMouseCapture();
            if(click)ShowMenu();
        };
        LostMouseCapture+=(s,e)=>{
            if(IsMouseCaptured)return;
            if(rightPressed)EndTurn();
            pressed=false;
        };
        PreviewMouseLeftButtonDown+=(s,e)=>{
            if(!isPet||rightPressed)return;
            e.Handled=true;
            mouse=PointToScreen(e.GetPosition(this));
            moving=false;pressed=true;CaptureMouse();
        };
        PreviewMouseMove+=(s,e)=>{
            if(isPet&&rightPressed&&e.RightButton==MouseButtonState.Pressed){
                e.Handled=true;
                TrackTurn(e.GetPosition(this));
                return;
            }
            if(!pressed||!isPet||e.LeftButton!=MouseButtonState.Pressed)return;
            var now=PointToScreen(e.GetPosition(this));
            var d=PresentationSource.FromVisual(this).CompositionTarget.TransformFromDevice.Transform(now-mouse);
            if(!moving&&d.Length<4)return;
            moving=true;
            Left+=d.X; Top+=d.Y;
            mouse=now;
        };
        PreviewMouseLeftButtonUp+=(s,e)=>{
            if(!pressed)return;
            pressed=false;ReleaseMouseCapture();e.Handled=true;
            if(!moving)ClickPet();
            else{px=Left;py=Top;}
        };
        PreviewMouseWheel+=(s,e)=>{
            if(!isPet)return;
            e.Handled=true;
            if(pressed)moving=true;
            if(!rightPressed)ResizePet(e.Delta>0?1.08:1/1.08);
        };
        Application.Current.SessionEnding+=delegate{ending=true;};
        Closed+=delegate{
            closed=true;
            tray.Visible=false;tray.Dispose();
            view.Dispose();
            if(!check && !ending && installOnExit)StartSetup(false);
        };
        Loaded+=async (s,e)=>await Launch();
    }

    void UpdateLabel(string text) {
        updateButton.Content=text;
        updateMenu.Header=text;
    }
    bool StartSetup(bool reopen) {
        installOnExit=false;
        try { updater.LaunchSetup(reopen);return true; }
        catch(Exception) {
            MessageBox.Show("无法验证或启动安装包，已保留当前版本。请重新检查更新。","绮遇 · 版本更新");
            return false;
        }
    }
    void OfferSetup() {
        var choice=MessageBox.Show("绮遇 "+updater.Pending+" 已通过验证。现在更新并重新打开游戏吗？\n\n"+
            "是　关闭游戏，安装后自动打开。请先保存正在编辑的造型。\n"+
            "否　继续游玩，本次正常退出时安装。\n取消　本次暂不安装。",
            "绮遇 · 版本更新",MessageBoxButton.YesNoCancel,MessageBoxImage.Information,MessageBoxResult.No);
        installOnExit=choice==MessageBoxResult.No;
        if(choice==MessageBoxResult.Yes) {
            if(StartSetup(true))Close();
            else {
                updater.ForgetSetup();
                UpdateLabel("v"+updater.Current+"   重新检查更新");
            }
        }
    }
    async Task Updates(bool manual) {
        if(check || closed)return;
        if(checking) {
            if(manual)MessageBox.Show("正在检查或下载更新，完成后可以直接安装。","绮遇 · 版本更新");
            return;
        }
        if(updater.Pending!=null) {
            if(manual)OfferSetup();
            return;
        }
        checking=true;
        UpdateLabel("正在检查更新…");
        string text;
        try {
            IProgress<int> progress=new Progress<int>(n=>{
                if(!closed && checking)UpdateLabel(n==100?"正在验证安装包…":"下载更新  "+n+"%");
            });
            text=await Task.Run(()=>updater.Check(manual,progress.Report));
        } catch (InvalidDataException) {
            text="更新签名或内容校验失败，已停止安装。请核对官方发布说明，不要运行未通过验证的文件。";
        } catch (System.Net.WebException e) {
            var response=e.Response as System.Net.HttpWebResponse;
            int status=response==null?0:(int)response.StatusCode;
            if(e.Response!=null)e.Response.Close();
            text=status==403||status==429?"GitHub 暂时限制了更新请求，请稍后再试。":
                e.Status==System.Net.WebExceptionStatus.Timeout?"连接 GitHub 超时。可稍后重试，存档不受影响。":
                "暂时无法连接到更新服务。可继续离线游玩。";
        } catch (UnauthorizedAccessException) {
            text="无法访问更新目录，请检查当前 Windows 账户的文件权限。当前版本和存档已保留。";
        } catch (IOException) {
            text="更新文件未能保存，请检查磁盘空间后重试。当前版本和存档已保留。";
        } catch (Exception) {
            text="暂时无法获取更新。可继续离线游玩，稍后再试。";
        }
        checking=false;
        if(closed)return;
        if(updater.Pending!=null) {
            UpdateLabel("安装 v"+updater.Pending+" 并重启");
            if(manual)OfferSetup();
            else {
                installOnExit=automatic.IsChecked;
                tray.ShowBalloonTip(6000,"绮遇 · 更新就绪",text+
                    (installOnExit?"正常退出时自动安装，也可以在菜单中立即更新。":"可在菜单中选择安装。"),Forms.ToolTipIcon.Info);
            }
            return;
        }
        UpdateLabel("v"+updater.Current+"   检查更新");
        if(manual && updater.ManualAvailable) {
            if(MessageBox.Show(text+"\n\n是否打开 GitHub 官方发布页？","绮遇 · 版本更新",
                MessageBoxButton.YesNo,MessageBoxImage.Information,MessageBoxResult.No)==MessageBoxResult.Yes) {
                try {
                    using(var page=System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Updater.ReleasePage){UseShellExecute=true})) {}
                } catch(System.ComponentModel.Win32Exception) {
                    MessageBox.Show("无法打开浏览器。请访问 "+Updater.ReleasePage,"绮遇 · 版本更新");
                }
            }
        } else if(manual)MessageBox.Show(text,"绮遇 · 版本更新");
        else if(updater.Downloaded||updater.ManualAvailable)tray.ShowBalloonTip(4500,"绮遇 · 版本更新",text,Forms.ToolTipIcon.Info);
    }

    // Work in logical pixels so that the drag distance follows the size
    // of the pet at any monitor DPI. Keep a right click for the context menu.
    void BeginTurn(Point point){
        rightPressed=true;
        turning=false;
        turnOrigin=point;
        lastTurn=0;
    }
    void TrackTurn(Point point){
        if(!rightPressed)return;
        var dx=point.X-turnOrigin.X;
        if(!turning&&Math.Abs(dx)<SystemParameters.MinimumHorizontalDragDistance)return;
        turning=true;
        Cursor=Cursors.SizeWE;
        double delta=dx*3.1/Math.Max(140,Width);
        if(Math.Abs(lastTurn-delta)<.003)return;
        lastTurn=delta;
        Tell("facing:"+delta.ToString("0.0000",System.Globalization.CultureInfo.InvariantCulture));
    }
    bool EndTurn(){
        bool click=rightPressed&&!turning;
        rightPressed=false;
        if(turning)Tell("facing:save");
        turning=false;
        Cursor=null;
        return click;
    }
    void ShowMenu() {
        menu.Placement=System.Windows.Controls.Primitives.PlacementMode.MousePoint;
        menu.PlacementTarget=this;
        menu.IsOpen=true;
    }
    void Add(string title,Action click){
        var item=new MenuItem { Header=title };
        item.Click+=delegate{click();};
        menu.Items.Add(item);
    }
    void Tell(string text){if(view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsString(text);}
    void ClickPet(){
        if(!isPet||closed)return;
        var ticket=session.PetClick();
        Tell(ticket==null?"react":"react:"+ticket);
    }
    void ResizePet(double scale){
        var before=heightPet;
        heightPet=Math.Min(SystemParameters.WorkArea.Height*.95,Math.Max(215,scale*heightPet));
        px=Left-(heightPet-before)*.35;
        py=Top+before-heightPet;
        Mode(true);
    }
    void Mode(bool pet) {
        var work=SystemParameters.WorkArea;
        if(!pet&&rightPressed){EndTurn();ReleaseMouseCapture();}
        isPet=pet;
        Topmost=pet&&!check;
        ShowInTaskbar=!pet&&!check;
        bar.Visibility=pet?Visibility.Collapsed:Visibility.Visible;
        if(pet){
            Width=Math.Round(heightPet*.70);Height=heightPet;
            if(!placed){px=work.Right-Width-15;py=work.Bottom-Height+11;placed=true;}
            if(!check){Left=px;Top=py;}
        }else{
            // Limit offscreen WARP memory in the isolated two-launch migration test.
            Width=Math.Min(smallCheck?880:1340,work.Width*.94);Height=Math.Min(smallCheck?650:890,work.Height*.94);
            if(!check){Left=work.Left+(work.Width-Width)/2;Top=work.Top+(work.Height-Height)/2;}
        }
        if(check){Left=-6400;Top=-4400;}
    }
    void Error(Exception ex){
        if(check)File.WriteAllText(Path.Combine(logs,"check-error.txt"),ex.ToString());
        else MessageBox.Show("打开绮遇失败。请检查 Microsoft Edge WebView2 运行时及游戏文件。\n"+ex.Message);
        Application.Current.Shutdown(1);
    }
    async Task Launch(){
        try{
            if(check)probe.Log("verify bundled assets");
            using(var source=File.OpenRead(Path.Combine(root,"assets","Velvet.html"))){
                var hash=await Task.Run(()=>UpdateManifest.Hash(source));
                if(hash!=BuildInfo.AssetHash)throw new InvalidDataException("游戏资源验证失败，请用原安装包修复。");
            }
            var saves=check?Path.Combine(logs,"test-saves"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VelvetCompanion","Saves");
            session=new GameSession(saves);
            if(check)await probe.Attach(profile,env=>view.EnsureCoreWebView2Async(env));
            else {
                var env=await CoreWebView2Environment.CreateAsync(null,profile);
                await view.EnsureCoreWebView2Async(env);
            }
            var core=view.CoreWebView2;
            core.IsMuted=check || WindowState==WindowState.Minimized;
            StateChanged+=delegate{
                if(closed)return;
                bool hidden=WindowState==WindowState.Minimized;
                core.IsMuted=check || hidden;
                Tell(hidden?"music:hide":"music:show");
            };
            core.SetVirtualHostNameToFolderMapping("velvet.local",Path.Combine(root,"assets"),CoreWebView2HostResourceAccessKind.Deny);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            core.NavigationStarting+=(s,e)=>{if(!String.Equals(e.Uri,url,StringComparison.OrdinalIgnoreCase))e.Cancel=true;};
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=url)return;
                string data;
                try {data=e.TryGetWebMessageAsString();}catch(ArgumentException){return;}
                if(data==null)return;
                if(data.StartsWith("profile:",StringComparison.Ordinal)){
                    if(data.Length<=512*1024+8)core.PostWebMessageAsJson(session.Handle(data.Substring(8)));
                    return;
                }
                if(data=="studio"||data=="pet"){
                    if(check){checkTransitions++;probe.Log("mode "+data);}
                    Mode(data=="pet");
                    if(WindowState==WindowState.Minimized)Tell("music:hide");
                    Opacity=1;
                    if(!isPet&&!check)Activate();
                }else if(data=="error")Error(new InvalidOperationException("无法初始化 3D 角色"));
            };
            if(check){
                // Set the test budget before the first WebGL buffer allocation.
                if(smallCheck)await probe.Step("set small render budget",()=>core.AddScriptToExecuteOnDocumentCreatedAsync(
                    "if(window===top && location.origin==='https://velvet.local')window.velvetSmallCheck=true;"));
                core.ProcessFailed+=(s,e)=>probe.Log("WebView process failed "+e.ProcessFailedKind);
                core.NavigationCompleted+=(s,e)=>probe.Log("navigation "+(e.IsSuccess?"ok":e.WebErrorStatus.ToString()));
                probe.Log("navigate game");
            }
            core.Navigate(url);
            for(int i=0;i<620&&Opacity==0&&!closed;i++)await Task.Delay(100);
            if(closed)return;
            if(Opacity==0)throw new TimeoutException("角色载入超时");
            if(check){
                probe.Log("loaded");
                await Verify();
            }else if(!originalOnly){
                try { updater.Ready(root); } catch(Exception) { /* Safe to return to the previous build. */ }
                try { updater.CleanSetup(); } catch(Exception) { /* Installer may still be releasing its file. */ }
                if(updater.Automatic)await Updates(false);
            }
        }catch(Exception e){Error(e);}
    }
    Task<string> Evaluate(string name,string script){
        return probe.Script(view.CoreWebView2,name,script);
    }
    // A cold WebView may still be compiling its first portrait shaders when
    // the selection buttons appear. Wait for the real save + host transition.
    async Task AwaitPet(string step){
        probe.Log("await "+step);
        for(int i=0;i<120&&!isPet&&!closed;i++)await Task.Delay(100);
        if(!isPet){
            var info=await Evaluate("mode state","[document.body.className,document.querySelector('#checkout').open,window.checkReason]");
            throw new Exception(step+" failed to enter desktop mode "+info);
        }
    }
    // The test drives a real WebView2. PostWebMessageAsString is queued, so
    // a fixed delay cannot establish that the renderer has applied a turn.
    int checkTransitions;
    async Task CheckFacing(string expected,string step){
        var clock=System.Diagnostics.Stopwatch.StartNew();
        string result="";
        do{
            // A visible turn can precede the native save. Overlapping the
            // next action with that write would trip the real profile lock.
            result=await Evaluate(step,"[Number(document.body.dataset.facing),window.checkTurn]");
            if(result=="["+expected+","+expected+"]"){
                probe.Log(step+" displayed and saved "+expected);
                return;
            }
            await Task.Delay(100);
        }while(!closed&&clock.ElapsedMilliseconds<15000);
        throw new Exception(step+" expected "+expected+" displayed/saved "+result);
    }
    async Task CheckModeApplied(int before,bool pet,string command){
        probe.Log("await mode after "+command);
        for(int i=0;i<200&&!closed&&checkTransitions==before;i++)await Task.Delay(100);
        if(isPet!=pet || checkTransitions==before)throw new Exception("Missing mode response after "+command);
    }
    async Task CheckFrame(string tag){
        var core=view.CoreWebView2;
        var frameInfo=await Evaluate("WebGL "+tag,@"(() => {
            const gl=document.getElementById('stage').getContext('webgl2');
            if(!gl || gl.isContextLost())return null;
            return [gl.drawingBufferWidth,gl.drawingBufferHeight];
        })()");
        if(frameInfo==null || frameInfo=="null")throw new Exception("WebGL unavailable during "+tag);
        var size=new System.Web.Script.Serialization.JavaScriptSerializer().Deserialize<int[]>(frameInfo);
        if(size.Length!=2 || size[0]<1 || size[1]<1 || (smallCheck && (long)size[0]*size[1]>145000))
            throw new Exception("Unexpected WebGL dimensions during "+tag+" "+frameInfo);
        probe.Log(tag+" buffer "+frameInfo);
        using(var fs=File.Create(Path.Combine(logs,"check-"+tag+".png"))){
            await probe.Step("capture "+tag,()=>core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs),60);
            fs.Position=0;
            var frame=BitmapFrame.Create(fs,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
            var sample=new TransformedBitmap(frame,new ScaleTransform(48.0/frame.PixelWidth,48.0/frame.PixelHeight));
            var pixels=new int[sample.PixelWidth*sample.PixelHeight];
            new FormatConvertedBitmap(sample,PixelFormats.Bgra32,null,0).CopyPixels(pixels,4*sample.PixelWidth,0);
            if(Array.TrueForAll(pixels,p=>p==pixels[0]))throw new Exception("Empty WebView preview during "+tag);
            probe.Log("verified "+tag);
        }
    }
    async Task Verify(){
        var renderer=await probe.Script(view.CoreWebView2,"identify renderer",@"(() => {
            const gl=document.getElementById('stage').getContext('webgl2');
            if(!gl || gl.isContextLost())return null;
            const debug=gl.getExtension('WEBGL_debug_renderer_info');
            return gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        })()",waitForFirstFrame:true);
        if(String.IsNullOrEmpty(renderer) || renderer=="null" || renderer=="\"\"")
            throw new Exception("No active WebGL renderer at startup");
        probe.Log("renderer "+renderer);
        await Evaluate("observe test responses",@"(() => {
            window.addEventListener('error',()=>window.checkReason='script error');
            window.addEventListener('unhandledrejection',()=>window.checkReason='unhandled promise');
            window.chrome.webview.addEventListener('message',({data})=>{
                if(data?.ok && data.profile)window.checkTurn=data.profile.turns[data.profile.companion];
            });
        })()");
        if(!isPet)await Evaluate("select companion","document.querySelector('[data-do=\"select:0\"]').click()");
        await AwaitPet("Character selection");
        await Evaluate("start rotation check","window.checkTurn=null");
        Tell("facing:reset");
        await CheckFacing("0","Reset facing");
        BeginTurn(new Point(30,80));
        TrackTurn(new Point(31,81));
        if(!EndTurn())throw new Exception("Right click should keep menu");
        BeginTurn(new Point(40,80));
        TrackTurn(new Point(40+Width,90));
        if(EndTurn())throw new Exception("Rotation should suppress menu");
        await CheckFacing("1.35","Right drag limit");
        await CheckFrame("right-drag");
        int before=checkTransitions;
        await Evaluate("reset pose receipt","window.checkTurn=null");
        Tell("pose:idle");
        await CheckModeApplied(before,true,"pose:idle");
        await CheckFacing("1.35","Persisted facing");
        Tell("facing:reset");
        await CheckFacing("0","Reset facing");
        bool swapped=false;
        foreach(var cmd in new[]{"pose:idle","react","pose:sit","swap","pose:idle","daily","edit"}){
            probe.Log("action "+cmd);
            bool coin=cmd=="react"&&Array.IndexOf(Environment.GetCommandLineArgs(),"--check-coins")>=0;
            if(coin){
                // A busy renderer may finish the complete CSS animation between polls.
                await Evaluate("watch coin",@"(() => {
                    const coin=document.getElementById('petCoin');
                    const watcher=new MutationObserver(()=>{
                        if(!coin.hidden){window.checkCoinShown=true;watcher.disconnect();}
                    });
                    watcher.observe(coin,{attributes:true,attributeFilter:['hidden']});
                })()");
                ClickPet();
                var clock=System.Diagnostics.Stopwatch.StartNew();
                while(await Evaluate("coin response","window.checkCoinShown===true")!="true"){
                    if(clock.ElapsedMilliseconds>=12000)throw new Exception("Pet interaction did not credit a coin");
                    await Task.Delay(70);
                }
                ClickPet(); // A quick second click must not pay again.
            }else {
                before=checkTransitions;
                Tell(cmd);
                if(cmd!="react")await CheckModeApplied(before,cmd!="daily"&&cmd!="edit",cmd);
            }
            await Task.Delay(cmd=="react"?610:1180);
            if(cmd=="swap")swapped=true;
            var tag=swapped&&cmd=="pose:idle"?"pose-idle-swapped":cmd.Replace(":","-");
            await CheckFrame(tag);
            if(cmd=="daily"){
                // Exercise the bundled, offline WebView, including an item
                // the fixture may not own. No purchase or save takes place.
                if(await Evaluate("open preview and music",@"(() => {
                    const q=s=>document.querySelector(s);
                    window.checkCoins=q('.wallet strong').textContent;
                    q('[data-do=""preview:stars""]').click();
                    q('#music').click();
                    return !q('#musicPanel').hidden && !!window.velvetFiles['audio/afternoon-window.mp3'] &&
                        q('#savebar').hidden && q('[data-do=pet]').disabled &&
                        q('[data-do=""preview:stars""]').getAttribute('aria-pressed')==='true';
                })()")!="true")throw new Exception("Missing shop preview or studio music");
                await Task.Delay(670);
                await CheckFrame("preview");
                if(await Evaluate("restore preview",@"(() => {
                    const q=s=>document.querySelector(s);
                    q('#music').click();
                    q('[data-do=stopPreview]').click();
                    return q('#musicPanel').hidden && !q('#savebar').hidden && !q('[data-do=pet]').disabled &&
                        window.checkCoins===q('.wallet strong').textContent && !q('#checkout').open;
                })()")!="true")throw new Exception("Preview did not restore the wardrobe");
            }
            if(cmd=="pose:idle"){
                probe.Log("capture WPF window");
                var bitmap=new RenderTargetBitmap((int)Width,(int)Height,96,96,PixelFormats.Pbgra32);
                bitmap.Render(this);
                var png=new PngBitmapEncoder();
                png.Frames.Add(BitmapFrame.Create(bitmap));
                using(var fs=File.Create(Path.Combine(logs,swapped?"check-window-swapped.png":"check-window.png")))png.Save(fs);
            }
        }
        if(isPet)throw new Exception("Failed to reopen wardrobe");
        await Evaluate("select shoes","document.querySelector('[data-do=\"tab:4\"]').click()");
        await Task.Delay(800);
        if(await Evaluate("shoe camera","document.body.classList.contains('shoe-view')")!="true")
            throw new Exception("Missing shoe camera");
        await CheckFrame("shoes");
        await Evaluate("full camera","document.querySelector('[data-do=\"view:full\"]').click()");
        if(await Evaluate("final context","document.querySelector('canvas').getContext('webgl2').isContextLost()")!="false")
            throw new Exception("WebGL context lost");
        await Evaluate("return to desktop","document.querySelector('[data-do=pet]').click()");
        await AwaitPet("Return from wardrobe");
        await probe.ReleaseProfile(view.CoreWebView2,view.Dispose);
        probe.Log("OK desktop checks");
        Application.Current.Shutdown(0);
    }
}
