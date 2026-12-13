using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly:AssemblyTitle("拾式 · 离线公式转换器")]
[assembly:AssemblyDescription("截图识别和常用公式格式转换")]
[assembly:AssemblyProduct("拾式")]
[assembly:AssemblyFileVersion("1.0.3.0")]
[assembly:AssemblyVersion("1.0.3.0")]
static class Program {
    public static string Dir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "拾式数据");
    static readonly Assembly Ass=Assembly.GetExecutingAssembly();
    public static Stream Resource(string name){return Ass.GetManifestResourceStream(name);}
    static byte[] Read(string name) {
        using(Stream src=Resource(name))using(MemoryStream ms=new MemoryStream()){src.CopyTo(ms);return ms.ToArray();}
    }
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr val);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr LoadLibraryEx(string file, IntPtr zero,uint flags);
    [STAThread] public static void Main(){
        try{
            SetProcessDpiAwarenessContext(new IntPtr(-4));
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            AppDomain.CurrentDomain.AssemblyResolve+=delegate(object s, ResolveEventArgs e){
                var n=new AssemblyName(e.Name).Name;
                if (n!="Microsoft.Web.WebView2.Core" && n!="Microsoft.Web.WebView2.WinForms") return null;
                return Assembly.Load(Read(n+".dll"));
            };
            Directory.CreateDirectory(Dir);
            string native=Path.Combine(Dir,"WebView2Loader.dll");
            byte[] dll=Read("WebView2Loader.dll");
            if (!File.Exists(native)){
                string tmp=Path.Combine(Dir,Guid.NewGuid().ToString("N")+".tmp");
                File.WriteAllBytes(tmp,dll);
                File.Move(tmp,native);
            }
            using(var f=new FileStream(native,FileMode.Open,FileAccess.Read,FileShare.Read)){
                using(var sha=System.Security.Cryptography.SHA256.Create()){
                    if(!String.Equals(Convert.ToBase64String(sha.ComputeHash(f)),Convert.ToBase64String(sha.ComputeHash(dll))))
                       throw new IOException("本地窗口组件校验失败。请将程序移至新的空文件夹后重试。");
                }
                if(LoadLibraryEx(native,IntPtr.Zero,0x800)==IntPtr.Zero)
                    throw new IOException("无法载入窗口组件，请在可写的本地文件夹内启动。");
            }
            Run();
        }catch(Exception e){Error(e);}
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(){ Application.Run(new MainWindow()); }
    public static void Error(Exception ex){
        MessageBox.Show("启动时遇到问题，请确认目录可写，并已具备 Microsoft Edge WebView2 运行时。\n\n"+ex.Message,"拾式",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
}
class MainWindow:Form{
    const string origin="https://shishi.invalid/";
    const int Hotkey=4462;
    [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterHotKey(IntPtr hWnd,int id,uint fsModifiers,uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hWnd,int id);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd,int command);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    const int SW_RESTORE=9;
    readonly WebView2 web = new WebView2();
    bool captureBusy,hot=false;
    public MainWindow(){
        Text="拾式  ·  离线公式转换器  1.0.3";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        BackColor=Color.FromArgb(248,251,251);
        var area=Screen.PrimaryScreen.WorkingArea;
        float factor;using(var g=Graphics.FromHwnd(IntPtr.Zero)){factor=g.DpiX/96f;}
        Size=new Size(Math.Min((int)(1120*factor),area.Width-30),Math.Min((int)(770*factor),area.Height-28));
        MinimumSize=new Size(Math.Min((int)(790*factor),area.Width-20),Math.Min((int)(556*factor),area.Height-20));
        web.Dock=DockStyle.Fill;
        Controls.Add(web);
        Shown+=async delegate {try{await Init();}catch(Exception ex){Program.Error(ex);Close();}};
        FormClosed+=delegate {if(hot)UnregisterHotKey(Handle,Hotkey);web.Dispose();};
    }
    async Task Init(){
        var opts=new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-component-update --disable-sync --no-first-run");
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Dir,"WebView"),opts);
        await web.EnsureCoreWebView2Async(env);
        CoreWebView2 core=web.CoreWebView2;
        core.Settings.AreDevToolsEnabled=false;
        core.Settings.AreBrowserAcceleratorKeysEnabled=false;
        core.Settings.IsStatusBarEnabled=false;
        core.Settings.IsZoomControlEnabled=false;
        core.Settings.IsGeneralAutofillEnabled=false;
        core.Settings.IsPasswordAutosaveEnabled=false;
        core.Settings.AreDefaultContextMenusEnabled=false;
        core.Settings.IsBuiltInErrorPageEnabled=false;
        core.Settings.IsSwipeNavigationEnabled=false;
        core.Settings.AreHostObjectsAllowed=false;
        core.NewWindowRequested+=(s,e)=>e.Handled=true;
        core.NavigationStarting+=(s,e)=>e.Cancel=(e.Uri!=origin+"index.html");
        core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
        core.DownloadStarting+=(s,e)=>e.Cancel=true;
        core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
        core.WebResourceRequested+=delegate(object sender,CoreWebView2WebResourceRequestedEventArgs e){
            string uri=e.Request.Uri;
            string key=uri.StartsWith(origin,StringComparison.Ordinal)?uri.Substring(origin.Length):"";
            Stream st=key.Length>0?Program.Resource("site."+key):null;
            if(st==null){
               e.Response=env.CreateWebResourceResponse(null,404,"Not Found","Content-Type: text/plain");return;
            }
            string ext=Path.GetExtension(key),mime="application/octet-stream";
            switch(ext){
                case ".css":mime="text/css";break;
                case ".js":case ".mjs":mime="text/javascript";break;
                case ".wasm":mime="application/wasm";break;
                case ".html":mime="text/html; charset=utf-8";break;
                case ".json":mime="application/json";break;
                case ".txt":mime="text/plain; charset=utf-8";break;
                case ".svg":mime="image/svg+xml";break;
            }
            e.Response=env.CreateWebResourceResponse(st,200,"OK","Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
        };
        core.WebMessageReceived+=delegate(object s,CoreWebView2WebMessageReceivedEventArgs e){
            if(e.Source!=origin+"index.html")return;
            try{ProcessMessage(e.TryGetWebMessageAsString());}catch(Exception err){Send("error",err.Message);}
        };
        hot=RegisterHotKey(Handle,Hotkey,0x4003,0x46);
        Activated+=delegate{
            if(!hot&&!captureBusy){
                hot=RegisterHotKey(Handle,Hotkey,0x4003,0x46);
                if(hot)Send("hot","1");
            }
        };
        core.Navigate(origin+"index.html");
    }
    void Send(string name,string value){
        if(!IsDisposed && web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString(name+"|"+value);
    }
    protected override void WndProc(ref Message msg){
        if(msg.Msg==0x0312 && msg.WParam.ToInt32()==Hotkey){BeginInvoke((Action)CaptureFormula);return;}
        base.WndProc(ref msg);
    }
    static bool CanReachWindow(Rectangle rect){
        foreach(var screen in Screen.AllScreens){
            var area=screen.WorkingArea;
            Rectangle overlap=Rectangle.Intersect(area,rect);
            if(overlap.Width>=120&&overlap.Height>=90&&rect.Y>=area.Top-40)return true;
        }
        return false;
    }
    void RestoreAfterCapture(Rectangle savedBounds){
        // Hiding an iconic HWND then changing WindowState while hidden can
        // turn the taskbar icon's rectangle into WinForms' RestoreBounds.
        if(!Visible)Show();
        if(IsIconic(Handle)||WindowState==FormWindowState.Minimized)
            ShowWindow(Handle,SW_RESTORE);
        if(WindowState==FormWindowState.Normal&&!CanReachWindow(Bounds)){
            if(CanReachWindow(savedBounds))Bounds=savedBounds;
            else {
                var area=Screen.FromRectangle(savedBounds).WorkingArea;
                int width=Math.Min(area.Width,Math.Max(MinimumSize.Width,savedBounds.Width));
                int height=Math.Min(area.Height,Math.Max(MinimumSize.Height,savedBounds.Height));
                Bounds=new Rectangle(area.X+(area.Width-width)/2,area.Y+(area.Height-height)/2,width,height);
            }
        }
        BringToFront();
        SetForegroundWindow(Handle);
        Activate();
    }
    async void CaptureFormula(){
        if(captureBusy||IsDisposed||Disposing||!Enabled||web.CoreWebView2==null)return;
        captureBusy=true;
        bool minimized=IsIconic(Handle)||WindowState==FormWindowState.Minimized;
        Rectangle saved=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
        Bitmap selected=null;
        try{
            try{
                // Leave an already minimized window in the taskbar. Windows
                // retains its original monitor and pre-minimize zoom state.
                if(!minimized)Hide();
                await Task.Delay(220);
                if(IsDisposed||Disposing)return;
                Rectangle bounds=SystemInformation.VirtualScreen;
                using(var full=new Bitmap(bounds.Width,bounds.Height,PixelFormat.Format32bppRgb)){
                    using(var g=Graphics.FromImage(full)) g.CopyFromScreen(bounds.Location,Point.Empty,bounds.Size);
                    using(var crop=new CropForm(full,bounds)){
                        if(crop.ShowDialog()==DialogResult.OK)
                            selected=full.Clone(crop.RegionSelected,PixelFormat.Format24bppRgb);
                    }
                }
            }finally{
                if(!IsDisposed&&!Disposing)RestoreAfterCapture(saved);
            }
            // Let the new size and visibility reach the embedded browser
            // before it computes the preview scale and starts recognition.
            await Task.Yield();
            if(IsDisposed||Disposing)return;
            if(!IsIconic(Handle)&&web.CanFocus)web.Focus();
            if(selected!=null)SendPicture(selected);
        }catch(Exception ex){if(!IsDisposed&&!Disposing)Send("error",ex.Message);}
        finally{if(selected!=null)selected.Dispose();captureBusy=false;}
    }
    void SendPicture(Image pic){
        using(var ms=new MemoryStream()){
            pic.Save(ms,ImageFormat.Png);
            if(ms.Length>24000000){Send("error","请仅框选公式区域。");return;}
            Send("image","data:image/png;base64,"+Convert.ToBase64String(ms.ToArray()));
        }
    }
    void ProcessMessage(string data){
        var pieces=data.Split(new char[]{'|'},2);if(pieces.Length!=2)return;
        string v=pieces[1];
        switch(pieces[0]){
            case "ready":Send("hot",hot?"1":"0");break;
            case "capture":BeginInvoke((Action)CaptureFormula);break;
            case "paste":
                if(Clipboard.ContainsImage()){using(Image p=Clipboard.GetImage())if(p!=null){SendPicture(p);return;}}
                if(Clipboard.ContainsText()){Send("text",Clipboard.GetText());return;}
                Send("error","剪贴板里没有图片或公式文本。");break;
            case "copy":
                if(v.Length<1)return;
                Clipboard.SetText(v,TextDataFormat.UnicodeText);Send("ok","已复制到剪贴板");break;
            case "png":
                using(var ms=new MemoryStream(Convert.FromBase64String(v)))
                using(var im=Image.FromStream(ms))
                using(var bmp=new Bitmap(im.Width,im.Height,PixelFormat.Format24bppRgb)){
                    using(var g=Graphics.FromImage(bmp)){g.Clear(Color.White);g.DrawImageUnscaled(im,0,0);}
                    Clipboard.SetImage(bmp);
                }
                Send("ok","已复制公式图片");break;
            case "save":
                int i=v.IndexOf('|');if(i<1)return;
                string fmt=v.Substring(0,i);
                if(Array.IndexOf(new string[]{"tex","mml","xml","md","txt","typ","docx","svg","png"},fmt)<0)return;
                byte[] bytes=Convert.FromBase64String(v.Substring(i+1));
                using(var dlg=new SaveFileDialog()){
                    dlg.FileName="公式."+fmt;dlg.OverwritePrompt=true;dlg.DefaultExt=fmt;dlg.AddExtension=true;
                    dlg.Filter=fmt.ToUpperInvariant()+" 文件|*."+fmt;
                    dlg.RestoreDirectory=true;dlg.Title="保存公式";
                    if(dlg.ShowDialog(this)==DialogResult.OK) {
                        if(!Path.GetExtension(dlg.FileName).Equals("."+fmt,StringComparison.OrdinalIgnoreCase))
                            throw new IOException("请保留 ."+fmt+" 文件后缀。");
                        File.WriteAllBytes(dlg.FileName,bytes);Send("ok","已保存 "+Path.GetFileName(dlg.FileName));
                    }
                }break;
        }
    }
}
sealed class CropForm:Form {
    Bitmap desktop;
    Rectangle selection;
    Point anchor;
    bool dragging;
    public Rectangle RegionSelected {get{return selection;}}
    public CropForm(Bitmap image,Rectangle bounds){
        desktop=image;FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;Bounds=bounds;
        ShowInTaskbar=false;DoubleBuffered=true;TopMost=true;Cursor=Cursors.Cross;
        KeyPreview=true;KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape)DialogResult=DialogResult.Cancel;};
        Shown+=(s,e)=>{Bounds=bounds;Activate();};
    }
    protected override void OnMouseDown(MouseEventArgs e){
        if(e.Button==MouseButtons.Right){DialogResult=DialogResult.Cancel;return;}
        if(e.Button==MouseButtons.Left){anchor=e.Location;dragging=true;Capture=true;}
    }
    protected override void OnMouseMove(MouseEventArgs e){
        if(!dragging)return;
        selection=Rectangle.Intersect(ClientRectangle,Rectangle.FromLTRB(Math.Min(anchor.X,e.X),Math.Min(anchor.Y,e.Y),Math.Max(anchor.X,e.X),Math.Max(anchor.Y,e.Y)));
        Invalidate();
    }
    protected override void OnMouseUp(MouseEventArgs e){
        if(!dragging)return;OnMouseMove(e);dragging=false;Capture=false;
        if(selection.Width>7&&selection.Height>7)DialogResult=DialogResult.OK;
        else{selection=Rectangle.Empty;Invalidate();}
    }
    protected override void OnPaint(PaintEventArgs e){
        Graphics g=e.Graphics;g.DrawImageUnscaled(desktop,0,0);
        using(var veil=new SolidBrush(Color.FromArgb(96,10,25,38)))g.FillRectangle(veil,ClientRectangle);
        if(selection.IsEmpty){
            Rectangle b=Screen.FromPoint(Cursor.Position).Bounds;
            var box=new Rectangle(b.Left-Left+b.Width/2-192,b.Top-Top+28,384,42);
            using(var v=new SolidBrush(Color.FromArgb(8,60,63)))g.FillRectangle(v,box);
            using(var font=new Font("Microsoft YaHei UI",11)) TextRenderer.DrawText(g,"拖动框选一个公式    ·    按 Esc 或右键取消",font,box,Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);
        }else{
            g.DrawImage(desktop,selection,selection,GraphicsUnit.Pixel);
            using(var pen=new Pen(Color.FromArgb(17,225,187),2))g.DrawRectangle(pen,selection);
        }
    }
}
