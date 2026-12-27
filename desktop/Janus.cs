using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("JANUS")]
[assembly: AssemblyDescription("One World. Infinite Possibilities.")]
[assembly: AssemblyProduct("JANUS")]
[assembly: AssemblyVersion("0.1.0.0")]

// A native, serverless window. Only the bundled web assets are mapped to the
// secure origin. The desktop profile lives outside that mapping, beside the exe.
internal sealed class Janus : Form
{
    const string Host = "janus.test";
    readonly string home = AppDomain.CurrentDomain.BaseDirectory;
    readonly string profile;
    readonly string exports;
    readonly bool verify;
    readonly WebView2 browser = new WebView2();
    readonly Timer timeout = new Timer { Interval = 45000 };
    int result = 1;

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var window = new Janus(args.Length == 1 && args[0] == "--verify"))
        {
            Application.Run(window);
            return window.result;
        }
    }

    protected override bool ShowWithoutActivation { get { return verify; } }

    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr window, int key, ref int value, int size);

    protected override void OnHandleCreated(EventArgs args)
    {
        base.OnHandleCreated(args);
        // Ask Windows for a dark title bar on this window only.
        const int immersiveDarkMode = 20;
        int enabled = 1;
        DwmSetWindowAttribute(Handle, immersiveDarkMode, ref enabled, sizeof(int));
    }

    Janus(bool smokeTest)
    {
        verify = smokeTest;
        profile = verify ? Path.Combine(Path.GetTempPath(), "janus-smoke")
                         : Path.Combine(home, "UserData");
        exports = Path.Combine(profile, "Exports");
        if (verify) exports = Path.Combine(exports, Guid.NewGuid().ToString("N"));
        Text = "JANUS";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(5, 8, 13);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(800, 520);
        ClientSize = new Size(1360, 800);
        if (verify)
        {
            Opacity = 0;
            ShowInTaskbar = false;
            timeout.Tick += (s, e) => Fail("Desktop startup timed out.");
            timeout.Start();
        }
        else WindowState = FormWindowState.Maximized;
        browser.DefaultBackgroundColor = BackColor;
        browser.Dock = DockStyle.Fill;
        Controls.Add(browser);
        Shown += LoadApplication;
        FormClosed += (s, e) => timeout.Dispose();
    }

    void Fail(string reason)
    {
        if (IsDisposed) return;
        result = 1;
        if (verify) File.WriteAllText(Path.Combine(Path.GetTempPath(), "janus-smoke.txt"), reason);
        else MessageBox.Show(this, reason + "\n\nCheck that WebView2 is installed and the extracted JANUS folder is writable.", "JANUS", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }

    async void LoadApplication(object sender, EventArgs e)
    {
        try
        {
            var assets = Path.Combine(home, "app");
            if (!File.Exists(Path.Combine(assets, "index.html")))
                throw new FileNotFoundException("Extract the complete desktop package, including app/index.html.");
            Directory.CreateDirectory(exports);
            if (!verify)
            {
                var temp = Directory.CreateDirectory(Path.Combine(profile, "Temp"));
                Environment.SetEnvironmentVariable("TEMP", temp.FullName);
                Environment.SetEnvironmentVariable("TMP", temp.FullName);
            }
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            await browser.EnsureCoreWebView2Async(environment);
            var core = browser.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping(Host, assets, CoreWebView2HostResourceAccessKind.DenyCors);
            core.Profile.DefaultDownloadFolderPath = exports;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.NavigationStarting += (s, args) => {
                Uri uri;
                args.Cancel = !Uri.TryCreate(args.Uri, UriKind.Absolute, out uri)
                           || uri.Scheme != "https" || uri.Host != Host || !uri.IsDefaultPort;
            };
            core.NewWindowRequested += (s, args) => args.Handled = true;
            if (verify) await core.AddScriptToExecuteOnDocumentCreatedAsync(@"
                window.workerReplies = 0;
                window.Worker = class extends Worker {
                    constructor(...args) {
                        super(...args);
                        this.addEventListener('message', () => window.workerReplies++);
                    }
                };");
            core.NavigationCompleted += OnNavigated;
            core.Navigate("https://" + Host + "/index.html");
        }
        catch (Exception error) { Fail(error.Message); }
    }

    async void OnNavigated(object sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        if (!e.IsSuccess)
        {
            if (e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                Fail("Could not load JANUS. " + e.WebErrorStatus);
            return;
        }
        if (!verify) { result = 0; return; }
        try
        {
            for (int i = 0; i < 60 && !IsDisposed; i++)
            {
                var status = await browser.ExecuteScriptAsync(@"(() => {
                    const canvas = document.querySelector('canvas');
                    localStorage.setItem('smoke', 'ok');
                    const storage = localStorage.getItem('smoke') === 'ok';
                    const ui = document.body.innerText.length;
                    const visible = !!(canvas && canvas.width && canvas.height);
                    const day = Number(document.querySelector('[data-day]')?.dataset.day);
                    const pause = document.querySelector('button[aria-label=Pause]');
                    if (window.firstDay == null && Number.isFinite(day)) window.firstDay = day;
                    if (!pause) document.querySelector('button[aria-label=Play]')?.click();
                    return {
                        title: document.title,
                        ui, canvas: visible, storage, replies: window.workerReplies, day,
                        pass: storage && visible && ui > 0 && window.workerReplies > 0 &&
                              !!pause && day > window.firstDay
                    };
                })()");
                if (status.Contains("\"pass\":true"))
                {
                    await browser.ExecuteScriptAsync("document.querySelector('button[aria-label=Pause]').click()");
                    await Task.Delay(500);
                    using (var stream = File.Create(Path.Combine(Path.GetTempPath(), "janus-viewport.png")))
                        await browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, stream);
                    await VerifyCheckpointAndExport();
                    File.WriteAllText(Path.Combine(Path.GetTempPath(), "janus-smoke.txt"), status);
                    result = 0;
                    Close();
                    return;
                }
                if (i == 59) { Fail("Desktop checks failed. " + status); return; }
                await Task.Delay(400);
            }
        }
        catch (Exception error) { Fail(error.Message); }
    }

    async Task VerifyCheckpointAndExport()
    {
        var saved = await browser.ExecuteScriptAsync(@"(() => {
            if (!document.querySelector('button[aria-label=Play]')) return false;
            const now = Date.now();
            document.querySelector('button[aria-label=""Save checkpoint""]').click();
            const latest = JSON.parse(localStorage.getItem('janus/capsules/v1'))[0];
            const currentDay = Number(document.querySelector('[data-day]').dataset.day);
            if (latest.id < now || latest.data.branches[0].day !== currentDay) return false;
            document.querySelector('button[aria-label=""Worlds and saves""]').click();
            return true;
        })()");
        if (saved != "true") throw new Exception("Desktop pause or checkpoint check failed.");
        await Task.Delay(250);
        await browser.ExecuteScriptAsync(@"Array.from(document.querySelectorAll('dialog button'))
            .find(button => button.textContent.trim() === 'World DNA').click()");
        var path = Path.Combine(exports, "JANUS-world.json");
        for (int n = 0; n < 40 && !File.Exists(path); n++) await Task.Delay(250);
        if (!File.Exists(path) || !File.ReadAllText(path).Contains("\"branches\""))
            throw new Exception("Desktop World DNA download check failed.");
        File.Copy(path, Path.Combine(Path.GetTempPath(), "janus-world.json"), true);
    }
}
