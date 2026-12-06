using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace StepCast;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new StudioForm());
    }
}

public sealed class StudioForm : Form
{
    private readonly WebView2 _webView;
    private readonly NotifyIcon _trayIcon;
    private readonly Label _statusLabel;
    private bool _webReady;

    public StudioForm()
    {
        Text = "StepCast Desktop Studio (v0.4.0)";
        Width = 1260;
        Height = 820;
        MinimumSize = new Size(920, 620);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(234, 233, 227);

        string icoPath = Path.Combine(AppContext.BaseDirectory, "stepcast.ico");
        if (File.Exists(icoPath))
        {
            Icon = new Icon(icoPath);
        }

        var topBar = new Panel
        {
            Dock = DockStyle.Top,
            Height = 46,
            BackColor = Color.FromArgb(247, 246, 242),
            Padding = new Padding(14, 7, 14, 7)
        };

        var captureBtn = new Button
        {
            Text = "Capture Screen Step",
            AutoSize = true,
            Height = 32,
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.FromArgb(201, 54, 12),
            ForeColor = Color.White,
            Font = new Font("Segoe UI Semibold", 9.5f, FontStyle.Bold),
            Cursor = Cursors.Hand,
            Location = new Point(14, 7)
        };
        captureBtn.FlatAppearance.BorderColor = Color.FromArgb(20, 20, 19);
        captureBtn.FlatAppearance.BorderSize = 1;
        captureBtn.Click += async (_, _) => await CaptureScreenStepAsync();

        var newGuideBtn = new Button
        {
            Text = "New SOP Guide",
            AutoSize = true,
            Height = 32,
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.FromArgb(234, 233, 227),
            ForeColor = Color.FromArgb(20, 20, 19),
            Font = new Font("Segoe UI Semibold", 9f, FontStyle.Regular),
            Cursor = Cursors.Hand,
            Location = new Point(196, 7)
        };
        newGuideBtn.FlatAppearance.BorderColor = Color.FromArgb(20, 20, 19);
        newGuideBtn.FlatAppearance.BorderSize = 1;
        newGuideBtn.Click += async (_, _) =>
        {
            if (_webReady && _webView.CoreWebView2 != null)
            {
                await _webView.CoreWebView2.ExecuteScriptAsync("window.stepcastCreateNewGuide && window.stepcastCreateNewGuide();");
                _statusLabel.Text = "Created new local SOP guide";
            }
        };

        _statusLabel = new Label
        {
            Text = "Local-first SOP Vault ready (0 KB cloud upload)",
            AutoSize = true,
            ForeColor = Color.FromArgb(78, 77, 72),
            Font = new Font("Segoe UI", 9f, FontStyle.Regular),
            Location = new Point(340, 14)
        };

        topBar.Controls.Add(captureBtn);
        topBar.Controls.Add(newGuideBtn);
        topBar.Controls.Add(_statusLabel);

        var divider = new Panel
        {
            Dock = DockStyle.Top,
            Height = 1,
            BackColor = Color.FromArgb(190, 189, 180)
        };

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(234, 233, 227)
        };

        Controls.Add(_webView);
        Controls.Add(divider);
        Controls.Add(topBar);

        var trayMenu = new ContextMenuStrip();
        trayMenu.Items.Add("Capture Screen Step", null, async (_, _) => await CaptureScreenStepAsync());
        trayMenu.Items.Add("Open StepCast Studio", null, (_, _) => RestoreWindow());
        trayMenu.Items.Add("Upgrade to StepCast Pro ($9/mo)", null, (_, _) => OpenExternal("https://stepcast.meloza.app/#bay-pricing"));
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add("Quit StepCast", null, (_, _) =>
        {
            _trayIcon!.Visible = false;
            Application.Exit();
        });

        _trayIcon = new NotifyIcon
        {
            Text = "StepCast Desktop Studio",
            Icon = Icon ?? SystemIcons.Application,
            ContextMenuStrip = trayMenu,
            Visible = true
        };
        _trayIcon.DoubleClick += (_, _) => RestoreWindow();

        Load += async (_, _) => await InitializeWebViewAsync();
        FormClosed += (_, _) =>
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
        };
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "StepCast",
                "WebView2Data"
            );
            Directory.CreateDirectory(userDataDir);

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await _webView.EnsureCoreWebView2Async(env);

            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "stepcast.local",
                AppContext.BaseDirectory,
                CoreWebView2HostResourceAccessKind.Allow
            );
            _webView.CoreWebView2.NewWindowRequested += (_, args) =>
            {
                if (!string.IsNullOrEmpty(args.Uri) && !args.Uri.StartsWith("https://stepcast.local", StringComparison.OrdinalIgnoreCase))
                {
                    args.Handled = true;
                    OpenExternal(args.Uri);
                }
            };

            _webView.CoreWebView2.Navigate("https://stepcast.local/studio.html");
            _webReady = true;
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "Microsoft Edge WebView2 Runtime is required to display StepCast Studio.\n\nDetails: " + ex.Message,
                "StepCast Studio",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning
            );
        }
    }

    private async Task CaptureScreenStepAsync()
    {
        if (!_webReady || _webView.CoreWebView2 == null) return;

        var prevState = WindowState;
        Opacity = 0;
        await Task.Delay(220);

        try
        {
            Rectangle bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
            Point cursor = Cursor.Position;

            using var bmp = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.CopyFromScreen(bounds.Location, Point.Empty, bounds.Size, CopyPixelOperation.SourceCopy);
            }

            using var ms = new MemoryStream();
            bmp.Save(ms, ImageFormat.Png);
            string base64 = "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());

            double cx = bounds.Width > 0 ? (double)(cursor.X - bounds.Left) / bounds.Width : 0.5;
            double cy = bounds.Height > 0 ? (double)(cursor.Y - bounds.Top) / bounds.Height : 0.5;

            string jsonUrl = JsonSerializer.Serialize(base64);
            string label = JsonSerializer.Serialize($"Captured click at ({Math.Round(cx * 100)}%, {Math.Round(cy * 100)}%)");
            string script = $"window.stepcastAddCapturedStep && window.stepcastAddCapturedStep({jsonUrl}, {cx:0.000}, {cy:0.000}, {label});";

            Opacity = 1;
            WindowState = prevState == FormWindowState.Minimized ? FormWindowState.Normal : prevState;
            Activate();

            await _webView.CoreWebView2.ExecuteScriptAsync(script);
            _statusLabel.Text = $"Captured screen step at ({Math.Round(cx * 100)}%, {Math.Round(cy * 100)}%) — saved locally";
        }
        catch (Exception ex)
        {
            Opacity = 1;
            _statusLabel.Text = "Capture failed: " + ex.Message;
        }
    }

    private void RestoreWindow()
    {
        Show();
        if (WindowState == FormWindowState.Minimized)
        {
            WindowState = FormWindowState.Normal;
        }
        Activate();
    }

    private static void OpenExternal(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
        }
        catch
        {
            // Ignore shell launch errors
        }
    }
}
