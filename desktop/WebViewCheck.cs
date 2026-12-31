using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

// Only constructed by --check and the isolated legacy-profile fixture.
// All processes sharing the test profile must start WebView2 with the same options.
internal sealed class WebViewCheck {
    const string WarpArguments="--use-angle=d3d11-warp --disable-background-timer-throttling "+
        "--disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
    readonly Stopwatch clock=Stopwatch.StartNew();
    readonly string file;
    readonly bool software;
    internal WebViewCheck(string folder,bool softwareRendering) {
        file=Path.Combine(folder,"check.log");
        software=softwareRendering;
        File.WriteAllText(file,"Started "+DateTime.UtcNow.ToString("o")+" warp="+software+Environment.NewLine);
    }

    // Flush each marker so a watchdog can report a stuck renderer even if
    // the WPF dispatcher never processes a managed timeout. Never log JS,
    // WebView messages, click tickets or profile contents.
    internal void Log(string message) {
        File.AppendAllText(file,clock.ElapsedMilliseconds+"ms "+message+Environment.NewLine);
    }

    internal async Task Step(string name,Func<Task> start,int seconds=45) {
        var before=clock.ElapsedMilliseconds;
        Log("begin "+name);
        using(var timer=new CancellationTokenSource()) {
            var task=start();
            var limit=Task.Delay(TimeSpan.FromSeconds(seconds),timer.Token);
            if(await Task.WhenAny(task,limit)!=task){
                Log("timeout "+name);
                throw new TimeoutException(name+" exceeded "+seconds+"s");
            }
            timer.Cancel();
            await task;
        }
        Log("done "+name+" ("+(clock.ElapsedMilliseconds-before)+"ms)");
    }

    internal async Task Attach(string profile,Func<CoreWebView2Environment,Task> attach) {
        var options=software ? new CoreWebView2EnvironmentOptions {AdditionalBrowserArguments=WarpArguments} : null;
        CoreWebView2Environment env=null;
        await Step("environment",async delegate {
            env=await CoreWebView2Environment.CreateAsync(null,profile,options);
        });
        Log("WebView2 "+env.BrowserVersionString);
        await Step("controller",()=>attach(env));
    }

    // A controller can be disposed before its browser releases the user data
    // folder. The next fixture uses the same folder from a different host.
    // Wait for that specific browser, with the WPF dispatcher still running.
    internal async Task ReleaseProfile(CoreWebView2 core,Action dispose) {
        var environment=core.Environment;
        var pid=core.BrowserProcessId;
        var released=new TaskCompletionSource<CoreWebView2BrowserProcessExitKind>();
        EventHandler<CoreWebView2BrowserProcessExitedEventArgs> exited=(sender,e)=>{
            if(e.BrowserProcessId==pid)released.TrySetResult(e.BrowserProcessExitKind);
        };
        environment.BrowserProcessExited+=exited;
        try {
            await Step("release profile",async delegate {
                // Leave the WebView callback before closing its controller.
                await Task.Yield();
                dispose();
                if(await released.Task!=CoreWebView2BrowserProcessExitKind.Normal)
                    throw new InvalidOperationException("Test browser exited unexpectedly");
            });
        } finally {
            environment.BrowserProcessExited-=exited;
        }
    }

    internal async Task<string> Script(CoreWebView2 core,string name,string code,bool waitForFirstFrame=false) {
        string result=null;
        // A cold software renderer can still have the first WebGL draws
        // queued after the host receives the mode message. Only that probe
        // gets a longer deadline, within the same 300s process watchdog.
        int seconds=software && waitForFirstFrame ? 105 : 45;
        await Step(name,async delegate {result=await core.ExecuteScriptAsync(code);},seconds);
        return result;
    }
}
