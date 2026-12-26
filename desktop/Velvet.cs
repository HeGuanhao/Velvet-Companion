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
    readonly bool check;
    readonly string profile, logs;
    bool isPet, placed, moving, pressed;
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
    readonly MenuItem automatic=new MenuItem {Header="启动时自动检查更新",IsCheckable=true};
    bool checking,closed;
    public Velvet(bool testing,Updater releases,bool original) {
        check=testing;
        updater=releases;
        originalOnly=original;
        logs=check?Environment.CurrentDirectory:root;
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
        tray.Text="绮遇 · 右击打开菜单";
        tray.Icon=Drawing.Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location);
        tray.Visible=!check;
        tray.MouseClick+=(s,e)=>Dispatcher.BeginInvoke(new Action(()=>{if(isPet)ShowMenu();else{WindowState=WindowState.Normal;Activate();}}));
        Add("打开试衣间",()=>Tell("edit"));
        Add("签到、打工和商城",()=>Tell("daily"));
        Add("切换搭档",()=>Tell("swap"));
        Add("下个姿势",()=>Tell("cycle"));
        Add("席地小憩",()=>Tell("pose:sit"));
        Add("自在站立",()=>Tell("pose:idle"));
        Add("放大",()=>ResizePet(1.15));
        Add("缩小",()=>ResizePet(1/1.15));
        menu.Items.Add(new Separator());
        Add("检查更新   v"+updater.Current,async ()=>await Updates(true));
        automatic.IsChecked=updater.Automatic;
        automatic.Click+=delegate {
            try { updater.Automatic=automatic.IsChecked; }
            catch(Exception) {
                automatic.IsChecked=updater.Automatic;
                MessageBox.Show("无法保存更新设置。");
            }
        };
        menu.Items.Add(automatic);
        Add("退出绮遇",Close);
        PreviewMouseRightButtonUp+=(s,e)=>{if(isPet){e.Handled=true;ShowMenu();}};
        PreviewMouseLeftButtonDown+=(s,e)=>{
            if(!isPet)return;
            e.Handled=true;
            mouse=PointToScreen(e.GetPosition(this));
            moving=false;pressed=true;CaptureMouse();
        };
        PreviewMouseMove+=(s,e)=>{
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
            if(!moving)Tell("react");
            else{px=Left;py=Top;}
        };
        PreviewMouseWheel+=(s,e)=>{if(isPet){e.Handled=true;ResizePet(e.Delta>0?1.08:1/1.08);}};
        Closed+=delegate{
            closed=true;
            tray.Visible=false;tray.Dispose();
            view.Dispose();
        };
        Loaded+=async (s,e)=>await Launch();
    }

    async Task Updates(bool manual) {
        if(check || closed)return;
        if(checking) {
            if(manual)MessageBox.Show("正在从 GitHub 检查并验证更新，请稍候。","绮遇 · 更新");
            return;
        }
        checking=true;
        updateButton.Content="正在检查更新…";
        string text;
        try {
            text=await Task.Run(()=>updater.Check(manual));
        } catch (InvalidDataException) {
            text="无法验证更新，已保留当前版本。";
        } catch (Exception) {
            text="暂时无法获取更新。可继续离线游玩，稍后再试。";
        }
        checking=false;
        if(closed)return;
        updateButton.Content="v"+updater.Current+"   检查更新";
        if(manual)MessageBox.Show(text,"绮遇 · 版本更新");
        else if(updater.Downloaded)tray.ShowBalloonTip(4500,"绮遇 · 版本更新",text,Forms.ToolTipIcon.Info);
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
    void ResizePet(double scale){
        var before=heightPet;
        heightPet=Math.Min(SystemParameters.WorkArea.Height*.95,Math.Max(215,scale*heightPet));
        px=Left-(heightPet-before)*.35;
        py=Top+before-heightPet;
        Mode(true);
    }
    void Mode(bool pet) {
        var work=SystemParameters.WorkArea;
        isPet=pet;
        Topmost=pet&&!check;
        ShowInTaskbar=!pet&&!check;
        bar.Visibility=pet?Visibility.Collapsed:Visibility.Visible;
        if(pet){
            Width=Math.Round(heightPet*.70);Height=heightPet;
            if(!placed){px=work.Right-Width-15;py=work.Bottom-Height+11;placed=true;}
            Left=px;Top=py;
        }else{
            Width=Math.Min(1340,work.Width*.94);Height=Math.Min(890,work.Height*.94);
            Left=work.Left+(work.Width-Width)/2;Top=work.Top+(work.Height-Height)/2;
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
            if(check) File.WriteAllText(Path.Combine(logs,"check.log"),"Started "+DateTime.Now+Environment.NewLine);
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("velvet.local",Path.Combine(root,"assets"),CoreWebView2HostResourceAccessKind.Deny);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            core.NavigationStarting+=(s,e)=>{if(!String.Equals(e.Uri,url,StringComparison.OrdinalIgnoreCase))e.Cancel=true;};
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=url)return;
                string data=e.TryGetWebMessageAsString();
                if(data=="studio"||data=="pet"){
                    Mode(data=="pet");
                    Opacity=1;
                    if(!isPet&&!check)Activate();
                }else if(data=="error")Error(new InvalidOperationException("无法初始化 3D 角色"));
            };
            if(check)File.AppendAllText(Path.Combine(logs,"check.log"),"Navigate "+DateTime.Now+Environment.NewLine);
            core.Navigate(url);
            for(int i=0;i<620&&Opacity==0&&!closed;i++)await Task.Delay(100);
            if(closed)return;
            if(Opacity==0)throw new TimeoutException("角色载入超时");
            if(check){
                File.AppendAllText(Path.Combine(logs,"check.log"),"Loaded "+DateTime.Now+Environment.NewLine);
                await Verify();
            }else if(!originalOnly){
                try { updater.Ready(root); } catch(Exception) { /* Safe to return to the previous build. */ }
                if(updater.Automatic)await Updates(false);
            }
        }catch(Exception e){Error(e);}
    }
    async Task Verify(){
        var core=view.CoreWebView2;
        if(!isPet)await core.ExecuteScriptAsync("document.querySelector('[data-do=\"select:0\"]').click()");
        await Task.Delay(1300);
        if(!isPet)throw new Exception("Character selection did not enter pet mode");
        foreach(var cmd in new[]{"pose:idle","react","pose:sit","swap","pose:idle","daily","edit"}){
            Tell(cmd);
            await Task.Delay(cmd=="react"?610:1180);
            var tag=cmd.Replace(":","-");
            string info=await core.ExecuteScriptAsync("JSON.stringify([document.body.className,innerWidth,innerHeight,localStorage.getItem('velvet-companion'),document.querySelector('canvas').getContext('webgl2').isContextLost(),document.querySelector('canvas').width])");
            File.AppendAllText(Path.Combine(logs,"check.log"),cmd+" "+info+Environment.NewLine);
            using(var fs=File.Create(Path.Combine(logs,"check-"+tag+".png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
            if(cmd=="pose:idle"){
                var bitmap=new RenderTargetBitmap((int)Width,(int)Height,96,96,PixelFormats.Pbgra32);
                bitmap.Render(this);
                var png=new PngBitmapEncoder();
                png.Frames.Add(BitmapFrame.Create(bitmap));
                using(var fs=File.Create(Path.Combine(logs,"check-window.png")))png.Save(fs);
            }
        }
        if(isPet)throw new Exception("Failed to reopen wardrobe");
        await core.ExecuteScriptAsync("document.querySelector('[data-do=\"tab:4\"]').click()");
        await Task.Delay(800);
        if(await core.ExecuteScriptAsync("document.body.classList.contains('shoe-view')")!="true")
            throw new Exception("Missing shoe camera");
        using(var fs=File.Create(Path.Combine(logs,"check-shoes.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
        await core.ExecuteScriptAsync("document.querySelector('[data-do=\"view:full\"]').click()");
        if(await core.ExecuteScriptAsync("document.querySelector('canvas').getContext('webgl2').isContextLost()")!="false")
            throw new Exception("WebGL context lost");
        await core.ExecuteScriptAsync("document.querySelector('[data-do=pet]').click()");
        await Task.Delay(1600);
        if(!isPet)throw new Exception("Failed to return to desktop");
        File.AppendAllText(Path.Combine(logs,"check.log"),"OK "+DateTime.Now+Environment.NewLine);
        Application.Current.Shutdown(0);
    }
}
